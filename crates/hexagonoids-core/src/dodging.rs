use std::collections::VecDeque;

use crate::constants::{ARENA_KILL_VALUE, DEG_TO_RAD, INPUT_COUNT, OUTPUT_COUNT};
use crate::encoding::encode_game_state;
use crate::rng::Rng;
use crate::state::GameState;
use crate::step::{step, StepEvent};
use crate::vm::{decode_outputs, PlayerInputState, VmScratch};

const BEFORE_CRASH: f64 = 2000.0;
const COPY_PERIOD: f64 = 500.0;
const LASTS: f64 = 3000.0;
const MAX_AIM_SHOTS: u32 = 2;

#[inline]
pub fn matches_aim_mode(aim_mode: u8, is_ship: bool) -> bool {
    match aim_mode {
        1 => is_ship,
        2 => !is_ship,
        3 => true,
        _ => false,
    }
}

pub const DECISION_PERIOD: f64 = 95.0;
pub const SHOT_PAUSE: f64 = 1200.0;
pub const AIM_ERROR: f64 = 12.0 * DEG_TO_RAD;
pub const AIM_PERIOD: f64 = 600.0;

/// Exact port of `NeatMemory` + `createNeatAgent(PILOT_HANDS)` in `neatAgent.ts`.
#[derive(Clone, Copy, Debug)]
pub struct NeatPilotState {
    pub ship_id: Option<u32>,
    pub decides_at: f64,
    pub fires_at: f64,
    pub aims_off: f64,
    pub aims_again_at: f64,
    pub pressed: PlayerInputState,
    pub next: PlayerInputState,
}

impl Default for NeatPilotState {
    fn default() -> Self {
        Self {
            ship_id: None,
            decides_at: f64::NEG_INFINITY,
            fires_at: f64::NEG_INFINITY,
            aims_off: 0.0,
            aims_again_at: f64::NEG_INFINITY,
            pressed: PlayerInputState::default(),
            next: PlayerInputState::default(),
        }
    }
}

impl NeatPilotState {
    #[inline]
    pub fn fly(
        &mut self,
        state: &GameState,
        player_id: u32,
        rng: &mut Rng,
        vm: &mut VmScratch,
        inputs_buf: &mut [f64; INPUT_COUNT],
        outputs_buf: &mut [f64; OUTPUT_COUNT],
    ) -> PlayerInputState {
        let ship_id = state.find_player(player_id).and_then(|p| p.ship_id);
        if ship_id != self.ship_id {
            self.ship_id = ship_id;
            self.decides_at = state.now;
            self.pressed = PlayerInputState::default();
            self.next = PlayerInputState::default();
        }
        if ship_id.is_none() || state.now < self.decides_at {
            return self.pressed;
        }

        self.decides_at = state.now + DECISION_PERIOD;
        self.pressed = self.next;
        if AIM_ERROR > 0.0 && state.now >= self.aims_again_at {
            self.aims_off = (rng.gen() - rng.gen()) * AIM_ERROR;
            self.aims_again_at = state.now + AIM_PERIOD;
        }
        encode_game_state(state, player_id, self.aims_off, inputs_buf);
        vm.execute_compiled(inputs_buf, outputs_buf);
        self.next = decode_outputs(outputs_buf);
        if self.next.fire {
            if state.now < self.fires_at {
                self.next.fire = false;
            } else {
                self.fires_at = state.now + SHOT_PAUSE;
            }
        }
        self.pressed
    }
}

#[derive(Clone)]
pub struct CloseCall {
    pub player_id: u32,
    pub state: GameState,
}

pub struct LookBack {
    copies: VecDeque<GameState>,
    nearby: f64,
}

impl LookBack {
    pub fn new(state: &GameState) -> Self {
        Self {
            copies: VecDeque::with_capacity(6),
            nearby: state.thresh.close_call_nearby,
        }
    }

    pub fn look(&mut self, state: &GameState) {
        let last = self
            .copies
            .back()
            .map(|c| c.now)
            .unwrap_or(f64::NEG_INFINITY);
        if state.now - last < COPY_PERIOD {
            return;
        }
        while self
            .copies
            .get(1)
            .map(|c| c.now <= state.now - BEFORE_CRASH)
            .unwrap_or(false)
        {
            self.copies.pop_front();
        }
        self.copies.push_back(state.clone());
    }

    pub fn before_crash(&self, ship_id: u32) -> Option<CloseCall> {
        let copy = self.copies.front()?;
        let ship = *copy.find_ship(ship_id)?;
        let mut snap = copy.clone();
        let nearby = self.nearby;
        snap.rocks
            .retain(|r| r.x * ship.x + r.y * ship.y + r.z * ship.z > nearby);
        snap.rock_supply = false;
        Some(CloseCall {
            player_id: ship.player_id,
            state: snap,
        })
    }
}

/// Exact port of `dodging.ts` `getsAway` for a compiled NEAT pilot.
pub fn gets_away(vm: &mut VmScratch, call: &CloseCall, dt_ms: f64) -> bool {
    let mut state = call.state.clone();
    let mut rng = Rng::from_seed_str("close-call");
    let mut pilot = NeatPilotState::default();
    let mut inputs_buf = [0.0_f64; INPUT_COUNT];
    let mut outputs_buf = [0.0_f64; OUTPUT_COUNT];
    let mut events = Vec::with_capacity(8);

    let mut time = 0.0;
    while time < LASTS {
        let alive = state
            .find_player(call.player_id)
            .map(|p| p.alive)
            .unwrap_or(false);
        if !alive {
            return false;
        }
        let pressed = pilot.fly(
            &state,
            call.player_id,
            &mut rng,
            vm,
            &mut inputs_buf,
            &mut outputs_buf,
        );
        step(
            &mut state,
            &[(call.player_id, pressed)],
            dt_ms,
            &mut rng,
            &mut events,
        );
        time += dt_ms;
    }

    state
        .find_player(call.player_id)
        .map(|p| p.alive)
        .unwrap_or(false)
}

/// Exact port of `dodging.ts` `hitsTarget` for a compiled NEAT pilot.
/// Returns `true` if the pilot scores a goal-relevant hit within `MAX_AIM_SHOTS` while staying alive.
pub fn hits_target(vm: &mut VmScratch, call: &CloseCall, aim_mode: u8, dt_ms: f64) -> bool {
    let mut state = call.state.clone();
    let mut rng = Rng::from_seed_str("aim-moment");
    let mut pilot = NeatPilotState::default();
    let mut inputs_buf = [0.0_f64; INPUT_COUNT];
    let mut outputs_buf = [0.0_f64; OUTPUT_COUNT];
    let mut events = Vec::with_capacity(8);

    let mut last_fired_at = state
        .find_player(call.player_id)
        .and_then(|p| p.ship_id)
        .and_then(|sid| state.find_ship(sid))
        .and_then(|s| s.fired_at);
    let mut shots_fired: u32 = 0;
    let mut hit = false;

    let mut time = 0.0;
    while time < LASTS {
        let alive = state
            .find_player(call.player_id)
            .map(|p| p.alive)
            .unwrap_or(false);
        if !alive || shots_fired > MAX_AIM_SHOTS {
            return false;
        }
        let pressed = pilot.fly(
            &state,
            call.player_id,
            &mut rng,
            vm,
            &mut inputs_buf,
            &mut outputs_buf,
        );
        step(
            &mut state,
            &[(call.player_id, pressed)],
            dt_ms,
            &mut rng,
            &mut events,
        );
        if let Some(fired_at) = state
            .find_player(call.player_id)
            .and_then(|p| p.ship_id)
            .and_then(|sid| state.find_ship(sid))
            .and_then(|s| s.fired_at)
        {
            if Some(fired_at) != last_fired_at {
                shots_fired += 1;
                last_fired_at = Some(fired_at);
            }
        }
        for &ev in &events {
            if let StepEvent::ScoreChanged { player_id, points } = ev {
                if player_id == call.player_id
                    && matches_aim_mode(aim_mode, points == ARENA_KILL_VALUE)
                {
                    hit = true;
                }
            }
        }
        let still_alive = state
            .find_player(call.player_id)
            .map(|p| p.alive)
            .unwrap_or(false);
        if hit && still_alive && shots_fired <= MAX_AIM_SHOTS {
            return true;
        }
        time += dt_ms;
    }

    false
}

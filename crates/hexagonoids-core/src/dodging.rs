use std::collections::VecDeque;

use crate::constants::{ARENA_KILL_VALUE, DEG_TO_RAD, INPUT_COUNT, OUTPUT_COUNT};
use crate::encoding::encode_game_state_for_ship;
use crate::rng::Rng;
use crate::state::{GameState, RockBandIndex};
use crate::step::{step_with_scratch, StepEvent, StepScratch};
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
pub const SHOT_PAUSE: f64 = 200.0;
pub const AIM_ERROR: f64 = 6.0 * DEG_TO_RAD;
pub const AIM_PERIOD: f64 = 600.0;
pub const GUN_HEAT_PER_SHOT: f64 = 0.34;
pub const GUN_COOL_PER_SEC: f64 = 0.35;
pub const GUN_OVERHEAT_RELEASE: f64 = 0.4;

/// Exact port of `NeatMemory` + `createNeatAgent(PILOT_HANDS)` in `neatAgent.ts`.
#[derive(Clone, Copy, Debug)]
pub struct NeatPilotState {
    pub ship_id: Option<u32>,
    pub decides_at: f64,
    pub fires_at: f64,
    pub gun_heat: f64,
    pub overheated: bool,
    pub last_heat_at: f64,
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
            gun_heat: 0.0,
            overheated: false,
            last_heat_at: 0.0,
            aims_off: 0.0,
            aims_again_at: f64::NEG_INFINITY,
            pressed: PlayerInputState::default(),
            next: PlayerInputState::default(),
        }
    }
}

impl NeatPilotState {
    #[inline]
    pub fn fly_with_bands(
        &mut self,
        state: &GameState,
        player_id: u32,
        rng: &mut Rng,
        vm: &mut VmScratch,
        inputs_buf: &mut [f64; INPUT_COUNT],
        outputs_buf: &mut [f64; OUTPUT_COUNT],
        bands: Option<&RockBandIndex>,
    ) -> PlayerInputState {
        let ship_id = state.find_player(player_id).and_then(|p| p.ship_id);
        if ship_id != self.ship_id {
            self.ship_id = ship_id;
            self.decides_at = state.now;
            self.gun_heat = 0.0;
            self.overheated = false;
            self.last_heat_at = state.now;
            self.pressed = PlayerInputState::default();
            self.next = PlayerInputState::default();
        }
        if ship_id.is_none() || state.now < self.decides_at {
            return self.pressed;
        }

        let elapsed_sec = (state.now - self.last_heat_at).max(0.0) / 1000.0;
        self.gun_heat = (self.gun_heat - GUN_COOL_PER_SEC * elapsed_sec).max(0.0);
        self.last_heat_at = state.now;
        if self.overheated && self.gun_heat <= GUN_OVERHEAT_RELEASE {
            self.overheated = false;
        }

        self.decides_at = state.now + DECISION_PERIOD;
        self.pressed = self.next;
        if AIM_ERROR > 0.0 && state.now >= self.aims_again_at {
            self.aims_off = (rng.gen() - rng.gen()) * AIM_ERROR;
            self.aims_again_at = state.now + AIM_PERIOD;
        }
        if let Some(sid) = ship_id {
            if let Some(ship) = state.find_ship(sid) {
                encode_game_state_for_ship(state, ship, self.aims_off, inputs_buf, bands);
            } else {
                inputs_buf.fill(0.0);
            }
        } else {
            inputs_buf.fill(0.0);
        }
        vm.execute_compiled(inputs_buf, outputs_buf);
        self.next = decode_outputs(outputs_buf);
        if self.next.fire {
            if self.overheated || state.now < self.fires_at {
                self.next.fire = false;
            } else {
                self.fires_at = state.now + SHOT_PAUSE;
                self.gun_heat += GUN_HEAT_PER_SHOT;
                if self.gun_heat >= 1.0 {
                    self.overheated = true;
                }
            }
        }
        self.pressed
    }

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
        self.fly_with_bands(state, player_id, rng, vm, inputs_buf, outputs_buf, None)
    }
}

#[derive(Clone)]
pub struct CloseCall {
    pub player_id: u32,
    pub state: GameState,
}

pub struct LookBack {
    copies: VecDeque<GameState>,
    recycle: Vec<GameState>,
    nearby: f64,
}

impl LookBack {
    pub fn new(state: &GameState) -> Self {
        Self {
            copies: VecDeque::with_capacity(6),
            recycle: Vec::with_capacity(2),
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
            if let Some(old) = self.copies.pop_front() {
                self.recycle.push(old);
            }
        }
        let mut slot = match self.recycle.pop() {
            Some(mut s) => {
                s.copy_from(state);
                s
            }
            None => state.clone(),
        };
        slot.now = state.now;
        self.copies.push_back(slot);
    }

    /// Cheap player_id lookup in the oldest snapshot without cloning `GameState`.
    #[inline]
    pub fn front_ship_player_id(&self, ship_id: u32) -> Option<u32> {
        self.copies
            .front()
            .and_then(|copy| copy.find_ship(ship_id))
            .map(|s| s.player_id)
    }

    pub fn before_crash(&self, ship_id: u32) -> Option<CloseCall> {
        let copy = self.copies.front()?;
        let ship = *copy.find_ship(ship_id)?;
        let nearby = self.nearby;
        let sx = ship.x;
        let sy = ship.y;
        let sz = ship.z;

        let mut snap = GameState::new(copy.world);
        snap.thresh = copy.thresh;
        snap.mode = copy.mode;
        snap.ships.extend_from_slice(&copy.ships);
        snap.bullets.extend_from_slice(&copy.bullets);
        snap.players.extend_from_slice(&copy.players);
        snap.now = copy.now;
        snap.globe_rocks = copy.globe_rocks;
        snap.rock_growth = copy.rock_growth;
        snap.rock_supply = false;
        snap.started_at = copy.started_at;
        snap.round_started_at = copy.round_started_at;
        snap.ended_at = copy.ended_at;
        snap.next_round_at = copy.next_round_at;
        snap.next_id = copy.next_id;

        // Copy only nearby rocks instead of cloning all rocks and retaining.
        let n = copy.rocks.len();
        for i in 0..n {
            let rx = copy.rock_x[i];
            let ry = copy.rock_y[i];
            let rz = copy.rock_z[i];
            if rx * sx + ry * sy + rz * sz > nearby {
                snap.rocks.push(copy.rocks[i]);
                snap.rock_x.push(rx);
                snap.rock_y.push(ry);
                snap.rock_z.push(rz);
            }
        }
        Some(CloseCall {
            player_id: ship.player_id,
            state: snap,
        })
    }
}

/// Reusable scratch buffers for `gets_away` and `hits_target` to avoid per-call heap allocs.
pub struct DodgingScratch {
    pub state: GameState,
    pub step_scratch: StepScratch,
    pub events: Vec<StepEvent>,
    pub inputs_buf: [f64; INPUT_COUNT],
    pub outputs_buf: [f64; OUTPUT_COUNT],
}

impl DodgingScratch {
    pub fn new(template: &GameState) -> Self {
        Self {
            state: GameState::new(template.world),
            step_scratch: StepScratch::new(),
            events: Vec::with_capacity(8),
            inputs_buf: [0.0_f64; INPUT_COUNT],
            outputs_buf: [0.0_f64; OUTPUT_COUNT],
        }
    }
}

/// Exact port of `dodging.ts` `getsAway` for a compiled NEAT pilot, reusing scratch buffers.
pub fn gets_away_with_scratch(
    vm: &mut VmScratch,
    call: &CloseCall,
    dt_ms: f64,
    scratch: &mut DodgingScratch,
) -> bool {
    scratch.state.copy_from(&call.state);
    scratch.step_scratch.bands_valid = false;
    scratch.step_scratch.supply_dirty = true;
    let mut rng = Rng::from_seed_str("close-call");
    let mut pilot = NeatPilotState::default();

    let mut time = 0.0;
    while time < LASTS {
        let alive = scratch
            .state
            .find_player(call.player_id)
            .map(|p| p.alive)
            .unwrap_or(false);
        if !alive {
            return false;
        }
        let pressed = pilot.fly(
            &scratch.state,
            call.player_id,
            &mut rng,
            vm,
            &mut scratch.inputs_buf,
            &mut scratch.outputs_buf,
        );
        step_with_scratch(
            &mut scratch.state,
            &[(call.player_id, pressed)],
            dt_ms,
            &mut rng,
            &mut scratch.events,
            &mut scratch.step_scratch,
        );
        time += dt_ms;
    }

    scratch
        .state
        .find_player(call.player_id)
        .map(|p| p.alive)
        .unwrap_or(false)
}

/// Exact port of `dodging.ts` `getsAway` for a compiled NEAT pilot.
pub fn gets_away(vm: &mut VmScratch, call: &CloseCall, dt_ms: f64) -> bool {
    let mut scratch = DodgingScratch::new(&call.state);
    gets_away_with_scratch(vm, call, dt_ms, &mut scratch)
}

/// Exact port of `dodging.ts` `hitsTarget` for a compiled NEAT pilot, reusing scratch buffers.
pub fn hits_target_with_scratch(
    vm: &mut VmScratch,
    call: &CloseCall,
    aim_mode: u8,
    dt_ms: f64,
    scratch: &mut DodgingScratch,
) -> bool {
    scratch.state.copy_from(&call.state);
    scratch.step_scratch.bands_valid = false;
    scratch.step_scratch.supply_dirty = true;
    let mut rng = Rng::from_seed_str("aim-moment");
    let mut pilot = NeatPilotState::default();

    let mut last_fired_at = scratch
        .state
        .find_player(call.player_id)
        .and_then(|p| p.ship_id)
        .and_then(|sid| scratch.state.find_ship(sid))
        .and_then(|s| s.fired_at);
    let mut shots_fired: u32 = 0;
    let mut hit = false;

    let mut time = 0.0;
    while time < LASTS {
        let alive = scratch
            .state
            .find_player(call.player_id)
            .map(|p| p.alive)
            .unwrap_or(false);
        if !alive || shots_fired > MAX_AIM_SHOTS {
            return false;
        }
        let pressed = pilot.fly(
            &scratch.state,
            call.player_id,
            &mut rng,
            vm,
            &mut scratch.inputs_buf,
            &mut scratch.outputs_buf,
        );
        step_with_scratch(
            &mut scratch.state,
            &[(call.player_id, pressed)],
            dt_ms,
            &mut rng,
            &mut scratch.events,
            &mut scratch.step_scratch,
        );
        if let Some(fired_at) = scratch
            .state
            .find_player(call.player_id)
            .and_then(|p| p.ship_id)
            .and_then(|sid| scratch.state.find_ship(sid))
            .and_then(|s| s.fired_at)
        {
            if Some(fired_at) != last_fired_at {
                shots_fired += 1;
                last_fired_at = Some(fired_at);
            }
        }
        for &ev in &scratch.events {
            if let StepEvent::ScoreChanged { player_id, points } = ev {
                if player_id == call.player_id
                    && matches_aim_mode(aim_mode, points == ARENA_KILL_VALUE)
                {
                    hit = true;
                }
            }
        }
        let still_alive = scratch
            .state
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

/// Exact port of `dodging.ts` `hitsTarget` for a compiled NEAT pilot.
pub fn hits_target(vm: &mut VmScratch, call: &CloseCall, aim_mode: u8, dt_ms: f64) -> bool {
    let mut scratch = DodgingScratch::new(&call.state);
    hits_target_with_scratch(vm, call, aim_mode, dt_ms, &mut scratch)
}

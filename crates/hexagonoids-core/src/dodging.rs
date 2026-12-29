use std::collections::VecDeque;

use crate::constants::{ARENA_KILL_VALUE, INPUT_COUNT, OUTPUT_COUNT};
use crate::encoding::encode_game_state_for_ship;
use crate::rng::Rng;
use crate::state::{GameState, RockBandIndex, Ship};
use crate::step::{step_with_scratch, StepEvent, StepScratch};
use crate::vm::{decode_outputs, PlayerInputState, VmScratch};
use crate::world::World;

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

pub const DECISION_PERIOD: f64 = 30.0;
pub const SHOT_PAUSE: f64 = 0.0;
pub const AIM_ERROR: f64 = 0.0;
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
    pub fn fly_with_ship_and_bands(
        &mut self,
        state: &GameState,
        ship_id: Option<u32>,
        ship: Option<&Ship>,
        rng: &mut Rng,
        vm: &mut VmScratch,
        inputs_buf: &mut [f64; INPUT_COUNT],
        outputs_buf: &mut [f64; OUTPUT_COUNT],
        bands: Option<&RockBandIndex>,
    ) -> PlayerInputState {
        if ship_id != self.ship_id {
            self.ship_id = ship_id;
            self.decides_at = state.now;
            self.pressed = PlayerInputState::default();
            self.next = PlayerInputState::default();
            vm.reset();
        }
        if ship_id.is_none() || state.now < self.decides_at {
            return self.pressed;
        }

        self.decides_at = state.now + DECISION_PERIOD;
        if AIM_ERROR > 0.0 && state.now >= self.aims_again_at {
            self.aims_off = (rng.gen() - rng.gen()) * AIM_ERROR;
            self.aims_again_at = state.now + AIM_PERIOD;
        }
        if let Some(s) = ship {
            encode_game_state_for_ship(state, s, self.aims_off, inputs_buf, bands);
        } else {
            inputs_buf.fill(0.0);
        }
        vm.execute_compiled(inputs_buf, outputs_buf);
        let mut keys = decode_outputs(outputs_buf);
        if keys.fire {
            if state.now < self.fires_at {
                keys.fire = false;
            } else {
                self.fires_at = state.now + SHOT_PAUSE;
            }
        }
        self.pressed = keys;
        self.next = keys;
        self.pressed
    }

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
        let ship = ship_id.and_then(|sid| state.find_ship(sid));
        self.fly_with_ship_and_bands(
            state,
            ship_id,
            ship,
            rng,
            vm,
            inputs_buf,
            outputs_buf,
            bands,
        )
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

#[derive(Clone, Copy, Debug)]
pub struct EventRef {
    pub snap_id: usize,
    pub ship_id: u32,
    pub player_id: u32,
}

struct LookBackSlot {
    state: GameState,
    snap_id: Option<usize>,
}

pub struct LookBack {
    copies: VecDeque<LookBackSlot>,
    recycle: Vec<GameState>,
    kept: Vec<Option<GameState>>,
    nearby: f64,
}

impl LookBack {
    pub fn new(state: &GameState) -> Self {
        Self {
            copies: VecDeque::with_capacity(6),
            recycle: Vec::with_capacity(2),
            kept: Vec::new(),
            nearby: state.thresh.close_call_nearby,
        }
    }

    pub fn look(&mut self, state: &GameState) {
        let last = self
            .copies
            .back()
            .map(|c| c.state.now)
            .unwrap_or(f64::NEG_INFINITY);
        if state.now - last < COPY_PERIOD {
            return;
        }
        while self
            .copies
            .get(1)
            .map(|c| c.state.now <= state.now - BEFORE_CRASH)
            .unwrap_or(false)
        {
            if let Some(old) = self.copies.pop_front() {
                if let Some(id) = old.snap_id {
                    self.kept[id] = Some(old.state);
                } else {
                    self.recycle.push(old.state);
                }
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
        self.copies.push_back(LookBackSlot {
            state: slot,
            snap_id: None,
        });
    }

    /// Cheap player_id lookup in the oldest snapshot without cloning `GameState`.
    #[inline]
    pub fn front_ship_player_id(&self, ship_id: u32) -> Option<u32> {
        self.copies
            .front()
            .and_then(|copy| copy.state.find_ship(ship_id))
            .map(|s| s.player_id)
    }

    /// Record a reference to the oldest snapshot without cloning `GameState`.
    /// The snapshot is moved into `self.kept` (zero-copy) only if evicted while referenced.
    #[inline]
    pub fn record_event(&mut self, ship_id: u32) -> Option<EventRef> {
        let slot = self.copies.front_mut()?;
        let player_id = slot.state.find_ship(ship_id)?.player_id;
        let snap_id = match slot.snap_id {
            Some(id) => id,
            None => {
                let id = self.kept.len();
                self.kept.push(None);
                slot.snap_id = Some(id);
                id
            }
        };
        Some(EventRef {
            snap_id,
            ship_id,
            player_id,
        })
    }

    /// Materialize a compact `CloseCall` for a previously recorded `EventRef`,
    /// keeping only nearby rocks in exact iteration order.
    pub fn materialize_call(&self, ev: EventRef) -> Option<CloseCall> {
        let copy = if let Some(Some(s)) = self.kept.get(ev.snap_id) {
            s
        } else {
            &self
                .copies
                .iter()
                .find(|slot| slot.snap_id == Some(ev.snap_id))?
                .state
        };
        Some(Self::build_close_call(copy, ev.ship_id, self.nearby)?)
    }

    pub fn before_crash(&self, ship_id: u32) -> Option<CloseCall> {
        let copy = &self.copies.front()?.state;
        Self::build_close_call(copy, ship_id, self.nearby)
    }

    fn build_close_call(copy: &GameState, ship_id: u32, nearby: f64) -> Option<CloseCall> {
        let ship = *copy.find_ship(ship_id)?;
        let sx = ship.x;
        let sy = ship.y;
        let sz = ship.z;

        let n = copy.rocks.len();
        let mut nearby_count = 0usize;
        for i in 0..n {
            if copy.rock_x[i] * sx + copy.rock_y[i] * sy + copy.rock_z[i] * sz > nearby {
                nearby_count += 1;
            }
        }

        let mut rocks = Vec::with_capacity(nearby_count);
        let mut rock_x = Vec::with_capacity(nearby_count);
        let mut rock_y = Vec::with_capacity(nearby_count);
        let mut rock_z = Vec::with_capacity(nearby_count);
        for i in 0..n {
            let rx = copy.rock_x[i];
            let ry = copy.rock_y[i];
            let rz = copy.rock_z[i];
            if rx * sx + ry * sy + rz * sz > nearby {
                rocks.push(copy.rocks[i]);
                rock_x.push(rx);
                rock_y.push(ry);
                rock_z.push(rz);
            }
        }

        let snap = GameState {
            world: copy.world,
            thresh: copy.thresh,
            mode: copy.mode,
            ships: copy.ships.clone(),
            rocks,
            rock_x,
            rock_y,
            rock_z,
            bullets: copy.bullets.clone(),
            players: copy.players.clone(),
            now: copy.now,
            globe_rocks: copy.globe_rocks,
            rock_growth: copy.rock_growth,
            rock_supply: false,
            metered_fire: copy.metered_fire,
            opponent_lives: copy.opponent_lives,
            rounds: Vec::new(),
            started_at: copy.started_at,
            round_started_at: copy.round_started_at,
            ended_at: copy.ended_at,
            next_round_at: copy.next_round_at,
            next_id: copy.next_id,
        };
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
        Self::for_world(template.world)
    }

    pub fn for_world(world: World) -> Self {
        Self {
            state: GameState::new(world),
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
        let player = match scratch.state.find_player(call.player_id) {
            Some(p) if p.alive => p,
            _ => return false,
        };
        let ship_id = player.ship_id;
        let will_decide = ship_id.is_some()
            && (ship_id != pilot.ship_id || scratch.state.now >= pilot.decides_at);
        let bands = if will_decide {
            scratch.step_scratch.ensure_bands(&scratch.state)
        } else {
            None
        };
        let ship = if will_decide {
            ship_id.and_then(|sid| scratch.state.find_ship(sid))
        } else {
            None
        };
        let pressed = pilot.fly_with_ship_and_bands(
            &scratch.state,
            ship_id,
            ship,
            &mut rng,
            vm,
            &mut scratch.inputs_buf,
            &mut scratch.outputs_buf,
            bands,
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
        let player = match scratch.state.find_player(call.player_id) {
            Some(p) if p.alive => p,
            _ => return false,
        };
        if shots_fired > MAX_AIM_SHOTS {
            return false;
        }
        let ship_id = player.ship_id;
        let will_decide = ship_id.is_some()
            && (ship_id != pilot.ship_id || scratch.state.now >= pilot.decides_at);
        let bands = if will_decide {
            scratch.step_scratch.ensure_bands(&scratch.state)
        } else {
            None
        };
        let ship = if will_decide {
            ship_id.and_then(|sid| scratch.state.find_ship(sid))
        } else {
            None
        };
        let pressed = pilot.fly_with_ship_and_bands(
            &scratch.state,
            ship_id,
            ship,
            &mut rng,
            vm,
            &mut scratch.inputs_buf,
            &mut scratch.outputs_buf,
            bands,
        );
        step_with_scratch(
            &mut scratch.state,
            &[(call.player_id, pressed)],
            dt_ms,
            &mut rng,
            &mut scratch.events,
            &mut scratch.step_scratch,
        );
        let mut still_alive = false;
        if let Some(p) = scratch.state.find_player(call.player_id) {
            still_alive = p.alive;
            if let Some(fired_at) = p
                .ship_id
                .and_then(|sid| scratch.state.find_ship(sid))
                .and_then(|s| s.fired_at)
            {
                if Some(fired_at) != last_fired_at {
                    shots_fired += 1;
                    last_fired_at = Some(fired_at);
                }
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

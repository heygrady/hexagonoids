use std::collections::VecDeque;

use crate::constants::*;
use crate::dodging::{
    gets_away_with_scratch, hits_target_with_scratch, matches_aim_mode, CloseCall, DodgingScratch,
    LookBack, NeatPilotState,
};
use crate::math::heading_to_angular_velocity;
use crate::pilot::RulePilot;
use crate::rng::Rng;
use crate::state::GameState;
use crate::step::{
    kill_player, start_arena, step_with_scratch, step_with_scratch_and_regen, StepEvent,
    StepScratch,
};
use crate::vm::{OwnedPackedPhenotype, PlayerInputState, VmScratch};
use crate::world::World;

const PERSON_ID: u32 = 0;
const CLOSE_CALLS_MAX: usize = 8;
const AIM_MOMENTS_MAX: usize = 8;

#[derive(Clone, Copy, Debug)]
pub struct Hit {
    pub is_ship: bool,
    pub points: u32,
    pub speed: f64,
}

#[derive(Clone, Debug, Default)]
pub struct GameMetrics {
    pub score: u32,
    pub deaths: u32,
    pub shots_fired: u32,
    pub hits: Vec<Hit>,
    pub distance_traveled: f64,
    pub time_alive: f64,
    pub elapsed_ticks: u32,
    pub alive_frames: u32,
    pub time_moving: f64,
    pub thrust_frames: u32,
    pub fire_frames: u32,
    pub left_frames: u32,
    pub right_frames: u32,
}

struct ActiveFlight {
    player_id: u32,
    pilot_idx: usize,
    flight_slot: usize,
    last_speed: f64,
    last_fired_at: Option<f64>,
    pilot_state: NeatPilotState,
}

struct LandedRef {
    player_id: u32,
    pilot_idx: usize,
    flight_slot: usize,
    last_speed: f64,
}

#[derive(Clone, Debug)]
pub struct FlyTogetherOutput {
    pub metrics: Vec<Vec<GameMetrics>>,
    /// For each pilot `i`, the share of close calls it got away from (`0.0..=1.0`), or `None` if no close calls.
    pub close_call_shares: Vec<Option<f64>>,
    /// For each pilot `i`, the share of aiming moments it hit cleanly (`0.0..=1.0`), or `None` if no aiming moments.
    pub aim_shares: Vec<Option<f64>>,
}

/// Exact port of `flyTogether` + `getsAway` close-call evaluation in `flyTogether.ts`.
///
/// Crosses the FFI boundary **once** for an entire group of pilots flying together in one world!
pub fn fly_together_packed(
    phenotypes: &[OwnedPackedPhenotype],
    flights: usize,
    seed: &str,
    world_radius: f64,
    seats: usize,
    max_ticks: u32,
    dt_ms: f64,
    start_speed: f64,
    record_close_calls: bool,
    aim_mode: u8,
    globe_rocks: Option<f64>,
) -> FlyTogetherOutput {
    let world = World::new(world_radius);
    let mut state = GameState::new(world);
    let mut rng = Rng::from_seed_str(seed);

    start_arena(
        &mut state,
        seats,
        &mut rng,
        globe_rocks.unwrap_or(GLOBE_ROCKS),
    );
    if let Some(person) = state.find_player_mut(PERSON_ID) {
        person.lives = i64::MAX / 2;
    }
    let mut person_pilot = RulePilot::new(&mut rng);

    // Pre-compile all pilot VMs once
    let mut vms: Vec<VmScratch> = phenotypes
        .iter()
        .map(|p| {
            let mut vm = VmScratch::new(p.node_count);
            vm.compile(&p.as_ref(), INPUT_COUNT);
            vm
        })
        .collect();

    let mut results: Vec<Vec<GameMetrics>> = (0..phenotypes.len())
        .map(|_| Vec::with_capacity(flights))
        .collect();

    let mut line: VecDeque<usize> = VecDeque::with_capacity(flights * phenotypes.len());
    for _ in 0..flights {
        for i in 0..phenotypes.len() {
            line.push_back(i);
        }
    }

    let mut flying: Vec<ActiveFlight> = Vec::with_capacity(seats);
    let mut landed: Vec<LandedRef> = Vec::with_capacity(seats);
    let mut look_back = if record_close_calls || aim_mode > 0 {
        Some(LookBack::new(&state))
    } else {
        None
    };
    let mut moments: Vec<CloseCall> = Vec::new();
    let mut aim_moments: Vec<CloseCall> = Vec::new();

    let mut inputs_buf = [0.0_f64; INPUT_COUNT];
    let mut outputs_buf = [0.0_f64; OUTPUT_COUNT];
    let mut step_inputs: Vec<(u32, PlayerInputState)> = Vec::with_capacity(seats + 1);
    let mut events: Vec<StepEvent> = Vec::with_capacity(32);
    let mut step_scratch = StepScratch::new();
    let mut to_land: Vec<usize> = Vec::with_capacity(seats);

    let top_speed = MAX_SPEED * world.stretch;
    let radius = world.radius;

    while !line.is_empty() || !flying.is_empty() {
        step_inputs.clear();
        let person_in = person_pilot.fly(&state, PERSON_ID, &mut rng);
        step_inputs.push((PERSON_ID, person_in));

        // Snapshot active flights before step (new ships fly starting next tick)
        let active_count = flying.len();
        let any_deciding = flying[..active_count]
            .iter()
            .any(|f| state.now >= f.pilot_state.decides_at);
        let bands = if any_deciding {
            step_scratch.ensure_bands(&state)
        } else {
            None
        };
        for f in &mut flying[..active_count] {
            let pressed = f.pilot_state.fly_with_bands(
                &state,
                f.player_id,
                &mut rng,
                &mut vms[f.pilot_idx],
                &mut inputs_buf,
                &mut outputs_buf,
                bands,
            );

            // recorder.beforeStep
            if let Some(ship) = state
                .find_player(f.player_id)
                .and_then(|p| p.ship_id)
                .and_then(|sid| state.find_ship(sid))
            {
                let spd = ship.angular_velocity.length() / top_speed;
                f.last_speed = spd;
                let m = &mut results[f.pilot_idx][f.flight_slot];
                m.alive_frames += 1;
                if spd >= MOVING_SPEED {
                    m.time_moving += dt_ms;
                }
                if pressed.thrust {
                    m.thrust_frames += 1;
                }
                if pressed.fire {
                    m.fire_frames += 1;
                }
                if pressed.left {
                    m.left_frames += 1;
                }
                if pressed.right {
                    m.right_frames += 1;
                }
            }
            step_inputs.push((f.player_id, pressed));
        }

        if let Some(lb) = look_back.as_mut() {
            lb.look(&state);
        }

        step_with_scratch_and_regen(
            &mut state,
            &step_inputs,
            dt_ms,
            &mut rng,
            &mut events,
            &mut step_scratch,
            |state, player_id, rng| {
                if player_id == PERSON_ID {
                    return;
                }
                landed.retain(|l| l.player_id != player_id);
                match line.pop_front() {
                    None => {
                        kill_player(state, player_id);
                        state.players.retain(|p| p.id != player_id);
                    }
                    Some(pilot_idx) => {
                        // push(ship, world, startSpeed, rng)
                        if let Some(sid) =
                            state.find_player(player_id).and_then(|p| p.ship_id)
                        {
                            if let Some(s) = state.find_ship_mut(sid) {
                                let yaw = rng.gen() * TWO_PI;
                                let dir = rng.gen() * TWO_PI;
                                let spd = rng.gen() * start_speed * MAX_SPEED * world.stretch;
                                s.yaw = yaw;
                                s.angular_velocity =
                                    heading_to_angular_velocity(s.orientation, dir, spd);
                            }
                        }
                        let fired_at = state
                            .find_player(player_id)
                            .and_then(|p| p.ship_id)
                            .and_then(|sid| state.find_ship(sid))
                            .and_then(|s| s.fired_at);
                        let flight_slot = results[pilot_idx].len();
                        results[pilot_idx].push(GameMetrics::default());
                        flying.push(ActiveFlight {
                            player_id,
                            pilot_idx,
                            flight_slot,
                            last_speed: 0.0,
                            last_fired_at: fired_at,
                            pilot_state: NeatPilotState::default(),
                        });
                    }
                }
            },
        );

        // Process step events (hooks parity)
        for &ev in &events {
            match ev {
                StepEvent::ShipRockCollision { ship_id } => {
                    if record_close_calls {
                        if let Some(lb) = look_back.as_ref() {
                            // Check if this ship belongs to an actively flying pilot
                            // without cloning GameState twice.
                            let owner_pid = state
                                .find_ship(ship_id)
                                .map(|s| s.player_id)
                                .or_else(|| lb.front_ship_player_id(ship_id));
                            if let Some(pid) = owner_pid {
                                if flying.iter().any(|f| f.player_id == pid) {
                                    if let Some(moment) = lb.before_crash(ship_id) {
                                        moments.push(moment);
                                    }
                                }
                            }
                        }
                    }
                }
                StepEvent::ScoreChanged { player_id, points } => {
                    let is_ship = points == ARENA_KILL_VALUE;
                    if aim_mode > 0 && matches_aim_mode(aim_mode, is_ship) {
                        if let Some(lb) = look_back.as_ref() {
                            if let Some(ship_id) =
                                state.find_player(player_id).and_then(|p| p.ship_id)
                            {
                                if let Some(moment) = lb.before_crash(ship_id) {
                                    aim_moments.push(moment);
                                }
                            }
                        }
                    }
                    if let Some(f) = flying.iter().find(|f| f.player_id == player_id) {
                        let m = &mut results[f.pilot_idx][f.flight_slot];
                        m.score += points;
                        m.hits.push(Hit {
                            is_ship,
                            points,
                            speed: f.last_speed,
                        });
                    } else if let Some(l) = landed.iter().find(|l| l.player_id == player_id) {
                        let m = &mut results[l.pilot_idx][l.flight_slot];
                        m.score += points;
                        m.hits.push(Hit {
                            is_ship,
                            points,
                            speed: l.last_speed,
                        });
                    }
                }
                StepEvent::PlayerDied { player_id } => {
                    if let Some(f) = flying.iter().find(|f| f.player_id == player_id) {
                        results[f.pilot_idx][f.flight_slot].deaths += 1;
                    }
                }
                StepEvent::PlayerRegenerated { .. } => {
                    // Handled synchronously inside `step_with_scratch_and_regen` for exact RNG parity.
                }
            }
        }

        // afterStep for flights that were in the air before this tick
        to_land.clear();
        for idx in 0..active_count {
            let f = &mut flying[idx];
            let m = &mut results[f.pilot_idx][f.flight_slot];
            m.elapsed_ticks += 1;
            if let Some(ship) = state
                .find_player(f.player_id)
                .and_then(|p| p.ship_id)
                .and_then(|sid| state.find_ship(sid))
            {
                m.distance_traveled += ship.angular_velocity.length() * radius * (dt_ms / 1000.0);
                if ship.fired_at != f.last_fired_at {
                    f.last_fired_at = ship.fired_at;
                    if ship.fired_at.is_some() {
                        m.shots_fired += 1;
                    }
                }
            }
            if m.deaths > 0 || m.elapsed_ticks >= max_ticks {
                to_land.push(idx);
            }
        }

        // Land finished flights (reverse index order so Vec::remove stays valid)
        for &idx in to_land.iter().rev() {
            let f = flying.remove(idx);
            let m = &mut results[f.pilot_idx][f.flight_slot];
            m.time_alive = (m.elapsed_ticks as f64) * dt_ms;
            if m.deaths == 0 {
                kill_player(&mut state, f.player_id);
            }
            landed.retain(|l| l.player_id != f.player_id);
            landed.push(LandedRef {
                player_id: f.player_id,
                pilot_idx: f.pilot_idx,
                flight_slot: f.flight_slot,
                last_speed: f.last_speed,
            });
        }
    }

    // Let remaining shots in the air land
    let mut time = 0.0;
    while time <= BULLET_LIFETIME {
        step_with_scratch(&mut state, &[], dt_ms, &mut rng, &mut events, &mut step_scratch);
        for &ev in &events {
            if let StepEvent::ScoreChanged { player_id, points } = ev {
                if let Some(l) = landed.iter().find(|l| l.player_id == player_id) {
                    let m = &mut results[l.pilot_idx][l.flight_slot];
                    m.score += points;
                    m.hits.push(Hit {
                        is_ship: points == ARENA_KILL_VALUE,
                        points,
                        speed: l.last_speed,
                    });
                }
            }
        }
        time += dt_ms;
    }

    // Evaluate close calls if enabled
    let mut dodging_scratch = if (record_close_calls && !moments.is_empty())
        || (aim_mode > 0 && !aim_moments.is_empty())
    {
        Some(DodgingScratch::new(&state))
    } else {
        None
    };

    let close_call_shares = if record_close_calls && !moments.is_empty() {
        let count = CLOSE_CALLS_MAX.min(moments.len());
        let selected: Vec<&CloseCall> = (0..count)
            .map(|i| &moments[(i * moments.len()) / count])
            .collect();
        let scratch = dodging_scratch.as_mut().unwrap();
        vms.iter_mut()
            .map(|vm| {
                let escaped: usize = selected
                    .iter()
                    .filter(|call| gets_away_with_scratch(vm, call, dt_ms, scratch))
                    .count();
                Some(escaped as f64 / selected.len() as f64)
            })
            .collect()
    } else {
        vec![None; phenotypes.len()]
    };

    // Evaluate aiming moments if enabled
    let aim_shares = if aim_mode > 0 && !aim_moments.is_empty() {
        let count = AIM_MOMENTS_MAX.min(aim_moments.len());
        let selected: Vec<&CloseCall> = (0..count)
            .map(|i| &aim_moments[(i * aim_moments.len()) / count])
            .collect();
        let scratch = dodging_scratch.as_mut().unwrap();
        vms.iter_mut()
            .map(|vm| {
                let landed_hits: usize = selected
                    .iter()
                    .filter(|call| hits_target_with_scratch(vm, call, aim_mode, dt_ms, scratch))
                    .count();
                Some(landed_hits as f64 / selected.len() as f64)
            })
            .collect()
    } else {
        vec![None; phenotypes.len()]
    };

    FlyTogetherOutput {
        metrics: results,
        close_call_shares,
        aim_shares,
    }
}

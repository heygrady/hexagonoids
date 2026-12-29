use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::cell::RefCell;
use std::slice;

mod game;
pub use game::*;

use hexagonoids_core::constants::{GLOBE_ROCKS, INPUT_COUNT};
use hexagonoids_core::encoding::encode_game_state;
use hexagonoids_core::fly_together::fly_together_packed;
use hexagonoids_core::rng::Rng;
use hexagonoids_core::state::GameState;
use hexagonoids_core::step::{start_arena, step};
use hexagonoids_core::vm::{OwnedPackedPhenotype, PlayerInputState};
use hexagonoids_core::world::World;

thread_local! {
    static RESULT_BUF: RefCell<Vec<f64>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn wasm_alloc(len: usize, align: usize) -> *mut u8 {
    let layout = match Layout::from_size_align(len.max(1), align.max(1)) {
        Ok(l) => l,
        Err(_) => return std::ptr::null_mut(),
    };
    unsafe { std_alloc(layout) }
}

#[no_mangle]
pub extern "C" fn wasm_dealloc(ptr: *mut u8, len: usize, align: usize) {
    if ptr.is_null() {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(len.max(1), align.max(1)) {
        unsafe { std_dealloc(ptr, layout) };
    }
}

#[no_mangle]
pub extern "C" fn result_buf_ptr() -> *const f64 {
    RESULT_BUF.with(|b| b.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn result_buf_len() -> usize {
    RESULT_BUF.with(|b| b.borrow().len())
}

fn read_u32(bytes: &[u8], off: &mut usize) -> u32 {
    let v = u32::from_le_bytes(bytes[*off..*off + 4].try_into().unwrap());
    *off += 4;
    v
}

fn read_i32(bytes: &[u8], off: &mut usize) -> i32 {
    let v = i32::from_le_bytes(bytes[*off..*off + 4].try_into().unwrap());
    *off += 4;
    v
}

fn read_f64(bytes: &[u8], off: &mut usize) -> f64 {
    let v = f64::from_le_bytes(bytes[*off..*off + 8].try_into().unwrap());
    *off += 8;
    v
}

fn decode_phenotypes(bytes: &[u8]) -> Vec<OwnedPackedPhenotype> {
    let mut off = 0usize;
    let count = read_u32(bytes, &mut off) as usize;
    let mut out = Vec::with_capacity(count);
    for _ in 0..count {
        let node_count = read_u32(bytes, &mut off) as usize;
        let inputs_len = read_u32(bytes, &mut off) as usize;
        let outputs_len = read_u32(bytes, &mut off) as usize;
        let action_count = read_u32(bytes, &mut off) as usize;
        let output_activation = read_i32(bytes, &mut off);
        let recurrent_count = read_u32(bytes, &mut off) as usize;

        let mut inputs = Vec::with_capacity(inputs_len);
        for _ in 0..inputs_len {
            inputs.push(read_i32(bytes, &mut off));
        }
        let mut outputs = Vec::with_capacity(outputs_len);
        for _ in 0..outputs_len {
            outputs.push(read_i32(bytes, &mut off));
        }
        let action_types = bytes[off..off + action_count].to_vec();
        off += action_count;
        // Align to 4
        off = (off + 3) & !3;

        let mut action_node_or_from = Vec::with_capacity(action_count);
        for _ in 0..action_count {
            action_node_or_from.push(read_i32(bytes, &mut off));
        }
        let mut action_to_or_activation = Vec::with_capacity(action_count);
        for _ in 0..action_count {
            action_to_or_activation.push(read_i32(bytes, &mut off));
        }
        // Align to 8
        off = (off + 7) & !7;
        let mut action_value = Vec::with_capacity(action_count);
        for _ in 0..action_count {
            action_value.push(read_f64(bytes, &mut off));
        }

        let mut recurrent_from = Vec::with_capacity(recurrent_count);
        let mut recurrent_to = Vec::with_capacity(recurrent_count);
        let mut recurrent_weight = Vec::with_capacity(recurrent_count);
        if recurrent_count > 0 {
            for _ in 0..recurrent_count {
                recurrent_from.push(read_i32(bytes, &mut off));
            }
            for _ in 0..recurrent_count {
                recurrent_to.push(read_i32(bytes, &mut off));
            }
            off = (off + 7) & !7;
            for _ in 0..recurrent_count {
                recurrent_weight.push(read_f64(bytes, &mut off));
            }
        }

        out.push(OwnedPackedPhenotype {
            node_count,
            inputs,
            outputs,
            action_types,
            action_node_or_from,
            action_to_or_activation,
            action_value,
            output_activation,
            recurrent_from,
            recurrent_to,
            recurrent_weight,
        });
    }
    out
}

/// Run `flyTogether` (+ optional close-call `getsAway` evaluation) in one WASM call.
/// Results are written into `RESULT_BUF`; read via `result_buf_ptr()` and `result_buf_len()`.
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub extern "C" fn fly_together_wasm(
    networks_ptr: *const u8,
    networks_len: usize,
    flights: u32,
    seed_ptr: *const u8,
    seed_len: usize,
    world_radius: f64,
    seats: u32,
    max_ticks: u32,
    dt_ms: f64,
    start_speed: f64,
    record_close_calls: u32,
    aim_mode: u32,
    globe_rocks: f64,
    burst_fuel: u32,
) {
    let net_bytes = unsafe { slice::from_raw_parts(networks_ptr, networks_len) };
    let seed_bytes = unsafe { slice::from_raw_parts(seed_ptr, seed_len) };
    let seed = std::str::from_utf8(seed_bytes).unwrap_or("default-seed");
    let phenotypes = decode_phenotypes(net_bytes);
    let rocks = if globe_rocks.is_finite() && globe_rocks > 0.0 {
        Some(globe_rocks)
    } else {
        None
    };

    let output = fly_together_packed(
        &phenotypes,
        flights as usize,
        seed,
        world_radius,
        seats as usize,
        max_ticks,
        dt_ms,
        start_speed,
        record_close_calls != 0,
        aim_mode as u8,
        rocks,
        burst_fuel as u8,
    );

    RESULT_BUF.with(|b| {
        let mut buf = b.borrow_mut();
        buf.clear();
        buf.push(output.metrics.len() as f64);
        for (pilot_idx, pilot_flights) in output.metrics.iter().enumerate() {
            let share = output.close_call_shares[pilot_idx].unwrap_or(f64::NAN);
            buf.push(share);
            let aim_share = output.aim_shares[pilot_idx].unwrap_or(f64::NAN);
            buf.push(aim_share);
            buf.push(pilot_flights.len() as f64);
            for m in pilot_flights {
                buf.push(m.score as f64);
                buf.push(m.deaths as f64);
                buf.push(m.shots_fired as f64);
                buf.push(m.distance_traveled);
                buf.push(m.time_alive);
                buf.push(m.elapsed_ticks as f64);
                buf.push(m.alive_frames as f64);
                buf.push(m.time_moving);
                buf.push(m.thrust_frames as f64);
                buf.push(m.fire_frames as f64);
                buf.push(m.left_frames as f64);
                buf.push(m.right_frames as f64);
                buf.push(m.hits.len() as f64);
                for h in &m.hits {
                    buf.push(if h.is_ship { 1.0 } else { 0.0 });
                    buf.push(h.points as f64);
                    buf.push(h.speed);
                }
            }
        }
    });
}

/// Parity probe: runs `steps` ticks on a given `world_radius` with scripted key bitmasks
/// (bit0=left, bit1=right, bit2=thrust, bit3=fire) and writes final ship + rock + bullet state
/// plus the 30-float observation vector for player 0 into `RESULT_BUF`.
#[no_mangle]
pub extern "C" fn parity_probe_wasm(
    seed_ptr: *const u8,
    seed_len: usize,
    world_radius: f64,
    keys_ptr: *const u8,
    steps: u32,
    dt_ms: f64,
) {
    let seed_bytes = unsafe { slice::from_raw_parts(seed_ptr, seed_len) };
    let seed = std::str::from_utf8(seed_bytes).unwrap_or("parity");
    let keys = unsafe { slice::from_raw_parts(keys_ptr, steps as usize) };

    let mut state = GameState::new(World::new(world_radius));
    state.metered_fire = true;
    let mut rng = Rng::from_seed_str(seed);
    start_arena(&mut state, 0, &mut rng, GLOBE_ROCKS);

    let mut events = Vec::with_capacity(16);
    for &mask in keys {
        let input = PlayerInputState {
            left: (mask & 1) != 0,
            right: (mask & 2) != 0,
            thrust: (mask & 4) != 0,
            fire: (mask & 8) != 0,
        };
        step(&mut state, &[(0, input)], dt_ms, &mut rng, &mut events);
    }

    let mut enc = [0.0_f64; INPUT_COUNT];
    encode_game_state(&state, 0, 0.0, &mut enc);

    RESULT_BUF.with(|b| {
        let mut buf = b.borrow_mut();
        buf.clear();
        buf.push(state.now);
        buf.push(state.players[0].score as f64);
        buf.push(state.players[0].lives as f64);
        buf.push(state.ships.len() as f64);
        for s in &state.ships {
            buf.push(s.x);
            buf.push(s.y);
            buf.push(s.z);
            buf.push(s.yaw);
            buf.push(s.angular_velocity.x);
            buf.push(s.angular_velocity.y);
            buf.push(s.angular_velocity.z);
        }
        buf.push(state.rocks.len() as f64);
        for (i, r) in state.rocks.iter().enumerate() {
            buf.push(state.rock_x[i]);
            buf.push(state.rock_y[i]);
            buf.push(state.rock_z[i]);
            buf.push(r.size as f64);
        }
        buf.push(state.bullets.len() as f64);
        for bl in &state.bullets {
            buf.push(bl.x);
            buf.push(bl.y);
            buf.push(bl.z);
        }
        for &v in &enc {
            buf.push(v);
        }
    });
}

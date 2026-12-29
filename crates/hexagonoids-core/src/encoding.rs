use std::f64::consts::PI;

use crate::constants::*;
use crate::math::{get_ship_axes, ShipAxes};
use crate::state::{GameState, RockBandIndex, Ship};

const SHIP_ANGLE: f64 = SHIP_RADIUS / RADIUS;
const BULLET_ANGLE: f64 = BULLET_RADIUS / RADIUS;
const DANGER_SECONDS: f64 = 3.0;
const DANGER_MARGIN: f64 = PI / 120.0;
const AIM_WIDTH: f64 = PI / 45.0;
const THREAT_AIM_WIDTH: f64 = PI / 12.0;
const BULLET_SECONDS: f64 = BULLET_LIFETIME / 1000.0;
const SHIP_RANGE: f64 = 1.0;

#[inline]
fn rock_range() -> f64 {
    BULLET_TRAVEL_DISTANCE.sin()
}

#[derive(Clone, Copy)]
struct Sighting {
    right: f64,
    ahead: f64,
    speed_right: f64,
    speed_ahead: f64,
    radius: f64,
}

#[inline]
fn sight_entity(
    x: f64,
    y: f64,
    z: f64,
    avx: f64,
    avy: f64,
    avz: f64,
    radius: f64,
    ship: &Ship,
    axes: &ShipAxes,
    scale: f64,
) -> Sighting {
    let right = (x * axes.right_x + y * axes.right_y + z * axes.right_z) * scale;
    let ahead = (x * axes.forward_x + y * axes.forward_y + z * axes.forward_z) * scale;

    let wx = avx - ship.angular_velocity.x;
    let wy = avy - ship.angular_velocity.y;
    let wz = avz - ship.angular_velocity.z;
    let vx = wy * z - wz * y;
    let vy = wz * x - wx * z;
    let vz = wx * y - wy * x;

    Sighting {
        right,
        ahead,
        speed_right: (vx * axes.right_x + vy * axes.right_y + vz * axes.right_z) * scale,
        speed_ahead: (vx * axes.forward_x + vy * axes.forward_y + vz * axes.forward_z) * scale,
        radius,
    }
}

/// Branchless octant classifier matching `atan2(right, ahead)` for `DIRECTION_COUNT = 8`,
/// falling back to `atan2` only on exact axis/diagonal ties for 100% bit-exact parity.
#[inline]
fn direction_of(s: &Sighting) -> usize {
    let r = s.right;
    let a = s.ahead;
    if r == 0.0 || a == 0.0 || r.abs() == a.abs() {
        let half_turns = r.atan2(a) / PI;
        return (((half_turns + 1.0) * 0.5 * (DIRECTION_COUNT as f64)).floor() as isize)
            .rem_euclid(DIRECTION_COUNT as isize) as usize;
    }
    if r < 0.0 {
        if a < 0.0 {
            if r > a {
                0
            } else {
                1
            }
        } else if -r > a {
            2
        } else {
            3
        }
    } else if a >= 0.0 {
        if r < a {
            4
        } else {
            5
        }
    } else if r > -a {
        6
    } else {
        7
    }
}

#[inline]
fn danger_of(s: &Sighting, distance2: f64, speed2: f64, rs: f64, current_max: f64) -> f64 {
    let closing = -rs;
    if closing <= 0.0 || speed2 == 0.0 {
        return 0.0;
    }
    let reach = s.radius + SHIP_ANGLE + DANGER_MARGIN;
    let passes2 = (distance2 - (closing * closing) / speed2).max(0.0);
    let early = if passes2 < reach * reach {
        ((reach * reach - passes2) / speed2).sqrt()
    } else {
        0.0
    };
    let seconds = (closing / speed2 - early).max(0.0);
    if seconds >= DANGER_SECONDS {
        return 0.0;
    }
    let time_factor = 1.0 - seconds / DANGER_SECONDS;
    if time_factor <= current_max {
        return 0.0;
    }
    let near = (2.0 - passes2.sqrt() / reach).clamp(0.0, 1.0);
    time_factor * near
}

#[inline]
fn aim_at_opt(
    s: &Sighting,
    distance2: f64,
    dist: f64,
    speed2: f64,
    b: f64,
    aims_off: f64,
    need_turn: bool,
    best_on_target: f64,
) -> (Option<f64>, f64) {
    let a = BULLET_SPEED * BULLET_SPEED - speed2;
    // Exact algebraic check to skip sqrt + 2x atan2 when rock is farther than nearest
    // and cannot be reached within BULLET_SECONDS.
    if !need_turn && a > 1e-9 {
        let rhs = a * BULLET_SECONDS - b;
        if rhs < 0.0 || distance2 > BULLET_SECONDS * (rhs - b) {
            return (None, 0.0);
        }
    }
    let disc = b * b + a * distance2;
    let valid = a > 1e-9 && disc >= 0.0;
    let seconds = if valid { (b + disc.sqrt()) / a } else { f64::NAN };
    let in_range = valid && seconds >= 0.0 && seconds <= BULLET_SECONDS;
    if !need_turn && !in_range {
        return (None, 0.0);
    }
    if !in_range {
        let angle = s.right.atan2(s.ahead) + aims_off;
        return (if need_turn { Some(angle / PI) } else { None }, 0.0);
    }
    let angle =
        (s.right + s.speed_right * seconds).atan2(s.ahead + s.speed_ahead * seconds) + aims_off;
    // Since atan(u) <= u for u >= 0, skip the second atan2 when even the upper bound
    // cannot beat `best_on_target` (or is <= 0).
    let max_half = s.radius / dist;
    let max_on_target = 1.0 - (angle.abs() - max_half) / AIM_WIDTH;
    let on_target = if max_on_target <= best_on_target {
        0.0
    } else {
        let misses = angle.abs() - s.radius.atan2(dist);
        let v = (1.0 - misses / AIM_WIDTH).clamp(0.0, 1.0);
        if v > best_on_target {
            v
        } else {
            best_on_target
        }
    };
    (if need_turn { Some(angle / PI) } else { None }, on_target)
}

#[inline]
fn note(inputs: &mut [f64; INPUT_COUNT], start: usize, dir: usize, value: f64) {
    if value <= 0.0 {
        return;
    }
    let idx = start + dir;
    if value > inputs[idx] {
        inputs[idx] = value;
    }
}

#[inline]
fn process_rock(
    inputs: &mut [f64; INPUT_COUNT],
    x: f64,
    y: f64,
    z: f64,
    rock: &crate::state::Rock,
    ship: &Ship,
    axes: &ShipAxes,
    scale: f64,
    inv_rr: f64,
    nearest_rock: &mut f64,
    nearest_small_rock: &mut f64,
) {
    let s = sight_entity(
        x,
        y,
        z,
        rock.angular_velocity.x,
        rock.angular_velocity.y,
        rock.angular_velocity.z,
        rock_angle_for_size(rock.size),
        ship,
        axes,
        scale,
    );
    let distance2 = s.right * s.right + s.ahead * s.ahead;
    let speed2 = s.speed_right * s.speed_right + s.speed_ahead * s.speed_ahead;
    let rs = s.right * s.speed_right + s.ahead * s.speed_ahead;
    let dist = distance2.sqrt();
    let gap = (dist - SHIP_ANGLE - s.radius).max(0.0);
    let dir = direction_of(&s);
    note(inputs, INPUT_ROCKS, dir, 1.0 - gap * inv_rr);
    let cur_danger = inputs[INPUT_DANGER + dir];
    let d = danger_of(&s, distance2, speed2, rs, cur_danger);
    if d > cur_danger {
        inputs[INPUT_DANGER + dir] = d;
    }

    let is_small = rock.size == ROCK_SMALL_SIZE;
    let need_rock_turn = dist < *nearest_rock;
    let need_small_turn = is_small && dist < *nearest_small_rock;
    let need_turn = need_rock_turn || need_small_turn;
    let best_ot = if is_small {
        inputs[INPUT_ROCK_SIGHT + 1].min(inputs[INPUT_SMALL_ROCK_SIGHT + 1])
    } else {
        inputs[INPUT_ROCK_SIGHT + 1]
    };
    let (turn_opt, on_target) = aim_at_opt(
        &s,
        distance2,
        dist,
        speed2,
        rs,
        0.0,
        need_turn,
        best_ot,
    );
    if let Some(turn) = turn_opt {
        if need_rock_turn {
            *nearest_rock = dist;
            inputs[INPUT_ROCK_SIGHT] = turn;
        }
        if need_small_turn {
            *nearest_small_rock = dist;
            inputs[INPUT_SMALL_ROCK_SIGHT] = turn;
        }
    }
    if on_target > inputs[INPUT_ROCK_SIGHT + 1] {
        inputs[INPUT_ROCK_SIGHT + 1] = on_target;
    }
    if is_small && on_target > inputs[INPUT_SMALL_ROCK_SIGHT + 1] {
        inputs[INPUT_SMALL_ROCK_SIGHT + 1] = on_target;
    }
}

/// Exact 34-float observation encoder for an already-located alive `ship`.
pub fn encode_game_state_for_ship(
    state: &GameState,
    ship: &Ship,
    aims_off: f64,
    inputs: &mut [f64; INPUT_COUNT],
    bands: Option<&RockBandIndex>,
) {
    inputs.fill(0.0);
    if !ship.alive {
        return;
    }

    inputs[INPUT_BURST] = state
        .find_player(ship.player_id)
        .map(|p| p.burst)
        .unwrap_or(0.0);

    let axes = get_ship_axes(ship.orientation, ship.yaw);
    let stretch = state.world.stretch;
    let scale = 1.0 / stretch;
    let top_speed = MAX_SPEED * stretch;
    let rr = rock_range();
    let inv_rr = 1.0 / rr;

    let sx = ship.x;
    let sy = ship.y;
    let sz = ship.z;

    // Ship velocity: angularVelocity × position
    let av = ship.angular_velocity;
    let vx = av.y * sz - av.z * sy;
    let vy = av.z * sx - av.x * sz;
    let vz = av.x * sy - av.y * sx;
    inputs[INPUT_SPEED] = (vx * axes.right_x + vy * axes.right_y + vz * axes.right_z) / top_speed;
    inputs[INPUT_SPEED + 1] =
        (vx * axes.forward_x + vy * axes.forward_y + vz * axes.forward_z) / top_speed;

    // Rocks
    let sight_rocks = state.thresh.sight_rocks;
    let mut nearest_rock = f64::INFINITY;
    let mut nearest_small_rock = f64::INFINITY;
    let rocks = state.rocks.as_slice();

    if let Some(b) = bands {
        let rx = state.rock_x.as_slice();
        let ry = state.rock_y.as_slice();
        let rz = state.rock_z.as_slice();
        let max_dy = RockBandIndex::max_dy_for_dot(sight_rocks) + b.drift;
        let (b_lo, b_hi) = RockBandIndex::band_range(sy, max_dy);
        let start = b.starts[b_lo] as usize;
        let end = b.starts[b_hi + 1] as usize;
        let orig = &b.orig_idx;
        for k in start..end {
            let oi = orig[k] as usize;
            let x = rx[oi];
            let y = ry[oi];
            let z = rz[oi];
            if sx * x + sy * y + sz * z >= sight_rocks {
                process_rock(
                    inputs,
                    x,
                    y,
                    z,
                    &rocks[oi],
                    ship,
                    &axes,
                    scale,
                    inv_rr,
                    &mut nearest_rock,
                    &mut nearest_small_rock,
                );
            }
        }
    } else {
        let rx = state.rock_x.as_slice();
        let ry = state.rock_y.as_slice();
        let rz = state.rock_z.as_slice();
        let n = rocks.len().min(rx.len()).min(ry.len()).min(rz.len());
        let mut i = 0;
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        {
            use core::arch::wasm32::*;
            let vsx = f64x2_splat(sx);
            let vsy = f64x2_splat(sy);
            let vsz = f64x2_splat(sz);
            let vthresh = f64x2_splat(sight_rocks);
            while i + 2 <= n {
                let vrx = unsafe { v128_load(rx.as_ptr().add(i) as *const v128) };
                let vry = unsafe { v128_load(ry.as_ptr().add(i) as *const v128) };
                let vrz = unsafe { v128_load(rz.as_ptr().add(i) as *const v128) };
                let dot = f64x2_add(
                    f64x2_add(f64x2_mul(vsx, vrx), f64x2_mul(vsy, vry)),
                    f64x2_mul(vsz, vrz),
                );
                let mask = u64x2_bitmask(f64x2_ge(dot, vthresh));
                if mask != 0 {
                    if (mask & 1) != 0 {
                        process_rock(
                            inputs,
                            rx[i],
                            ry[i],
                            rz[i],
                            &rocks[i],
                            ship,
                            &axes,
                            scale,
                            inv_rr,
                            &mut nearest_rock,
                            &mut nearest_small_rock,
                        );
                    }
                    if (mask & 2) != 0 {
                        process_rock(
                            inputs,
                            rx[i + 1],
                            ry[i + 1],
                            rz[i + 1],
                            &rocks[i + 1],
                            ship,
                            &axes,
                            scale,
                            inv_rr,
                            &mut nearest_rock,
                            &mut nearest_small_rock,
                        );
                    }
                }
                i += 2;
            }
        }
        while i < n {
            if sx * rx[i] + sy * ry[i] + sz * rz[i] >= sight_rocks {
                process_rock(
                    inputs,
                    rx[i],
                    ry[i],
                    rz[i],
                    &rocks[i],
                    ship,
                    &axes,
                    scale,
                    inv_rr,
                    &mut nearest_rock,
                    &mut nearest_small_rock,
                );
            }
            i += 1;
        }
    }

    // Other ships
    let sight_ships = state.thresh.sight_ships;
    let threat_range = state.thresh.gun_range;
    let mut nearest_ship = f64::INFINITY;
    for other in &state.ships {
        if other.id == ship.id {
            continue;
        }
        let dot = sx * other.x + sy * other.y + sz * other.z;
        if dot <= sight_ships {
            continue;
        }
        if !state.can_be_hit(other) {
            continue;
        }
        let s = sight_entity(
            other.x,
            other.y,
            other.z,
            other.angular_velocity.x,
            other.angular_velocity.y,
            other.angular_velocity.z,
            SHIP_ANGLE,
            ship,
            &axes,
            scale,
        );
        let distance2 = s.right * s.right + s.ahead * s.ahead;
        let speed2 = s.speed_right * s.speed_right + s.speed_ahead * s.speed_ahead;
        let rs = s.right * s.speed_right + s.ahead * s.speed_ahead;
        let dist = distance2.sqrt();
        let gap = (dist - SHIP_ANGLE - s.radius).max(0.0);
        let dir = direction_of(&s);
        note(inputs, INPUT_SHIPS, dir, 1.0 - gap / SHIP_RANGE);
        let cur_danger = inputs[INPUT_DANGER + dir];
        let d = danger_of(&s, distance2, speed2, rs, cur_danger);
        if d > cur_danger {
            inputs[INPUT_DANGER + dir] = d;
        }

        let need_turn = dist < nearest_ship;
        let (turn_opt, on_target) = aim_at_opt(
            &s,
            distance2,
            dist,
            speed2,
            rs,
            aims_off,
            need_turn,
            inputs[INPUT_SHIP_SIGHT + 1],
        );
        if let Some(turn) = turn_opt {
            nearest_ship = dist;
            inputs[INPUT_SHIP_SIGHT] = turn;
        }
        if on_target > inputs[INPUT_SHIP_SIGHT + 1] {
            inputs[INPUT_SHIP_SIGHT + 1] = on_target;
        }
        if dot >= threat_range {
            let enemy_axes = get_ship_axes(other.orientation, other.yaw);
            let dx = sx - other.x;
            let dy = sy - other.y;
            let dz = sz - other.z;
            let enemy_ahead =
                dx * enemy_axes.forward_x + dy * enemy_axes.forward_y + dz * enemy_axes.forward_z;
            let enemy_right =
                dx * enemy_axes.right_x + dy * enemy_axes.right_y + dz * enemy_axes.right_z;
            let enemy_miss_angle = enemy_right.atan2(enemy_ahead).abs();
            let threat = (1.0 - enemy_miss_angle / THREAT_AIM_WIDTH).clamp(0.0, 1.0);
            if threat > inputs[INPUT_THREAT_AIM] {
                inputs[INPUT_THREAT_AIM] = threat;
            }
        }
    }

    // Enemy bullets
    for bullet in &state.bullets {
        if bullet.player_id == ship.player_id {
            continue;
        }
        if sx * bullet.x + sy * bullet.y + sz * bullet.z < sight_rocks {
            continue;
        }
        let s = sight_entity(
            bullet.x,
            bullet.y,
            bullet.z,
            bullet.angular_velocity.x,
            bullet.angular_velocity.y,
            bullet.angular_velocity.z,
            BULLET_ANGLE,
            ship,
            &axes,
            scale,
        );
        let distance2 = s.right * s.right + s.ahead * s.ahead;
        let speed2 = s.speed_right * s.speed_right + s.speed_ahead * s.speed_ahead;
        let rs = s.right * s.speed_right + s.ahead * s.speed_ahead;
        let dir = direction_of(&s);
        let cur_danger = inputs[INPUT_DANGER + dir];
        let d = danger_of(&s, distance2, speed2, rs, cur_danger);
        if d > cur_danger {
            inputs[INPUT_DANGER + dir] = d;
        }
    }
}

/// Exact 31-float observation encoder matching `encoding/encodeGameState.ts`,
/// optionally accelerated by a prebuilt `RockBandIndex`.
pub fn encode_game_state_with_bands(
    state: &GameState,
    player_id: u32,
    aims_off: f64,
    inputs: &mut [f64; INPUT_COUNT],
    bands: Option<&RockBandIndex>,
) {
    if let Some(ship) = state
        .find_player(player_id)
        .and_then(|p| p.ship_id)
        .and_then(|sid| state.find_ship(sid))
    {
        encode_game_state_for_ship(state, ship, aims_off, inputs, bands);
    } else {
        inputs.fill(0.0);
    }
}

/// Exact 31-float observation encoder matching `encoding/encodeGameState.ts`.
pub fn encode_game_state(
    state: &GameState,
    player_id: u32,
    aims_off: f64,
    inputs: &mut [f64; INPUT_COUNT],
) {
    encode_game_state_with_bands(state, player_id, aims_off, inputs, None);
}

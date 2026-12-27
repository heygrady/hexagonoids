use std::f64::consts::PI;

use crate::constants::*;
use crate::math::{get_ship_axes, ShipAxes};
use crate::state::{GameState, Ship};

const SHIP_ANGLE: f64 = SHIP_RADIUS / RADIUS;
const DANGER_SECONDS: f64 = 3.0;
const DANGER_MARGIN: f64 = PI / 120.0;
const AIM_WIDTH: f64 = PI / 12.0;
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

#[inline]
fn direction_of(s: &Sighting) -> usize {
    let half_turns = s.right.atan2(s.ahead) / PI;
    (((half_turns + 1.0) * 0.5 * (DIRECTION_COUNT as f64)).floor() as isize)
        .rem_euclid(DIRECTION_COUNT as isize) as usize
}

#[inline]
fn danger_of(s: &Sighting) -> f64 {
    let speed2 = s.speed_right * s.speed_right + s.speed_ahead * s.speed_ahead;
    let closing = -(s.right * s.speed_right + s.ahead * s.speed_ahead);
    if closing <= 0.0 || speed2 == 0.0 {
        return 0.0;
    }
    let reach = s.radius + SHIP_ANGLE + DANGER_MARGIN;
    let distance2 = s.right * s.right + s.ahead * s.ahead;
    let passes2 = (distance2 - (closing * closing) / speed2).max(0.0);
    let early = ((reach * reach - passes2).max(0.0) / speed2).sqrt();
    let seconds = (closing / speed2 - early).max(0.0);
    let near = (2.0 - passes2.sqrt() / reach).clamp(0.0, 1.0);
    (1.0 - seconds / DANGER_SECONDS).max(0.0) * near
}

#[inline]
fn aim_at(s: &Sighting, aims_off: f64) -> (f64, f64) {
    let distance2 = s.right * s.right + s.ahead * s.ahead;
    let a = BULLET_SPEED * BULLET_SPEED
        - s.speed_right * s.speed_right
        - s.speed_ahead * s.speed_ahead;
    let b = s.right * s.speed_right + s.ahead * s.speed_ahead;
    let seconds = (b + (b * b + a * distance2).max(0.0).sqrt()) / a;
    let lead = seconds.min(BULLET_SECONDS);
    let angle = (s.right + s.speed_right * lead).atan2(s.ahead + s.speed_ahead * lead) + aims_off;
    let misses = angle.abs() - s.radius.atan2(distance2.sqrt());
    let on_target = if seconds > BULLET_SECONDS {
        0.0
    } else {
        (1.0 - misses / AIM_WIDTH).clamp(0.0, 1.0)
    };
    (angle / PI, on_target)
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

/// Exact 30-float observation encoder matching `encoding/encodeGameState.ts`.
pub fn encode_game_state(
    state: &GameState,
    player_id: u32,
    aims_off: f64,
    inputs: &mut [f64; INPUT_COUNT],
) {
    inputs.fill(0.0);

    let ship = match state
        .find_player(player_id)
        .and_then(|p| p.ship_id)
        .and_then(|sid| state.find_ship(sid))
    {
        Some(s) if s.alive => s,
        _ => return,
    };

    let axes = get_ship_axes(ship.orientation, ship.yaw);
    let stretch = state.world.stretch;
    let scale = 1.0 / stretch;
    let top_speed = MAX_SPEED * stretch;
    let rr = rock_range();

    // Ship velocity: angularVelocity × position
    let av = ship.angular_velocity;
    let vx = av.y * ship.z - av.z * ship.y;
    let vy = av.z * ship.x - av.x * ship.z;
    let vz = av.x * ship.y - av.y * ship.x;
    inputs[INPUT_SPEED] = (vx * axes.right_x + vy * axes.right_y + vz * axes.right_z) / top_speed;
    inputs[INPUT_SPEED + 1] =
        (vx * axes.forward_x + vy * axes.forward_y + vz * axes.forward_z) / top_speed;

    // Rocks
    let sight_rocks = state.thresh.sight_rocks;
    let mut nearest_rock = f64::INFINITY;
    for rock in &state.rocks {
        if ship.x * rock.x + ship.y * rock.y + ship.z * rock.z < sight_rocks {
            continue;
        }
        let s = sight_entity(
            rock.x,
            rock.y,
            rock.z,
            rock.angular_velocity.x,
            rock.angular_velocity.y,
            rock.angular_velocity.z,
            rock_angle_for_size(rock.size),
            ship,
            &axes,
            scale,
        );
        let dist = (s.right * s.right + s.ahead * s.ahead).sqrt();
        let gap = (dist - SHIP_ANGLE - s.radius).max(0.0);
        let dir = direction_of(&s);
        note(inputs, INPUT_ROCKS, dir, 1.0 - gap / rr);
        note(inputs, INPUT_DANGER, dir, danger_of(&s));

        let (turn, on_target) = aim_at(&s, 0.0);
        if dist < nearest_rock {
            nearest_rock = dist;
            inputs[INPUT_ROCK_SIGHT] = turn;
        }
        if on_target > inputs[INPUT_ROCK_SIGHT + 1] {
            inputs[INPUT_ROCK_SIGHT + 1] = on_target;
        }
    }

    // Other ships
    let sight_ships = state.thresh.sight_ships;
    let mut nearest_ship = f64::INFINITY;
    for other in &state.ships {
        if other.id == ship.id || !state.can_be_hit(other) {
            continue;
        }
        if ship.x * other.x + ship.y * other.y + ship.z * other.z <= sight_ships {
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
        let dist = (s.right * s.right + s.ahead * s.ahead).sqrt();
        let gap = (dist - SHIP_ANGLE - s.radius).max(0.0);
        let dir = direction_of(&s);
        note(inputs, INPUT_SHIPS, dir, 1.0 - gap / SHIP_RANGE);
        note(inputs, INPUT_DANGER, dir, danger_of(&s));

        let (turn, on_target) = aim_at(&s, aims_off);
        if dist < nearest_ship {
            nearest_ship = dist;
            inputs[INPUT_SHIP_SIGHT] = turn;
        }
        if on_target > inputs[INPUT_SHIP_SIGHT + 1] {
            inputs[INPUT_SHIP_SIGHT + 1] = on_target;
        }
    }
}

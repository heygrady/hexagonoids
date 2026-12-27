use std::f64::consts::FRAC_PI_3;

use crate::constants::*;
use crate::math::{get_ship_axes, ShipAxes};
use crate::rng::Rng;
use crate::state::{GameState, RockBandIndex, Ship};
use crate::vm::PlayerInputState;

const SHIP_ANGLE: f64 = SHIP_RADIUS / RADIUS;
const MARGIN: f64 = 1.5 * DEG_TO_RAD;
const TURN_SPEED: f64 = TURN_RATE * 0.6;
const PUSH: f64 = ACCELERATION_RATE * 0.75;
const LOOKAHEAD: f64 = 2.4;
const WAYS_OUT: usize = 12;
const ROUNDING: f64 = 1e-12;
const BULLET_SECONDS: f64 = BULLET_LIFETIME / 1000.0;
const SHOOTING_RANGE: f64 = 14.0 * DEG_TO_RAD;
const ROCK_DISTANCE: f64 = 12.0 * DEG_TO_RAD;
const PIECES_DISTANCE: f64 = 8.0 * DEG_TO_RAD;
const ROCK_AIM: f64 = 0.3;
const CHASE_MIN_MS: f64 = 5000.0;
const CHASE_MAX_MS: f64 = 12000.0;

// 16 lookahead moments: 0.15, 0.30, ..., 2.40 (matching `for (t = 0.15; t <= 2.4; t += 0.15)`)
const MOMENT_COUNT: usize = 16;
const MOMENTS: [f64; MOMENT_COUNT] = [
    0.15, 0.30, 0.45, 0.60, 0.75, 0.90, 1.05, 1.20, 1.35, 1.50, 1.65, 1.80, 1.95, 2.10, 2.25,
    2.40,
];

#[derive(Clone, Copy)]
struct PilotSighting {
    id: u32,
    is_ship: bool,
    ahead: f64,
    right: f64,
    speed_ahead: f64,
    speed_right: f64,
    distance: f64,
    radius: f64,
}

#[derive(Clone, Copy)]
struct Move {
    angle: f64,
    thrust: bool,
}

#[derive(Clone, Copy)]
struct Plan {
    heading_x: f64,
    heading_y: f64,
    heading_z: f64,
    thrust: bool,
    shoot: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct PilotHabits {
    pub reaction: f64,
    pub aim_error: f64,
    pub steadiness: f64,
    pub trigger: f64,
    pub keep_away: f64,
    pub nerve: f64,
    pub cruise: f64,
}

#[inline]
fn between(rng: &mut Rng, low: f64, high: f64) -> f64 {
    low + rng.gen() * (high - low)
}

pub fn roll_habits(rng: &mut Rng) -> PilotHabits {
    PilotHabits {
        reaction: between(rng, 100.0, 170.0),
        aim_error: between(rng, 25.0, 45.0) * DEG_TO_RAD,
        steadiness: between(rng, 3.0, 6.0) * DEG_TO_RAD,
        trigger: between(rng, 0.12, 0.3),
        keep_away: between(rng, 10.0, 16.0) * DEG_TO_RAD,
        nerve: between(rng, 1.6, 2.2),
        cruise: between(rng, 9.0, 14.0) * DEG_TO_RAD,
    }
}

#[inline]
fn pushed_by(mv: Move, delay: f64, t: f64) -> f64 {
    if !mv.thrust {
        return 0.0;
    }
    let push_from = delay + mv.angle.abs() / TURN_SPEED;
    let dt = (t - push_from).max(0.0);
    PUSH * dt * dt * 0.5
}

#[inline]
fn room_at(x: f64, y: f64, radius: f64) -> f64 {
    (x * x + y * y).sqrt() - radius - SHIP_ANGLE - MARGIN
}

#[inline]
fn reach_of(radius: f64) -> f64 {
    radius + SHIP_ANGLE + MARGIN + ROUNDING
}

fn find_crash(
    things: &[PilotSighting],
    mv: Move,
    delay: f64,
    until: f64,
    except_idx: Option<usize>,
) -> f64 {
    let (sin, cos) = mv.angle.sin_cos();
    let farthest = pushed_by(mv, delay, LOOKAHEAD);
    let mut crash = until;
    for (idx, thing) in things.iter().enumerate() {
        if except_idx == Some(idx) {
            continue;
        }
        let reach = reach_of(thing.radius);
        let speed = thing.speed_ahead.abs() + thing.speed_right.abs();
        if thing.distance - speed * LOOKAHEAD - farthest > reach {
            continue;
        }
        for &t in &MOMENTS {
            if t >= crash {
                break;
            }
            let pushed = pushed_by(mv, delay, t);
            let x = thing.ahead + thing.speed_ahead * t - pushed * cos;
            let y = thing.right + thing.speed_right * t - pushed * sin;
            if x * x + y * y < reach * reach && room_at(x, y, thing.radius) < 0.0 {
                crash = t;
            }
        }
    }
    if crash < until {
        crash
    } else {
        f64::INFINITY
    }
}

fn find_way_out(things: &[PilotSighting], delay: f64, places: &mut Vec<f64>) -> Move {
    let needed = things.len() * MOMENT_COUNT * 3;
    if places.len() < needed {
        places.resize(needed, 0.0);
    }
    let mut i = 0;
    for &t in &MOMENTS {
        for thing in things {
            places[i] = thing.ahead + thing.speed_ahead * t;
            places[i + 1] = thing.right + thing.speed_right * t;
            places[i + 2] = reach_of(thing.radius);
            i += 3;
        }
    }

    let mut best = Move {
        angle: 0.0,
        thrust: false,
    };
    let mut best_crash = f64::NEG_INFINITY;
    let mut best_room = f64::NEG_INFINITY;

    // Precomputed (angle, sin, cos) for the 12 escape directions (step of pi/6).
    const S3_2: f64 = 0.8660254037844386_f64;
    const WAY_TABLE: [(f64, f64, f64); WAYS_OUT] = [
        ((0.0 / 12.0 - 0.5) * TWO_PI, 0.0, -1.0),
        ((1.0 / 12.0 - 0.5) * TWO_PI, -0.5, -S3_2),
        ((2.0 / 12.0 - 0.5) * TWO_PI, -S3_2, -0.5),
        ((3.0 / 12.0 - 0.5) * TWO_PI, -1.0, 0.0),
        ((4.0 / 12.0 - 0.5) * TWO_PI, -S3_2, 0.5),
        ((5.0 / 12.0 - 0.5) * TWO_PI, -0.5, S3_2),
        ((6.0 / 12.0 - 0.5) * TWO_PI, 0.0, 1.0),
        ((7.0 / 12.0 - 0.5) * TWO_PI, 0.5, S3_2),
        ((8.0 / 12.0 - 0.5) * TWO_PI, S3_2, 0.5),
        ((9.0 / 12.0 - 0.5) * TWO_PI, 1.0, 0.0),
        ((10.0 / 12.0 - 0.5) * TWO_PI, S3_2, -0.5),
        ((11.0 / 12.0 - 0.5) * TWO_PI, 0.5, -S3_2),
    ];

    for way in -1..(WAYS_OUT as isize) {
        let (mv, sin, cos) = if way < 0 {
            let (s, c) = best.angle.sin_cos();
            (best, s, c)
        } else {
            let (angle, s, c) = WAY_TABLE[way as usize];
            (
                Move {
                    angle,
                    thrust: true,
                },
                s,
                c,
            )
        };
        let mut room = f64::INFINITY;
        let mut crash = f64::INFINITY;
        let mut idx = 0;
        for &t in &MOMENTS {
            let pushed = pushed_by(mv, delay, t);
            let pushed_ahead = pushed * cos;
            let pushed_right = pushed * sin;
            for thing in things {
                let x = places[idx] - pushed_ahead;
                let y = places[idx + 1] - pushed_right;
                let reach = room + places[idx + 2];
                idx += 3;
                if x * x + y * y >= reach * reach || reach < 0.0 {
                    continue;
                }
                let r = room_at(x, y, thing.radius);
                if r < room {
                    room = r;
                }
            }
            if room < 0.0 {
                crash = t;
                break;
            }
            if best_crash == crash && room <= best_room {
                break;
            }
        }
        let is_better = if crash == best_crash {
            room > best_room
        } else {
            crash > best_crash
        };
        if is_better {
            best = mv;
            best_crash = crash;
            best_room = room;
        }
    }
    best
}

fn find_shot(t: &PilotSighting, delay: f64) -> (f64, f64) {
    let x = t.ahead + t.speed_ahead * delay;
    let y = t.right + t.speed_right * delay;
    let a = t.speed_ahead * t.speed_ahead + t.speed_right * t.speed_right - BULLET_SPEED * BULLET_SPEED;
    let b = 2.0 * (x * t.speed_ahead + y * t.speed_right);
    let c = x * x + y * y;
    let root = b * b - 4.0 * a * c;
    let mut seconds = f64::INFINITY;
    if root >= 0.0 && a.abs() > 1e-9 {
        let sr = root.sqrt();
        for sign in [-1.0_f64, 1.0_f64] {
            let time = (-b + sign * sr) / (2.0 * a);
            if time > 0.0 && time < seconds {
                seconds = time;
            }
        }
    }
    let lead = seconds.min(BULLET_SECONDS);
    let angle = (y + t.speed_right * lead).atan2(x + t.speed_ahead * lead);
    (angle, seconds)
}

fn look_one(
    ship: &Ship,
    axes: &ShipAxes,
    id: u32,
    is_ship: bool,
    ox: f64,
    oy: f64,
    oz: f64,
    oavx: f64,
    oavy: f64,
    oavz: f64,
    radius: f64,
    stretch: f64,
) -> PilotSighting {
    let ahead = ox * axes.forward_x + oy * axes.forward_y + oz * axes.forward_z;
    let right = ox * axes.right_x + oy * axes.right_y + oz * axes.right_z;
    let up = ox * ship.x + oy * ship.y + oz * ship.z;
    let side = (ahead * ahead + right * right).sqrt();
    let distance = side.atan2(up) / stretch;
    let along = if side > 1e-9 {
        distance / side
    } else {
        1.0 / stretch
    };

    let wx = oavx - ship.angular_velocity.x;
    let wy = oavy - ship.angular_velocity.y;
    let wz = oavz - ship.angular_velocity.z;
    let vx = wy * oz - wz * oy;
    let vy = wz * ox - wx * oz;
    let vz = wx * oy - wy * ox;

    PilotSighting {
        id,
        is_ship,
        ahead: ahead * along,
        right: right * along,
        speed_ahead: (vx * axes.forward_x + vy * axes.forward_y + vz * axes.forward_z) / stretch,
        speed_right: (vx * axes.right_x + vy * axes.right_y + vz * axes.right_z) / stretch,
        distance,
        radius,
    }
}

fn make_plan(ship: &Ship, angle: f64, thrust: bool, shoot: bool) -> Plan {
    let axes = get_ship_axes(ship.orientation, ship.yaw);
    let (sin, cos) = angle.sin_cos();
    Plan {
        heading_x: axes.forward_x * cos + axes.right_x * sin,
        heading_y: axes.forward_y * cos + axes.right_y * sin,
        heading_z: axes.forward_z * cos + axes.right_z * sin,
        thrust,
        shoot,
    }
}

/// Exact port of `createRulePilot.ts`.
pub struct RulePilot {
    habits: PilotHabits,
    ship_id: Option<u32>,
    plan: Option<Plan>,
    next_plan: Option<Plan>,
    looks_at: f64,
    prey_id: Option<u32>,
    prey_until: f64,
    around: Vec<PilotSighting>,
    places: Vec<f64>,
}

impl RulePilot {
    pub fn new(rng: &mut Rng) -> Self {
        let habits = roll_habits(rng);
        Self {
            habits,
            ship_id: None,
            plan: None,
            next_plan: None,
            looks_at: 0.0,
            prey_id: None,
            prey_until: 0.0,
            around: Vec::with_capacity(64),
            places: Vec::with_capacity(64 * MOMENT_COUNT * 3),
        }
    }

    fn decide(
        &mut self,
        state: &GameState,
        ship: &Ship,
        rng: &mut Rng,
        bands: Option<&RockBandIndex>,
    ) -> Plan {
        let delay = self.habits.reaction / 1000.0;
        let stretch = state.world.stretch;
        let rock_sight = state.thresh.pilot_rock_sight;
        let axes = get_ship_axes(ship.orientation, ship.yaw);

        self.around.clear();
        if let Some(b) = bands {
            let rx = state.rock_x.as_slice();
            let ry = state.rock_y.as_slice();
            let rz = state.rock_z.as_slice();
            let max_dy = RockBandIndex::max_dy_for_dot(rock_sight) + b.drift;
            let (b_lo, b_hi) = RockBandIndex::band_range(ship.y, max_dy);
            let start = b.starts[b_lo] as usize;
            let end = b.starts[b_hi + 1] as usize;
            let orig = &b.orig_idx;
            for k in start..end {
                let oi = orig[k] as usize;
                let x = rx[oi];
                let y = ry[oi];
                let z = rz[oi];
                if x * ship.x + y * ship.y + z * ship.z < rock_sight {
                    continue;
                }
                let rock = &state.rocks[oi];
                self.around.push(look_one(
                    ship,
                    &axes,
                    rock.id,
                    false,
                    x,
                    y,
                    z,
                    rock.angular_velocity.x,
                    rock.angular_velocity.y,
                    rock.angular_velocity.z,
                    rock_angle_for_size(rock.size),
                    stretch,
                ));
            }
        } else {
            let rx = state.rock_x.as_slice();
            let ry = state.rock_y.as_slice();
            let rz = state.rock_z.as_slice();
            for (i, rock) in state.rocks.iter().enumerate() {
                let x = rx[i];
                let y = ry[i];
                let z = rz[i];
                if x * ship.x + y * ship.y + z * ship.z < rock_sight {
                    continue;
                }
                self.around.push(look_one(
                    ship,
                    &axes,
                    rock.id,
                    false,
                    x,
                    y,
                    z,
                    rock.angular_velocity.x,
                    rock.angular_velocity.y,
                    rock.angular_velocity.z,
                    rock_angle_for_size(rock.size),
                    stretch,
                ));
            }
        }
        for other in &state.ships {
            if other.id == ship.id || !state.can_be_hit(other) {
                continue;
            }
            self.around.push(look_one(
                ship,
                &axes,
                other.id,
                true,
                other.x,
                other.y,
                other.z,
                other.angular_velocity.x,
                other.angular_velocity.y,
                other.angular_velocity.z,
                SHIP_ANGLE,
                stretch,
            ));
        }

        // Nearest rock + pick prey
        let mut nearest_rock_idx: Option<usize> = None;
        let mut nearest_rock_dist = f64::INFINITY;
        let mut next_to_hit_idx: Option<usize> = None;
        let mut soonest_crash = f64::INFINITY;
        let fly_on = Move {
            angle: 0.0,
            thrust: false,
        };

        for (i, t) in self.around.iter().enumerate() {
            if !t.is_ship {
                if t.distance < nearest_rock_dist {
                    nearest_rock_dist = t.distance;
                    nearest_rock_idx = Some(i);
                }
                // Skip 16-moment crash check if rock is moving away and not already touching.
                let reach = reach_of(t.radius);
                if t.distance >= reach
                    && t.ahead * t.speed_ahead + t.right * t.speed_right >= 0.0
                {
                    continue;
                }
                let crash = find_crash(&self.around[i..=i], fly_on, 0.0, soonest_crash, None);
                if crash < soonest_crash {
                    soonest_crash = crash;
                    next_to_hit_idx = Some(i);
                }
            }
        }

        // Pick prey among ships
        let current_prey = self
            .prey_id
            .and_then(|pid| self.around.iter().position(|t| t.is_ship && t.id == pid));
        let prey_idx = if current_prey.is_some() && state.now < self.prey_until {
            current_prey
        } else {
            let mut best_i: Option<usize> = None;
            let mut lowest = f64::INFINITY;
            for (i, t) in self.around.iter().enumerate() {
                if !t.is_ship {
                    continue;
                }
                let cost = t.distance * between(rng, 0.5, 1.5);
                if cost < lowest {
                    lowest = cost;
                    best_i = Some(i);
                }
            }
            self.prey_id = best_i.map(|i| self.around[i].id);
            self.prey_until = state.now + between(rng, CHASE_MIN_MS, CHASE_MAX_MS);
            best_i
        };

        let is_prey_near = prey_idx
            .map(|i| self.around[i].distance < SHOOTING_RANGE)
            .unwrap_or(false);
        let is_rock_near = nearest_rock_idx
            .map(|i| self.around[i].distance < ROCK_DISTANCE)
            .unwrap_or(false);

        let target_idx = next_to_hit_idx.or_else(|| {
            if is_rock_near && !is_prey_near {
                nearest_rock_idx
            } else {
                prey_idx.or(nearest_rock_idx)
            }
        });

        let target_idx = match target_idx {
            Some(i) => i,
            None => return make_plan(ship, 0.0, true, false),
        };

        let target = self.around[target_idx];
        let (shot_angle, shot_seconds) = find_shot(&target, delay);
        let can_hit = shot_seconds < BULLET_SECONDS && target.distance < SHOOTING_RANGE;
        let will_shoot = can_hit && rng.gen() < self.habits.trigger;
        let sloppiness = if target.is_ship { 1.0 } else { ROCK_AIM };
        let error = (rng.gen() - rng.gen()) * self.habits.aim_error * sloppiness;
        let closing = -(target.ahead * target.speed_ahead + target.right * target.speed_right)
            / target.distance.max(1e-9);
        let wanted = if target.is_ship {
            self.habits.cruise
        } else {
            self.habits.cruise / 3.0
        };
        let mv = Move {
            angle: shot_angle + error,
            thrust: target.distance > self.habits.keep_away && closing < wanted,
        };

        let shot_after = delay + shot_angle.abs() / TURN_SPEED + shot_seconds;
        let is_small = target.radius <= ROCK_SMALL_RADIUS / RADIUS;
        let is_safe = will_shoot
            && shot_after < self.habits.nerve
            && (is_small || target.distance > PIECES_DISTANCE);
        let except = if is_safe { Some(target_idx) } else { None };

        if find_crash(&self.around, mv, delay, self.habits.nerve, except) < self.habits.nerve {
            let way_out = find_way_out(&self.around, delay, &mut self.places);
            return make_plan(ship, way_out.angle, way_out.thrust, false);
        }
        make_plan(ship, mv.angle, mv.thrust, will_shoot)
    }

    #[inline]
    pub fn looks_at(&self) -> f64 {
        self.looks_at
    }

    pub fn fly_with_bands(
        &mut self,
        state: &GameState,
        player_id: u32,
        rng: &mut Rng,
        bands: Option<&RockBandIndex>,
    ) -> PlayerInputState {
        let ship_id = state.find_player(player_id).and_then(|p| p.ship_id);
        let ship = match ship_id.and_then(|id| state.find_ship(id)) {
            Some(s) => *s,
            None => return PlayerInputState::default(),
        };
        if ship_id != self.ship_id {
            self.ship_id = ship_id;
            self.plan = None;
            self.next_plan = None;
            self.looks_at = state.now;
        }
        if state.now >= self.looks_at {
            self.looks_at = state.now + self.habits.reaction * between(rng, 0.8, 1.2);
            self.plan = self.next_plan;
            self.next_plan = Some(self.decide(state, &ship, rng, bands));
        }
        match self.plan {
            None => PlayerInputState::default(),
            Some(plan) => {
                let axes = get_ship_axes(ship.orientation, ship.yaw);
                let ahead = plan.heading_x * axes.forward_x
                    + plan.heading_y * axes.forward_y
                    + plan.heading_z * axes.forward_z;
                let right = plan.heading_x * axes.right_x
                    + plan.heading_y * axes.right_y
                    + plan.heading_z * axes.right_z;
                let turn = right.atan2(ahead);
                PlayerInputState {
                    left: turn < -self.habits.steadiness,
                    right: turn > self.habits.steadiness,
                    thrust: plan.thrust && turn.abs() < FRAC_PI_3,
                    fire: plan.shoot && turn.abs() < self.habits.steadiness * 2.0,
                }
            }
        }
    }

    pub fn fly(&mut self, state: &GameState, player_id: u32, rng: &mut Rng) -> PlayerInputState {
        self.fly_with_bands(state, player_id, rng, None)
    }
}

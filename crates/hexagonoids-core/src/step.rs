use crate::constants::*;
use crate::math::*;
use crate::rng::Rng;
use crate::state::*;
use crate::vm::PlayerInputState;

const TUNED_STEP_MS: f64 = 1000.0 / 60.0;
const ROCK_MIX: [u8; 7] = [2, 1, 1, 0, 0, 0, 0];
const FIND_ROOM_TRIES: usize = 12;

#[derive(Clone, Copy, Debug)]
pub enum StepEvent {
    ScoreChanged { player_id: u32, points: u32 },
    PlayerDied { player_id: u32 },
    PlayerRegenerated { player_id: u32 },
    ShipRockCollision { ship_id: u32 },
}

#[inline]
fn ease_quad_out(t: f64) -> f64 {
    t * (2.0 - t)
}

#[inline]
fn ease_circle_out(t: f64) -> f64 {
    (1.0 - (t - 1.0) * (t - 1.0)).sqrt()
}

#[inline]
fn turn_easing_at(held_ms: f64, dt_ms: f64) -> f64 {
    held_ms + (dt_ms - TUNED_STEP_MS) * 0.5
}

#[inline]
fn turn_ship(ship: &mut Ship, direction: f64, dt_ms: f64, duration: f64) {
    let t = (duration / MAX_DURATION).clamp(0.0, 1.0);
    let et = ease_circle_out(t);
    let magnitude = ((et * TURN_RATE) / 1000.0) * dt_ms;
    let diff = direction * magnitude;
    if diff != 0.0 {
        ship.yaw += diff;
    }
}

#[inline]
fn accelerate_ship(ship: &mut Ship, thrusting: bool, dt_ms: f64, duration: f64, stretch: f64) {
    if thrusting {
        let t = (duration / MAX_DURATION).clamp(0.0, 1.0);
        let et = ease_quad_out(t);
        let half_rate = ACCELERATION_RATE / 1000.0 / 2.0;
        let accel_mag = (et * half_rate + half_rate) * dt_ms * stretch;
        if accel_mag > 0.0 {
            let axes = get_ship_axes(ship.orientation, ship.yaw);
            let axis = Vec3::new(axes.right_x, axes.right_y, axes.right_z);
            let axis_len = axis.length();
            if axis_len >= 0.00001 {
                let s = accel_mag / axis_len;
                ship.angular_velocity.x += axis.x * s;
                ship.angular_velocity.y += axis.y * s;
                ship.angular_velocity.z += axis.z * s;
            }
        }
    }

    if !thrusting {
        let speed = ship.angular_velocity.length();
        if speed > 0.0 {
            let drag = (-FRICTION_COEFFICIENT * (dt_ms / 1000.0)).exp();
            ship.angular_velocity = ship.angular_velocity.scale(drag);
        }
    }

    let max_speed = MAX_SPEED * stretch;
    let speed = ship.angular_velocity.length();
    if speed > max_speed && speed > 0.00001 {
        ship.angular_velocity = ship.angular_velocity.scale(max_speed / speed);
    }
}

pub fn spawn_ship(state: &mut GameState, player_id: u32, point: Vec3) -> u32 {
    let id = state.alloc_id();
    let orientation = unit_point_to_quat(point.x, point.y, point.z);
    state.ships.push(Ship {
        id,
        player_id,
        orientation,
        x: point.x,
        y: point.y,
        z: point.z,
        angular_velocity: Vec3::ZERO,
        yaw: 0.0,
        alive: true,
        fired_at: None,
    });
    id
}

pub fn spawn_rock(
    state: &mut GameState,
    point: Vec3,
    size: u8,
    rng: &mut Rng,
    local_heading: Option<f64>,
) {
    let id = state.alloc_id();
    let orientation = unit_point_to_quat(point.x, point.y, point.z);
    let speed = rock_speed_for_size(size) * state.world.stretch;
    let heading = local_heading.unwrap_or_else(|| rng.gen() * TWO_PI);
    let angular_velocity = heading_to_angular_velocity(orientation, heading, speed);
    state.rocks.push(Rock {
        id,
        orientation,
        x: point.x,
        y: point.y,
        z: point.z,
        angular_velocity,
        cached_dt_s: 0.0,
        cached_dq: Quat::IDENTITY,
        size,
        value: rock_value_for_size(size),
    });
}

fn split_rock(state: &mut GameState, rock: Rock, rng: &mut Rng) {
    if rock.size == ROCK_SMALL_SIZE {
        return;
    }
    let stretch = state.world.stretch;
    let new_size = rock.size - 1;
    let parent_world_up = Vec3::UP.apply_quat(rock.orientation);
    let parent_speed = rock.angular_velocity.length();
    let travel = if parent_speed > 0.001 {
        rock.angular_velocity.cross(parent_world_up).normalize()
    } else {
        Vec3::FORWARD.apply_quat(rock.orientation)
    };
    let child_base_speed = rock_speed_for_size(new_size) * stretch;

    for side in [-1.0_f64, 1.0_f64] {
        let roll = side * SPLIT_ROLL_DISTANCE * (1.0 + rng.gen() * 0.5) * stretch;
        let push = Quat::from_axis_angle(travel, -roll);
        let child_q = push.mul(rock.orientation).normalize();

        let heading_offset = side * SPLIT_HEADING_OFFSET * (0.45 + rng.gen() * 0.55);
        let offset_rot = Quat::from_axis_angle(parent_world_up, heading_offset);
        let child_vel = rock
            .angular_velocity
            .apply_quat(offset_rot)
            .apply_quat(push);

        let norm_vel = if child_vel.length_sq() > 0.000001 {
            child_vel.normalize()
        } else {
            Vec3::FORWARD.apply_quat(child_q).normalize()
        };

        let inherited =
            parent_speed * SPLIT_PARENT_INHERITANCE + child_base_speed * SPLIT_BASE_SPEED_WEIGHT;
        let jitter = (rng.gen() * 2.0 - 1.0) * child_base_speed * SPLIT_SPEED_JITTER;
        let min_speed = child_base_speed * SPLIT_SPEED_MIN_FACTOR;
        let max_speed = child_base_speed * SPLIT_SPEED_MAX_FACTOR;
        let clamped_speed = (inherited + jitter).clamp(min_speed, max_speed);

        let id = state.alloc_id();
        let p = quat_to_unit_point(child_q);
        state.rocks.push(Rock {
            id,
            orientation: child_q,
            x: p.x,
            y: p.y,
            z: p.z,
            angular_velocity: norm_vel.scale(clamped_speed),
            cached_dt_s: 0.0,
            cached_dq: Quat::IDENTITY,
            size: new_size,
            value: rock_value_for_size(new_size),
        });
    }
}

fn spawn_bullet(state: &mut GameState, ship_idx: usize, is_from_afar: bool) {
    let ship = state.ships[ship_idx];
    let id = state.alloc_id();
    let stretch = state.world.stretch;

    let mut bullet_q = ship.orientation;
    if ship.yaw != 0.0 {
        bullet_q = bullet_q.mul(Quat::from_yaw_pitch_roll(ship.yaw, 0.0, 0.0));
    }
    bullet_q = bullet_q
        .mul(Quat::from_yaw_pitch_roll(0.0, GUN_DISTANCE * stretch, 0.0))
        .normalize();

    let firing_vel = heading_to_angular_velocity(bullet_q, 0.0, BULLET_SPEED * stretch);
    let bullet_vel = ship.angular_velocity.add(firing_vel);
    let p = quat_to_unit_point(bullet_q);

    state.bullets.push(Bullet {
        id,
        player_id: ship.player_id,
        orientation: bullet_q,
        x: p.x,
        y: p.y,
        z: p.z,
        angular_velocity: bullet_vel,
        cached_dt_s: 0.0,
        cached_dq: Quat::IDENTITY,
        fired_at: Some(state.now),
        is_from_afar,
    });
}

fn is_afar(state: &GameState, player_is_opponent: bool, ship: &Ship) -> bool {
    if !player_is_opponent {
        return false;
    }
    let range = state.thresh.gun_range;
    for p in &state.players {
        if !p.is_opponent {
            if let Some(sid) = p.ship_id {
                if let Some(ps) = state.find_ship(sid) {
                    if ship.x * ps.x + ship.y * ps.y + ship.z * ps.z >= range {
                        return false;
                    }
                }
            }
        }
    }
    true
}

pub fn kill_player(state: &mut GameState, player_id: u32) {
    let p_idx = match state.players.iter().position(|p| p.id == player_id) {
        Some(i) => i,
        None => return,
    };
    let ship_id = state.players[p_idx].ship_id;
    state.players[p_idx].alive = false;
    state.players[p_idx].died_at = Some(state.now);
    state.players[p_idx].left_pressed_at = None;
    state.players[p_idx].right_pressed_at = None;
    state.players[p_idx].thrust_pressed_at = None;
    state.players[p_idx].ship_id = None;

    if let Some(sid) = ship_id {
        if let Some(pos) = state.ships.iter().position(|s| s.id == sid) {
            state.ships.remove(pos);
        }
    }

    if state.ended_at.is_some() {
        return;
    }
    if state.players[p_idx].is_opponent {
        if state.players[p_idx].lives > 0 {
            state.players[p_idx].lives -= 1;
        } else {
            state.players[p_idx].score = 0;
            state.players[p_idx].lives = PLAYER_STARTING_LIVES as i64;
        }
    } else if state.players[p_idx].lives <= 0 {
        state.ended_at = Some(state.now);
    }
}

fn find_room(
    state: &GameState,
    rng: &mut Rng,
    clear_of_rocks: bool,
    near: Option<(Vec3, f64)>,
) -> Vec3 {
    let rock_room = state.thresh.rock_room;
    let mut best = Vec3::UP;
    let mut has_best = false;
    let mut lowest = f64::INFINITY;

    for _ in 0..FIND_ROOM_TRIES {
        let pt = match near {
            None => random_unit_point(rng),
            Some((centre, dist)) => random_point_near(centre, dist, rng),
        };
        let mut badness = -1.0_f64;
        for s in &state.ships {
            if let Some(p) = state.find_player(s.player_id) {
                if state.is_unseen(p) {
                    continue;
                }
            }
            let d = s.x * pt.x + s.y * pt.y + s.z * pt.z;
            if d > badness {
                badness = d;
            }
        }
        if clear_of_rocks {
            for r in &state.rocks {
                if r.x * pt.x + r.y * pt.y + r.z * pt.z >= rock_room {
                    badness += 2.0;
                    break;
                }
            }
        }
        if !has_best || badness < lowest {
            lowest = badness;
            best = pt;
            has_best = true;
        }
    }
    best
}

fn bring_in_opponent(state: &mut GameState, player_idx: usize, rng: &mut Rng) {
    let near = if state.mode == GameMode::Arena {
        let mut people_ships: [Vec3; 4] = [Vec3::ZERO; 4];
        let mut n = 0usize;
        for p in &state.players {
            if !p.is_opponent {
                if let Some(sid) = p.ship_id {
                    if let Some(s) = state.find_ship(sid) {
                        if n < people_ships.len() {
                            people_ships[n] = Vec3::new(s.x, s.y, s.z);
                            n += 1;
                        }
                    }
                }
            }
        }
        let pick_idx = (rng.gen() * (n as f64)).floor() as usize;
        if n > 0 && pick_idx < n {
            Some((people_ships[pick_idx], state.world.angle_on(ARENA_COMPANY_RANGE)))
        } else {
            None
        }
    } else {
        None
    };

    let pt = find_room(state, rng, true, near);
    let pid = state.players[player_idx].id;
    let sid = spawn_ship(state, pid, pt);
    let yaw = rng.gen() * TWO_PI;
    if let Some(s) = state.find_ship_mut(sid) {
        s.yaw = yaw;
    }
    state.players[player_idx].ship_id = Some(sid);
    state.players[player_idx].alive = true;
    state.players[player_idx].regenerated_at = Some(state.now);
}

pub fn fill_globe(state: &mut GameState, rng: &mut Rng) {
    let target = state.globe_rocks * state.world.surface;
    let start_room = state.thresh.start_room;
    let mut sum = 0.0;
    let mut i = 0usize;
    while sum < target {
        let size = ROCK_MIX[i % ROCK_MIX.len()];
        let pt = loop {
            let candidate = random_unit_point(rng);
            let free = state
                .ships
                .iter()
                .all(|s| s.x * candidate.x + s.y * candidate.y + s.z * candidate.z < start_room);
            if free {
                break candidate;
            }
        };
        spawn_rock(state, pt, size, rng, None);
        sum += rock_worth_for_size(size);
        i += 1;
    }
}

fn rock_amount(state: &GameState) -> f64 {
    let on_earth = if state.rock_growth == 0.0
        || state.round_started_at.is_none()
        || state.next_round_at.is_some()
    {
        state.globe_rocks
    } else {
        let end_or_now = state.ended_at.unwrap_or(state.now);
        let minutes = (end_or_now - state.round_started_at.unwrap()) / 60_000.0;
        let grown = state.globe_rocks + state.rock_growth * minutes;
        grown.min(ALONE_MOST_ROCKS).max(state.globe_rocks)
    };
    on_earth * state.world.surface
}

fn supply_globe(state: &mut GameState, rng: &mut Rng) {
    let mut all = 0.0;
    let mut small = 0.0;
    for r in &state.rocks {
        let w = rock_worth_for_size(r.size);
        all += w;
        if r.size == ROCK_SMALL_SIZE {
            small += w;
        }
    }

    let amount = rock_amount(state);
    let surplus_small = small - amount * GLOBE_SMALL_SHARE;
    if surplus_small > 0.0 {
        let mut taken = 0.0;
        let mut i = 0;
        while i < state.rocks.len() && taken < surplus_small {
            if state.rocks[i].size == ROCK_SMALL_SIZE {
                taken += rock_worth_for_size(ROCK_SMALL_SIZE);
                state.rocks.remove(i);
            } else {
                i += 1;
            }
        }
        all -= taken;
    }

    let large = 1.0;
    if all > amount + large {
        let surplus = all - amount;
        let mut taken = 0.0;
        while !state.rocks.is_empty() && taken < surplus {
            if let Some(r) = state.rocks.pop() {
                taken += rock_worth_for_size(r.size);
            }
        }
        return;
    }

    while all <= amount - large {
        let pt = find_room(state, rng, false, None);
        spawn_rock(state, pt, ROCK_LARGE_SIZE, rng, None);
        all += 1.0;
    }
}

/// Matches `startArena(game, 'player-1', opponents, rng, rocks)`.
/// Person gets `player_id = 0`, opponents get `player_id = 1..=opponents`.
pub fn start_arena(state: &mut GameState, opponents: usize, rng: &mut Rng, rocks: f64) {
    state.ships.clear();
    state.rocks.clear();
    state.bullets.clear();
    state.players.clear();
    state.ended_at = None;
    state.next_round_at = None;
    state.started_at = Some(state.now);
    state.round_started_at = Some(state.now);
    state.mode = GameMode::Arena;
    state.globe_rocks = rocks;
    state.rock_growth = if opponents == 0 {
        rocks * ALONE_ROCK_GROWTH
    } else {
        0.0
    };

    // Start person (player_id = 0)
    let mut person = Player::new(0, false);
    person.started_at = Some(state.now);
    let pt = random_unit_point(rng);
    let sid = spawn_ship(state, 0, pt);
    person.ship_id = Some(sid);
    state.players.push(person);

    if state.rock_supply {
        fill_globe(state, rng);
    }

    // Add opponents (player_id = 1..=opponents)
    for i in 0..opponents {
        let pid = (i + 1) as u32;
        let wait = ((i + 1) as f64 / opponents as f64) * ARENA_ENTRY_PERIOD;
        let mut opp = Player::new(pid, true);
        opp.alive = false;
        opp.started_at = Some(state.now);
        opp.died_at = Some(state.now + wait - ARENA_RETURN_PERIOD);
        state.players.push(opp);
    }
}

#[inline]
fn move_entities(state: &mut GameState, dt_ms: f64) {
    let dt_s = dt_ms / 1000.0;
    for ship in &mut state.ships {
        if ship.angular_velocity.length_sq() >= 1e-10 {
            integrate_angular_velocity_in_place(&mut ship.orientation, ship.angular_velocity, dt_s);
            let p = quat_to_unit_point(ship.orientation);
            ship.x = p.x;
            ship.y = p.y;
            ship.z = p.z;
        }
    }
    for rock in &mut state.rocks {
        if rock.angular_velocity.length_sq() >= 1e-10 {
            if rock.cached_dt_s != dt_s {
                rock.cached_dq = compute_delta_quat(rock.angular_velocity, dt_s);
                rock.cached_dt_s = dt_s;
            }
            apply_delta_quat_in_place(&mut rock.orientation, rock.cached_dq);
            let p = quat_to_unit_point(rock.orientation);
            rock.x = p.x;
            rock.y = p.y;
            rock.z = p.z;
        }
    }
    for bullet in &mut state.bullets {
        if bullet.angular_velocity.length_sq() >= 1e-10 {
            if bullet.cached_dt_s != dt_s {
                bullet.cached_dq = compute_delta_quat(bullet.angular_velocity, dt_s);
                bullet.cached_dt_s = dt_s;
            }
            apply_delta_quat_in_place(&mut bullet.orientation, bullet.cached_dq);
            let p = quat_to_unit_point(bullet.orientation);
            bullet.x = p.x;
            bullet.y = p.y;
            bullet.z = p.z;
        }
    }
}

#[derive(Clone, Copy)]
enum ColPair {
    BulletRock(u32, u32),
    ShipRock(u32, u32),
    BulletShip(u32, u32),
    ShipShip(u32, u32),
}

fn find_rock_from(rocks: &[Rock], x: f64, y: f64, z: f64, touches: [f64; 3], start: usize) -> Option<usize> {
    let near = touches[2];
    for (i, r) in rocks.iter().enumerate().skip(start) {
        let closeness = r.x * x + r.y * y + r.z * z;
        if closeness < near {
            continue;
        }
        if closeness >= touches[r.size as usize] {
            return Some(i);
        }
    }
    None
}

fn detect_and_handle_collisions(
    state: &mut GameState,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
    only_bullet_rock: bool,
) {
    let t = state.thresh;
    let mut pairs: Vec<ColPair> = Vec::with_capacity(16);

    // 1. bullet-rock
    for b in &state.bullets {
        if let Some(ri) = find_rock_from(&state.rocks, b.x, b.y, b.z, t.bullet_rock, 0) {
            pairs.push(ColPair::BulletRock(b.id, state.rocks[ri].id));
        }
    }

    if !only_bullet_rock {
        // 2. ship-rock
        for s in &state.ships {
            if !state.can_be_hit(s) {
                continue;
            }
            let mut start = 0;
            while let Some(ri) = find_rock_from(&state.rocks, s.x, s.y, s.z, t.ship_rock, start) {
                pairs.push(ColPair::ShipRock(s.id, state.rocks[ri].id));
                start = ri + 1;
            }
        }
        // 3. bullet-ship
        for b in &state.bullets {
            for s in &state.ships {
                if b.x * s.x + b.y * s.y + b.z * s.z < t.bullet_ship {
                    continue;
                }
                if b.player_id == s.player_id || !state.can_be_hit(s) {
                    continue;
                }
                let target_is_opp = state
                    .find_player(s.player_id)
                    .map(|p| p.is_opponent)
                    .unwrap_or(false);
                if b.is_from_afar && !target_is_opp {
                    continue;
                }
                pairs.push(ColPair::BulletShip(b.id, s.id));
            }
        }
        // 4. ship-ship
        for i in 0..state.ships.len() {
            let s = state.ships[i];
            for j in (i + 1)..state.ships.len() {
                let o = state.ships[j];
                if s.x * o.x + s.y * o.y + s.z * o.z >= t.ship_ship {
                    if !state.can_be_hit(&s) || !state.can_be_hit(&o) {
                        continue;
                    }
                    pairs.push(ColPair::ShipShip(s.id, o.id));
                }
            }
        }
    }

    if pairs.is_empty() {
        return;
    }

    let mut proc_bullets: Vec<u32> = Vec::with_capacity(8);
    let mut proc_rocks: Vec<u32> = Vec::with_capacity(8);
    let mut proc_ships: Vec<u32> = Vec::with_capacity(8);

    for pair in pairs {
        match pair {
            ColPair::BulletRock(bid, rid) => {
                if proc_bullets.contains(&bid) || proc_rocks.contains(&rid) {
                    continue;
                }
                proc_bullets.push(bid);
                proc_rocks.push(rid);
                let b_pos = match state.bullets.iter().position(|b| b.id == bid) {
                    Some(p) => p,
                    None => continue,
                };
                let r_pos = match state.rocks.iter().position(|r| r.id == rid) {
                    Some(p) => p,
                    None => continue,
                };
                let bullet = state.bullets.remove(b_pos);
                let rock = state.rocks.remove(r_pos);
                if state.ended_at.is_none() {
                    if let Some(p) = state.find_player_mut(bullet.player_id) {
                        p.score += rock.value;
                        p.round_points += rock.value;
                        events.push(StepEvent::ScoreChanged {
                            player_id: bullet.player_id,
                            points: rock.value,
                        });
                    }
                }
                split_rock(state, rock, rng);
            }
            ColPair::ShipRock(sid, rid) => {
                if proc_ships.contains(&sid) || proc_rocks.contains(&rid) {
                    continue;
                }
                proc_ships.push(sid);
                let pid = match state.find_ship(sid) {
                    Some(s) => s.player_id,
                    None => continue,
                };
                events.push(StepEvent::ShipRockCollision { ship_id: sid });
                kill_player(state, pid);
                events.push(StepEvent::PlayerDied { player_id: pid });
            }
            ColPair::BulletShip(bid, sid) => {
                if proc_bullets.contains(&bid) || proc_ships.contains(&sid) {
                    continue;
                }
                let b_pos = match state.bullets.iter().position(|b| b.id == bid) {
                    Some(p) => p,
                    None => continue,
                };
                let target_pid = match state.find_ship(sid) {
                    Some(s) => s.player_id,
                    None => continue,
                };
                proc_bullets.push(bid);
                proc_ships.push(sid);
                let bullet = state.bullets.remove(b_pos);
                if state.ended_at.is_none() {
                    if let Some(p) = state.find_player_mut(bullet.player_id) {
                        p.score += ARENA_KILL_VALUE;
                        p.round_points += ARENA_KILL_VALUE;
                        events.push(StepEvent::ScoreChanged {
                            player_id: bullet.player_id,
                            points: ARENA_KILL_VALUE,
                        });
                    }
                }
                kill_player(state, target_pid);
                events.push(StepEvent::PlayerDied {
                    player_id: target_pid,
                });
            }
            ColPair::ShipShip(sid1, sid2) => {
                if proc_ships.contains(&sid1) || proc_ships.contains(&sid2) {
                    continue;
                }
                let pid1 = match state.find_ship(sid1) {
                    Some(s) => s.player_id,
                    None => continue,
                };
                let pid2 = match state.find_ship(sid2) {
                    Some(s) => s.player_id,
                    None => continue,
                };
                proc_ships.push(sid1);
                proc_ships.push(sid2);
                kill_player(state, pid1);
                events.push(StepEvent::PlayerDied { player_id: pid1 });
                kill_player(state, pid2);
                events.push(StepEvent::PlayerDied { player_id: pid2 });
            }
        }
    }
}

/// Advance the game by one tick for any set of `(player_id, input)` pairs.
pub fn step(
    state: &mut GameState,
    inputs: &[(u32, PlayerInputState)],
    dt_ms: f64,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
) {
    events.clear();

    // 1. Advance game time + beginRound
    state.now += dt_ms;
    if let Some(next_at) = state.next_round_at {
        if state.now >= next_at {
            state.round_started_at = Some(next_at);
            state.ended_at = None;
            state.next_round_at = None;
        }
    }

    // 2. Apply inputs
    let now = state.now;
    let stretch = state.world.stretch;
    for &(pid, input) in inputs {
        let p_idx = match state.players.iter().position(|p| p.id == pid) {
            Some(i) => i,
            None => continue,
        };
        if !state.players[p_idx].alive {
            continue;
        }
        if state.next_round_at.is_some() && !state.players[p_idx].is_opponent {
            continue;
        }
        let ship_id = match state.players[p_idx].ship_id {
            Some(id) => id,
            None => continue,
        };
        let s_idx = match state.ships.iter().position(|s| s.id == ship_id) {
            Some(i) => i,
            None => continue,
        };

        let p = &mut state.players[p_idx];
        if input.left && p.left_pressed_at.is_none() {
            p.left_pressed_at = Some(now);
        } else if !input.left {
            p.left_pressed_at = None;
        }
        if input.right && p.right_pressed_at.is_none() {
            p.right_pressed_at = Some(now);
        } else if !input.right {
            p.right_pressed_at = None;
        }
        if input.thrust && p.thrust_pressed_at.is_none() {
            p.thrust_pressed_at = Some(now);
        } else if !input.thrust {
            p.thrust_pressed_at = None;
        }

        let left_dur = p.left_pressed_at.map(|t| now - t).unwrap_or(0.0);
        let right_dur = p.right_pressed_at.map(|t| now - t).unwrap_or(0.0);
        let thrust_dur = if input.thrust {
            p.thrust_pressed_at.map(|t| now - t).unwrap_or(0.0)
        } else {
            0.0
        };
        let is_opp = p.is_opponent;

        if input.left {
            turn_ship(&mut state.ships[s_idx], -1.0, dt_ms, turn_easing_at(left_dur, dt_ms));
        }
        if input.right {
            turn_ship(&mut state.ships[s_idx], 1.0, dt_ms, turn_easing_at(right_dur, dt_ms));
        }
        accelerate_ship(&mut state.ships[s_idx], input.thrust, dt_ms, thrust_dur, stretch);

        if input.fire {
            let fired_at = state.ships[s_idx].fired_at;
            if state.elapsed(fired_at) >= FIRE_COOLDOWN {
                let ship_copy = state.ships[s_idx];
                let afar = is_afar(state, is_opp, &ship_copy);
                spawn_bullet(state, s_idx, afar);
                state.ships[s_idx].fired_at = Some(state.now);
            }
        }
    }

    // 3. Move entities
    move_entities(state, dt_ms);

    // 4. Expire bullets
    let now = state.now;
    state.bullets.retain(|b| match b.fired_at {
        None => false,
        Some(t) => now - t <= BULLET_LIFETIME,
    });

    // 5-6. Detect and handle collisions
    detect_and_handle_collisions(state, rng, events, false);

    // 7. Regenerate dead players
    for p_idx in 0..state.players.len() {
        let p = state.players[p_idx];
        if p.alive {
            continue;
        }
        let can_regen = if p.is_opponent {
            state.elapsed(p.died_at) >= ARENA_RETURN_PERIOD
        } else {
            p.lives > 0 && state.elapsed(p.died_at) >= SHIP_REGENERATION_WAIT_PERIOD
        };
        if !can_regen {
            continue;
        }
        if p.is_opponent {
            bring_in_opponent(state, p_idx, rng);
        } else {
            state.players[p_idx].alive = true;
            state.players[p_idx].regenerated_at = Some(state.now);
            state.players[p_idx].lives -= 1;
            let pt = random_unit_point(rng);
            let sid = spawn_ship(state, p.id, pt);
            state.players[p_idx].ship_id = Some(sid);
        }
        if state.players[p_idx].alive {
            events.push(StepEvent::PlayerRegenerated { player_id: p.id });
        }
    }

    // 8. Supply globe rocks
    if state.rock_supply {
        supply_globe(state, rng);
    }
}

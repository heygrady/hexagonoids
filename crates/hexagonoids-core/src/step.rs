use crate::constants::*;
use crate::math::*;
use crate::rng::Rng;
use crate::state::*;
use crate::vm::PlayerInputState;

const TUNED_STEP_MS: f64 = 1000.0 / 60.0;
const ROCK_MIX: [u8; 7] = [2, 1, 1, 0, 0, 0, 0];
const FIND_ROOM_TRIES: usize = 12;
const SMALL_WORLD_TRIES: usize = 24;

#[derive(Clone, Copy, Debug)]
pub enum StepEvent {
    ScoreChanged {
        player_id: u32,
        points: u32,
    },
    PlayerDied {
        player_id: u32,
    },
    PlayerRegenerated {
        player_id: u32,
    },
    ShipRockCollision {
        ship_id: u32,
    },
    ShipBulletCollision {
        ship_id: u32,
    },
    // Live-game detail events (emitted only when `StepCallbacks::emit_detail_events()` is true)
    BulletRockCollision {
        bullet_id: u32,
        rock_id: u32,
        rock_size: u8,
        bullet_x: f64,
        bullet_y: f64,
        bullet_z: f64,
        rock_x: f64,
        rock_y: f64,
        rock_z: f64,
        rock_orientation: Quat,
    },
    ShipRockCollisionDetail {
        ship_id: u32,
        rock_id: u32,
        rock_size: u8,
        ship_x: f64,
        ship_y: f64,
        ship_z: f64,
        ship_orientation: Quat,
        ship_yaw: f64,
        rock_x: f64,
        rock_y: f64,
        rock_z: f64,
        rock_orientation: Quat,
    },
    BulletShipCollisionDetail {
        bullet_id: u32,
        ship_id: u32,
        bullet_x: f64,
        bullet_y: f64,
        bullet_z: f64,
        ship_x: f64,
        ship_y: f64,
        ship_z: f64,
        ship_orientation: Quat,
        ship_yaw: f64,
    },
    ShipShipCollision {
        ship_a_id: u32,
        ship_b_id: u32,
        ship_a_x: f64,
        ship_a_y: f64,
        ship_a_z: f64,
        ship_a_orientation: Quat,
        ship_a_yaw: f64,
        ship_b_x: f64,
        ship_b_y: f64,
        ship_b_z: f64,
        ship_b_orientation: Quat,
        ship_b_yaw: f64,
    },
    GameOver {
        player_id: u32,
    },
}

/// Optional mid-step hooks for live-game rendering / narrow-phase verification.
/// Headless training uses `NoopCallbacks` so every hook compiles away to zero overhead.
pub trait StepCallbacks {
    #[inline]
    fn is_rock_on_screen(&mut self, _x: f64, _y: f64, _z: f64) -> bool {
        false
    }
    #[inline]
    fn get_regeneration_position(&mut self, _player_id: u32) -> Option<Vec3> {
        None
    }
    /// `kind`: 0 = bullet-rock, 1 = ship-rock, 2 = bullet-ship, 3 = ship-ship.
    #[inline]
    fn verify_collision(&mut self, _kind: u8, _a_id: u32, _b_id: u32) -> bool {
        true
    }
    #[inline]
    fn emit_detail_events(&self) -> bool {
        false
    }
    #[inline]
    fn on_regenerated(&mut self, _state: &mut GameState, _player_id: u32, _rng: &mut Rng) {}
}

pub struct NoopCallbacks;
impl StepCallbacks for NoopCallbacks {}

struct RegenCallbacks<F> {
    on_regen: F,
}
impl<F> StepCallbacks for RegenCallbacks<F>
where
    F: FnMut(&mut GameState, u32, &mut Rng),
{
    #[inline]
    fn on_regenerated(&mut self, state: &mut GameState, player_id: u32, rng: &mut Rng) {
        (self.on_regen)(state, player_id, rng);
    }
}

#[derive(Clone, Copy)]
enum ColPair {
    BulletRock(u32, u32),
    ShipRock(u32, u32),
    BulletShip(u32, u32),
    ShipShip(u32, u32),
}

/// Reusable scratch buffers for `step_with_scratch` so ticks perform zero heap allocations.
pub struct StepScratch {
    pairs: Vec<ColPair>,
    proc_bullets: Vec<u32>,
    proc_rocks: Vec<u32>,
    proc_ships: Vec<u32>,
    ship_can_hit: Vec<bool>,
    ship_is_opp: Vec<bool>,
    pub rock_bands: RockBandIndex,
    pub bands_valid: bool,
    pub supply_dirty: bool,
}

impl Default for StepScratch {
    fn default() -> Self {
        Self::new()
    }
}

impl StepScratch {
    pub fn new() -> Self {
        Self {
            pairs: Vec::with_capacity(16),
            proc_bullets: Vec::with_capacity(8),
            proc_rocks: Vec::with_capacity(8),
            proc_ships: Vec::with_capacity(8),
            ship_can_hit: Vec::with_capacity(16),
            ship_is_opp: Vec::with_capacity(16),
            rock_bands: RockBandIndex::new(),
            bands_valid: false,
            supply_dirty: true,
        }
    }

    /// Ensure `rock_bands` covers the current `state.rocks` positions (rebuilding only when
    /// rocks were added/removed/split or accumulated drift exceeds one band width).
    #[inline]
    pub fn ensure_bands(&mut self, state: &GameState) -> Option<&RockBandIndex> {
        if state.rocks.len() < 24 {
            return None;
        }
        if !self.bands_valid || self.rock_bands.drift >= 0.03125 {
            self.rock_bands.build(&state.rock_y, &state.rocks);
            self.bands_valid = true;
        }
        Some(&self.rock_bands)
    }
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
    if let Some(p) = state.find_player_mut(player_id) {
        p.burst = 1.0;
        p.burst_shots = 0;
        p.fire_wait = FIRE_COOLDOWN;
    }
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
    state.push_rock(
        Rock {
            id,
            orientation,
            angular_velocity,
            cached_dt_s: 0.0,
            cached_dq: Quat::IDENTITY,
            size,
            value: rock_value_for_size(size),
        },
        point.x,
        point.y,
        point.z,
    );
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
        state.push_rock(
            Rock {
                id,
                orientation: child_q,
                angular_velocity: norm_vel.scale(clamped_speed),
                cached_dt_s: 0.0,
                cached_dq: Quat::IDENTITY,
                size: new_size,
                value: rock_value_for_size(new_size),
            },
            p.x,
            p.y,
            p.z,
        );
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

pub fn destroy_ship(state: &mut GameState, ship_id: u32) -> bool {
    if let Some(pos) = state.ships.iter().position(|s| s.id == ship_id) {
        state.ships.remove(pos);
        true
    } else {
        false
    }
}

pub fn start_player(state: &mut GameState, player_id: u32, rng: &mut Rng) {
    if state.find_player(player_id).is_some() {
        return;
    }
    let mut player = Player::new(player_id, false);
    player.started_at = Some(state.now);
    state.players.push(player);
    let pt = random_unit_point(rng);
    let sid = spawn_ship(state, player_id, pt);
    if let Some(p) = state.find_player_mut(player_id) {
        p.ship_id = Some(sid);
    }
}

pub fn add_opponents(state: &mut GameState, count: usize) {
    let spare_lives = state.opponent_lives.saturating_sub(1) as i64;
    for i in 0..count {
        let pid = (i + 1) as u32;
        if state.find_player(pid).is_some() {
            continue;
        }
        let wait = ((i + 1) as f64 / count as f64) * ARENA_ENTRY_PERIOD;
        let mut opp = Player::new(pid, true);
        opp.alive = false;
        opp.lives = spare_lives;
        opp.started_at = Some(state.now);
        opp.died_at = Some(state.now + wait - ARENA_RETURN_PERIOD);
        state.players.push(opp);
    }
}

pub fn set_opponents(state: &mut GameState, count: usize) {
    let mut opp_ids: Vec<(u32, Option<u32>)> = state
        .players
        .iter()
        .filter(|p| p.is_opponent)
        .map(|p| (p.id, p.ship_id))
        .collect();
    if opp_ids.len() > count {
        for (pid, sid) in opp_ids.drain(count..) {
            if let Some(ship_id) = sid {
                destroy_ship(state, ship_id);
            }
            if let Some(pos) = state.players.iter().position(|p| p.id == pid) {
                state.players.remove(pos);
            }
        }
    }
    add_opponents(state, count);
}

pub fn end_round(state: &mut GameState) {
    state.ended_at = Some(state.now);
    let scores: Vec<RoundScore> = state
        .players
        .iter()
        .map(|p| RoundScore {
            player_id: p.id,
            score: p.score,
            made: p.round_points,
        })
        .collect();
    state.rounds.push(scores);
}

pub fn has_next_round(state: &GameState) -> bool {
    state.ended_at.is_some()
        && state.next_round_at.is_none()
        && state.rounds.len() < ARENA_ROUNDS as usize
}

pub fn points_of(state: &GameState, player_id: u32) -> u32 {
    let mut points = 0u32;
    for round in &state.rounds {
        if let Some(entry) = round.iter().find(|r| r.player_id == player_id) {
            points += entry.score;
        }
    }
    if state.ended_at.is_some() {
        return points;
    }
    points + state.find_player(player_id).map(|p| p.score).unwrap_or(0)
}

fn count_in(state: &mut GameState, player_id: u32) {
    let next_at = state.now + ROUND_COUNTDOWN;
    state.next_round_at = Some(next_at);
    if let Some(p) = state.find_player_mut(player_id) {
        p.regenerated_at = Some(next_at);
    }
}

pub fn start_next_round(state: &mut GameState, player_id: u32, place: Vec3) {
    if state.find_player(player_id).is_none() || !has_next_round(state) {
        return;
    }
    for p in &mut state.players {
        p.round_points = 0;
    }
    let sid = spawn_ship(state, player_id, place);
    if let Some(person) = state.find_player_mut(player_id) {
        person.score = 0;
        person.lives = PLAYER_STARTING_LIVES as i64;
        person.ship_id = Some(sid);
        person.alive = true;
    }
    count_in(state, player_id);
}

pub fn start_next_game(state: &mut GameState, player_id: u32, place: Vec3) {
    if state.ended_at.is_none() || state.next_round_at.is_some() {
        return;
    }
    state.rounds.clear();
    for p in &mut state.players {
        p.score = 0;
        p.lives = PLAYER_STARTING_LIVES as i64;
    }
    start_next_round(state, player_id, place);
}

pub fn start_with_countdown(state: &mut GameState, player_id: u32) {
    if state.find_player(player_id).is_none() {
        return;
    }
    state.ended_at = Some(state.now);
    count_in(state, player_id);
}

pub fn reseed(state: &mut GameState, rng: &mut Rng) {
    state.now = 0.0;
    state.next_id = 0;
    start_arena(state, 0, rng, GLOBE_ROCKS);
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
        destroy_ship(state, sid);
    }
    if state.ended_at.is_some() {
        return;
    }
    if state.players[p_idx].is_opponent {
        if state.players[p_idx].lives > 0 {
            state.players[p_idx].lives -= 1;
        } else {
            state.players[p_idx].score = 0;
            state.players[p_idx].lives = state.opponent_lives.saturating_sub(1) as i64;
        }
    } else if state.players[p_idx].lives <= 0 {
        end_round(state);
    }
}

fn find_room<C: StepCallbacks>(
    state: &GameState,
    rng: &mut Rng,
    clear_of_rocks: bool,
    near: Option<(Vec3, f64)>,
    check_screen: bool,
    callbacks: &mut C,
) -> Vec3 {
    let rock_room = state.thresh.rock_room;
    let safe_spawn_room = state.thresh.safe_spawn_room;
    let is_small_world = state.world.radius < SMALL_WORLD_RADIUS;
    let max_tries = if is_small_world || clear_of_rocks {
        SMALL_WORLD_TRIES
    } else {
        FIND_ROOM_TRIES
    };
    let mut best = Vec3::UP;
    let mut has_best = false;
    let mut lowest = f64::INFINITY;
    let rx = state.rock_x.as_slice();
    let ry = state.rock_y.as_slice();
    let rz = state.rock_z.as_slice();
    let rn = rx.len();

    for _ in 0..max_tries {
        let pt = match near {
            None => random_unit_point(rng),
            Some((centre, dist)) => random_point_near(centre, dist, rng),
        };
        let mut badness = if is_small_world { 0.0_f64 } else { -1.0_f64 };
        let mut too_close_to_ship = false;
        for s in &state.ships {
            if let Some(p) = state.find_player(s.player_id) {
                if state.is_unseen(p) {
                    continue;
                }
            }
            let d = s.x * pt.x + s.y * pt.y + s.z * pt.z;
            if !is_small_world && d > badness {
                badness = d;
            }
            if d > safe_spawn_room {
                too_close_to_ship = true;
            }
        }
        if too_close_to_ship {
            badness += 4.0;
        }
        if clear_of_rocks {
            for i in 0..rn {
                if rx[i] * pt.x + ry[i] * pt.y + rz[i] * pt.z >= rock_room {
                    badness += 2.0;
                    break;
                }
            }
        }
        if check_screen && callbacks.is_rock_on_screen(pt.x, pt.y, pt.z) {
            badness += 4.0;
        }
        if !has_best || badness < lowest {
            lowest = badness;
            best = pt;
            has_best = true;
            if is_small_world && lowest == 0.0 {
                break;
            }
        }
    }
    best
}

fn bring_in_opponent<C: StepCallbacks>(
    state: &mut GameState,
    player_idx: usize,
    rng: &mut Rng,
    callbacks: &mut C,
) {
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
            let base = state.world.angle_on(ARENA_COMPANY_RANGE);
            let dist = if state.world.radius < SMALL_WORLD_RADIUS {
                base.min(SMALL_WORLD_COMPANY_ANGLE)
            } else {
                base
            };
            Some((people_ships[pick_idx], dist))
        } else {
            None
        }
    } else {
        None
    };

    let check_screen = state.mode != GameMode::Overseer;
    let pt = find_room(state, rng, true, near, check_screen, callbacks);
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

#[inline]
fn rock_surface(surface: f64) -> f64 {
    if surface >= 1.0 {
        surface
    } else {
        surface.powf(0.72)
    }
}

pub fn fill_globe(state: &mut GameState, rng: &mut Rng) {
    let target = state.globe_rocks * rock_surface(state.world.surface);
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
    on_earth * rock_surface(state.world.surface)
}

fn supply_globe<C: StepCallbacks>(state: &mut GameState, rng: &mut Rng, callbacks: &mut C) {
    let check_screen = state.mode != GameMode::Overseer;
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
                if check_screen
                    && callbacks.is_rock_on_screen(
                        state.rock_x[i],
                        state.rock_y[i],
                        state.rock_z[i],
                    )
                {
                    i += 1;
                    continue;
                }
                taken += rock_worth_for_size(ROCK_SMALL_SIZE);
                state.remove_rock(i);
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
        let mut i = state.rocks.len();
        while i > 0 && taken < surplus {
            i -= 1;
            if check_screen
                && callbacks.is_rock_on_screen(state.rock_x[i], state.rock_y[i], state.rock_z[i])
            {
                continue;
            }
            let r = state.remove_rock(i);
            taken += rock_worth_for_size(r.size);
        }
        return;
    }

    while all <= amount - large {
        let pt = find_room(state, rng, false, None, check_screen, callbacks);
        spawn_rock(state, pt, ROCK_LARGE_SIZE, rng, None);
        all += 1.0;
    }
}

fn start_world(
    state: &mut GameState,
    mode: GameMode,
    opponents: usize,
    rng: &mut Rng,
    rocks: f64,
) {
    state.ships.clear();
    state.clear_rocks();
    state.bullets.clear();
    state.players.clear();
    state.rounds.clear();
    state.ended_at = None;
    state.next_round_at = None;
    state.started_at = Some(state.now);
    state.round_started_at = Some(state.now);
    state.mode = mode;
    state.globe_rocks = rocks;
    state.rock_growth = if mode == GameMode::Arena && opponents == 0 {
        rocks * ALONE_ROCK_GROWTH
    } else {
        0.0
    };

    // Start person (player_id = 0)
    start_player(state, 0, rng);

    if state.rock_supply {
        fill_globe(state, rng);
    }

    // Add opponents (player_id = 1..=opponents)
    add_opponents(state, opponents);
}

/// Matches `startArena(game, 'player-1', opponents, rng, rocks)`.
/// Person gets `player_id = 0`, opponents get `player_id = 1..=opponents`.
pub fn start_arena(state: &mut GameState, opponents: usize, rng: &mut Rng, rocks: f64) {
    start_world(state, GameMode::Arena, opponents, rng, rocks);
}

/// Matches `startOverseer(game, 'player-1', opponents, rng, rocks)`.
pub fn start_overseer(state: &mut GameState, opponents: usize, rng: &mut Rng, rocks: f64) {
    start_world(state, GameMode::Overseer, opponents, rng, rocks);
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

    let n_rocks = state.rocks.len();
    let rocks = state.rocks.as_mut_slice();
    let rx = state.rock_x.as_mut_slice();
    let ry = state.rock_y.as_mut_slice();
    let rz = state.rock_z.as_mut_slice();
    for i in 0..n_rocks {
        let rock = &mut rocks[i];
        if rock.cached_dt_s != dt_s {
            if rock.angular_velocity.length_sq() < 1e-10 {
                continue;
            }
            rock.cached_dq = compute_delta_quat(rock.angular_velocity, dt_s);
            rock.cached_dt_s = dt_s;
        }
        apply_delta_quat_in_place(&mut rock.orientation, rock.cached_dq);
        let p = quat_to_unit_point(rock.orientation);
        rx[i] = p.x;
        ry[i] = p.y;
        rz[i] = p.z;
    }

    for bullet in &mut state.bullets {
        if bullet.cached_dt_s != dt_s {
            if bullet.angular_velocity.length_sq() < 1e-10 {
                continue;
            }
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

/// Find the lowest original rock index touching `(x, y, z)` using the 32-band Y-latitude index.
/// Reads live `state.rock_x/y/z` so the index stays 100% bit-exact across multiple ticks using `drift`.
#[inline]
fn find_first_rock_banded(
    bands: &RockBandIndex,
    rx: &[f64],
    ry: &[f64],
    rz: &[f64],
    x: f64,
    y: f64,
    z: f64,
    touches: [f64; 3],
    max_dy: f64,
) -> Option<usize> {
    let near = touches[2];
    let (b_lo, b_hi) = RockBandIndex::band_range(y, max_dy + bands.drift);
    let start = bands.starts[b_lo] as usize;
    let end = bands.starts[b_hi + 1] as usize;
    let orig = &bands.orig_idx;
    let sizes = &bands.sizes;

    let mut best: usize = usize::MAX;
    for k in start..end {
        let oi = orig[k] as usize;
        let closeness = rx[oi] * x + ry[oi] * y + rz[oi] * z;
        if closeness >= near && closeness >= touches[sizes[k] as usize] && oi < best {
            best = oi;
        }
    }
    if best == usize::MAX {
        None
    } else {
        Some(best)
    }
}

#[inline]
fn find_first_rock_linear(
    rx: &[f64],
    ry: &[f64],
    rz: &[f64],
    rocks: &[Rock],
    x: f64,
    y: f64,
    z: f64,
    touches: [f64; 3],
) -> Option<usize> {
    let near = touches[2];
    for i in 0..rocks.len() {
        let closeness = rx[i] * x + ry[i] * y + rz[i] * z;
        if closeness >= near && closeness >= touches[rocks[i].size as usize] {
            return Some(i);
        }
    }
    None
}

fn detect_and_handle_collisions<C: StepCallbacks>(
    state: &mut GameState,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
    scratch: &mut StepScratch,
    only_bullet_rock: bool,
    callbacks: &mut C,
) {
    let t = state.thresh;
    let pairs = &mut scratch.pairs;
    pairs.clear();

    // Use 32-band Y index when there are enough rocks (>= 24); for small rock counts
    // (e.g. close-call snapshots) a tight linear scan beats counting-sort overhead.
    // Rebuild lazily only when dirty or accumulated rock drift >= 1 band width (0.03125).
    let use_bands = state.rocks.len() >= 24;
    let need_rocks = !state.rocks.is_empty()
        && (!state.bullets.is_empty() || (!only_bullet_rock && !state.ships.is_empty()));
    if need_rocks && use_bands {
        if !scratch.bands_valid || scratch.rock_bands.drift >= 0.03125 {
            scratch.rock_bands.build(&state.rock_y, &state.rocks);
            scratch.bands_valid = true;
        }
    } else if !use_bands {
        scratch.bands_valid = false;
    }

    // 1. bullet-rock
    if need_rocks && !state.bullets.is_empty() {
        let rocks = state.rocks.as_slice();
        let rx = state.rock_x.as_slice();
        let ry = state.rock_y.as_slice();
        let rz = state.rock_z.as_slice();
        if use_bands {
            let max_dy = RockBandIndex::max_dy_for_dot(t.bullet_rock[2]);
            let bands = &scratch.rock_bands;
            for b in &state.bullets {
                if let Some(ri) =
                    find_first_rock_banded(bands, rx, ry, rz, b.x, b.y, b.z, t.bullet_rock, max_dy)
                {
                    pairs.push(ColPair::BulletRock(b.id, rocks[ri].id));
                }
            }
        } else {
            for b in &state.bullets {
                if let Some(ri) =
                    find_first_rock_linear(rx, ry, rz, rocks, b.x, b.y, b.z, t.bullet_rock)
                {
                    pairs.push(ColPair::BulletRock(b.id, rocks[ri].id));
                }
            }
        }
    }

    if !only_bullet_rock {
        let ship_count = state.ships.len();
        scratch.ship_can_hit.clear();
        scratch.ship_is_opp.clear();
        scratch.ship_can_hit.reserve(ship_count);
        scratch.ship_is_opp.reserve(ship_count);
        for s in &state.ships {
            let (can_hit, is_opp) = if !s.alive {
                (false, false)
            } else if let Some(p) = state.find_player(s.player_id) {
                let hit = if state.is_unseen(p) {
                    false
                } else if let Some(returned_at) = p.regenerated_at {
                    state.now - returned_at >= SHIP_REGENERATION_GRACE_PERIOD
                } else {
                    true
                };
                (hit, p.is_opponent)
            } else {
                (true, false)
            };
            scratch.ship_can_hit.push(can_hit);
            scratch.ship_is_opp.push(is_opp);
        }

        // 2. ship-rock
        if need_rocks && ship_count > 0 {
            let near = t.ship_rock[2];
            let rocks = state.rocks.as_slice();
            let rx = state.rock_x.as_slice();
            let ry = state.rock_y.as_slice();
            let rz = state.rock_z.as_slice();
            if use_bands {
                let max_dy = RockBandIndex::max_dy_for_dot(near) + scratch.rock_bands.drift;
                let bands = &scratch.rock_bands;
                let orig = &bands.orig_idx;
                let sizes = &bands.sizes;
                for (si, s) in state.ships.iter().enumerate() {
                    if !scratch.ship_can_hit[si] {
                        continue;
                    }
                    let (b_lo, b_hi) = RockBandIndex::band_range(s.y, max_dy);
                    let start = bands.starts[b_lo] as usize;
                    let end = bands.starts[b_hi + 1] as usize;
                    let sx = s.x;
                    let sy = s.y;
                    let sz = s.z;
                    for k in start..end {
                        let oi = orig[k] as usize;
                        let closeness = rx[oi] * sx + ry[oi] * sy + rz[oi] * sz;
                        if closeness >= near && closeness >= t.ship_rock[sizes[k] as usize] {
                            pairs.push(ColPair::ShipRock(s.id, rocks[oi].id));
                        }
                    }
                }
            } else {
                let rx = state.rock_x.as_slice();
                let ry = state.rock_y.as_slice();
                let rz = state.rock_z.as_slice();
                for (si, s) in state.ships.iter().enumerate() {
                    if !scratch.ship_can_hit[si] {
                        continue;
                    }
                    let sx = s.x;
                    let sy = s.y;
                    let sz = s.z;
                    for ri in 0..rocks.len() {
                        let closeness = rx[ri] * sx + ry[ri] * sy + rz[ri] * sz;
                        if closeness >= near && closeness >= t.ship_rock[rocks[ri].size as usize] {
                            pairs.push(ColPair::ShipRock(s.id, rocks[ri].id));
                        }
                    }
                }
            }
        }
        // 3. bullet-ship
        for b in &state.bullets {
            let bx = b.x;
            let by = b.y;
            let bz = b.z;
            for (si, s) in state.ships.iter().enumerate() {
                if bx * s.x + by * s.y + bz * s.z < t.bullet_ship {
                    continue;
                }
                if !scratch.ship_can_hit[si] || b.player_id == s.player_id {
                    continue;
                }
                if b.is_from_afar && !scratch.ship_is_opp[si] {
                    continue;
                }
                pairs.push(ColPair::BulletShip(b.id, s.id));
            }
        }
        // 4. ship-ship
        for i in 0..ship_count {
            let s = &state.ships[i];
            let sx = s.x;
            let sy = s.y;
            let sz = s.z;
            for j in (i + 1)..ship_count {
                let o = &state.ships[j];
                if sx * o.x + sy * o.y + sz * o.z >= t.ship_ship {
                    if !scratch.ship_can_hit[i] || !scratch.ship_can_hit[j] {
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

    let proc_bullets = &mut scratch.proc_bullets;
    let proc_rocks = &mut scratch.proc_rocks;
    let proc_ships = &mut scratch.proc_ships;
    proc_bullets.clear();
    proc_rocks.clear();
    proc_ships.clear();

    let emit_detail = callbacks.emit_detail_events();
    for i in 0..pairs.len() {
        let pair = pairs[i];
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
                let rx_pre = state.rock_x[r_pos];
                let ry_pre = state.rock_y[r_pos];
                let rz_pre = state.rock_z[r_pos];
                let bullet = state.bullets.remove(b_pos);
                let rock = state.remove_rock(r_pos);
                scratch.bands_valid = false;
                scratch.supply_dirty = true;
                if state.ended_at.is_none() {
                    if let Some(p) = state.find_player_mut(bullet.player_id) {
                        p.score += rock.value;
                        p.round_points += rock.value;
                        if rock.size == ROCK_SMALL_SIZE && p.burst_fuel != BurstFuel::Ships {
                            p.burst = (p.burst + BURST_SMALL_ROCK_GAIN).min(1.0);
                            if !p.is_opponent {
                                p.burst_shots = 0;
                                p.fire_wait = FIRE_COOLDOWN;
                            }
                        }
                        events.push(StepEvent::ScoreChanged {
                            player_id: bullet.player_id,
                            points: rock.value,
                        });
                    }
                }
                if emit_detail {
                    events.push(StepEvent::BulletRockCollision {
                        bullet_id: bid,
                        rock_id: rid,
                        rock_size: rock.size,
                        bullet_x: bullet.x,
                        bullet_y: bullet.y,
                        bullet_z: bullet.z,
                        rock_x: rx_pre,
                        rock_y: ry_pre,
                        rock_z: rz_pre,
                        rock_orientation: rock.orientation,
                    });
                }
                split_rock(state, rock, rng);
            }
            ColPair::ShipRock(sid, rid) => {
                if proc_ships.contains(&sid) || proc_rocks.contains(&rid) {
                    continue;
                }
                if !callbacks.verify_collision(1, sid, rid) {
                    continue;
                }
                proc_ships.push(sid);
                let ship = match state.find_ship(sid) {
                    Some(s) => *s,
                    None => continue,
                };
                let pid = ship.player_id;
                events.push(StepEvent::ShipRockCollision { ship_id: sid });
                if emit_detail {
                    if let Some(r_pos) = state.rocks.iter().position(|r| r.id == rid) {
                        let rock = state.rocks[r_pos];
                        events.push(StepEvent::ShipRockCollisionDetail {
                            ship_id: sid,
                            rock_id: rid,
                            rock_size: rock.size,
                            ship_x: ship.x,
                            ship_y: ship.y,
                            ship_z: ship.z,
                            ship_orientation: ship.orientation,
                            ship_yaw: ship.yaw,
                            rock_x: state.rock_x[r_pos],
                            rock_y: state.rock_y[r_pos],
                            rock_z: state.rock_z[r_pos],
                            rock_orientation: rock.orientation,
                        });
                    }
                }
                let was_over = state.ended_at.is_some();
                kill_player(state, pid);
                events.push(StepEvent::PlayerDied { player_id: pid });
                if emit_detail && state.ended_at.is_some() && !was_over {
                    events.push(StepEvent::GameOver { player_id: pid });
                }
            }
            ColPair::BulletShip(bid, sid) => {
                if proc_bullets.contains(&bid) || proc_ships.contains(&sid) {
                    continue;
                }
                let b_pos = match state.bullets.iter().position(|b| b.id == bid) {
                    Some(p) => p,
                    None => continue,
                };
                let ship = match state.find_ship(sid) {
                    Some(s) => *s,
                    None => continue,
                };
                if !callbacks.verify_collision(2, bid, sid) {
                    continue;
                }
                let target_pid = ship.player_id;
                proc_bullets.push(bid);
                proc_ships.push(sid);
                let bullet = state.bullets.remove(b_pos);
                if state.ended_at.is_none() {
                    if let Some(p) = state.find_player_mut(bullet.player_id) {
                        p.score += ARENA_KILL_VALUE;
                        p.round_points += ARENA_KILL_VALUE;
                        if p.burst_fuel != BurstFuel::Rocks {
                            p.burst = (p.burst + BURST_SHIP_KILL_GAIN).min(1.0);
                            if !p.is_opponent {
                                p.burst_shots = 0;
                                p.fire_wait = FIRE_COOLDOWN;
                            }
                        }
                        events.push(StepEvent::ScoreChanged {
                            player_id: bullet.player_id,
                            points: ARENA_KILL_VALUE,
                        });
                    }
                }
                events.push(StepEvent::ShipBulletCollision { ship_id: sid });
                if emit_detail {
                    events.push(StepEvent::BulletShipCollisionDetail {
                        bullet_id: bid,
                        ship_id: sid,
                        bullet_x: bullet.x,
                        bullet_y: bullet.y,
                        bullet_z: bullet.z,
                        ship_x: ship.x,
                        ship_y: ship.y,
                        ship_z: ship.z,
                        ship_orientation: ship.orientation,
                        ship_yaw: ship.yaw,
                    });
                }
                let was_over = state.ended_at.is_some();
                kill_player(state, target_pid);
                events.push(StepEvent::PlayerDied {
                    player_id: target_pid,
                });
                if emit_detail && state.ended_at.is_some() && !was_over {
                    events.push(StepEvent::GameOver {
                        player_id: target_pid,
                    });
                }
            }
            ColPair::ShipShip(sid1, sid2) => {
                if proc_ships.contains(&sid1) || proc_ships.contains(&sid2) {
                    continue;
                }
                let ship1 = match state.find_ship(sid1) {
                    Some(s) => *s,
                    None => continue,
                };
                let ship2 = match state.find_ship(sid2) {
                    Some(s) => *s,
                    None => continue,
                };
                if !callbacks.verify_collision(3, sid1, sid2) {
                    continue;
                }
                let pid1 = ship1.player_id;
                let pid2 = ship2.player_id;
                proc_ships.push(sid1);
                proc_ships.push(sid2);
                if emit_detail {
                    events.push(StepEvent::ShipShipCollision {
                        ship_a_id: sid1,
                        ship_b_id: sid2,
                        ship_a_x: ship1.x,
                        ship_a_y: ship1.y,
                        ship_a_z: ship1.z,
                        ship_a_orientation: ship1.orientation,
                        ship_a_yaw: ship1.yaw,
                        ship_b_x: ship2.x,
                        ship_b_y: ship2.y,
                        ship_b_z: ship2.z,
                        ship_b_orientation: ship2.orientation,
                        ship_b_yaw: ship2.yaw,
                    });
                }
                let was_over1 = state.ended_at.is_some();
                kill_player(state, pid1);
                events.push(StepEvent::PlayerDied { player_id: pid1 });
                if emit_detail && state.ended_at.is_some() && !was_over1 {
                    events.push(StepEvent::GameOver { player_id: pid1 });
                }
                let was_over2 = state.ended_at.is_some();
                kill_player(state, pid2);
                events.push(StepEvent::PlayerDied { player_id: pid2 });
                if emit_detail && state.ended_at.is_some() && !was_over2 {
                    events.push(StepEvent::GameOver { player_id: pid2 });
                }
            }
        }
    }
}

/// Advance the game by one tick using reusable scratch buffers and optional `StepCallbacks`.
pub fn step_with_callbacks<C: StepCallbacks>(
    state: &mut GameState,
    inputs: &[(u32, PlayerInputState)],
    dt_ms: f64,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
    scratch: &mut StepScratch,
    callbacks: &mut C,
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
    let metered_fire = state.metered_fire;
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
            turn_ship(
                &mut state.ships[s_idx],
                -1.0,
                dt_ms,
                turn_easing_at(left_dur, dt_ms),
            );
        }
        if input.right {
            turn_ship(
                &mut state.ships[s_idx],
                1.0,
                dt_ms,
                turn_easing_at(right_dur, dt_ms),
            );
        }
        accelerate_ship(&mut state.ships[s_idx], input.thrust, dt_ms, thrust_dur, stretch);

        if input.fire {
            let is_metered = is_opp || metered_fire;
            let fired_at = state.ships[s_idx].fired_at;
            let gap = state.elapsed(fired_at);
            let wait = if is_metered {
                state.players[p_idx].fire_wait
            } else {
                FIRE_COOLDOWN
            };
            if gap >= wait {
                let ship_copy = state.ships[s_idx];
                let afar = is_afar(state, is_opp, &ship_copy);
                spawn_bullet(state, s_idx, afar);
                state.ships[s_idx].fired_at = Some(state.now);
                if is_metered {
                    let player = &mut state.players[p_idx];
                    let reset_gap = if is_opp {
                        BOT_BURST_PAUSE_Q4
                    } else {
                        BURST_PAUSE_Q3
                    };
                    let empty_pause = if is_opp {
                        BOT_BURST_PAUSE_EMPTY
                    } else {
                        BURST_PAUSE_EMPTY
                    };
                    if gap >= reset_gap {
                        player.burst_shots = 0;
                    }
                    if player.burst > 0.0 {
                        let remaining = player.burst - BURST_SHOT_COST;
                        player.burst = if remaining < 1e-9 { 0.0 } else { remaining };
                    }
                    let burst = player.burst;
                    if !is_opp && burst > 0.6 {
                        player.burst_shots = 0;
                        player.fire_wait = FIRE_COOLDOWN;
                    } else if burst <= 0.0 {
                        player.burst_shots = 0;
                        player.fire_wait = empty_pause;
                    } else {
                        player.burst_shots += 1;
                        let limit = burst_shot_limit(burst, is_opp);
                        if player.burst_shots >= limit {
                            player.burst_shots = 0;
                            player.fire_wait = burst_pause_ms(burst, is_opp);
                        } else {
                            player.fire_wait = FIRE_COOLDOWN;
                        }
                    }
                }
            }
        }
    }

    // 3. Move entities
    move_entities(state, dt_ms);
    if scratch.bands_valid {
        // Upper bound on |Δy| of any rock in one tick: max_speed * stretch * dt_s * split_max_factor.
        let max_step =
            ROCK_SMALL_SPEED * SPLIT_SPEED_MAX_FACTOR * state.world.stretch * (dt_ms / 1000.0);
        scratch.rock_bands.drift += max_step;
    }

    // 4. Expire bullets
    let now = state.now;
    state.bullets.retain(|b| match b.fired_at {
        None => false,
        Some(t) => now - t <= BULLET_LIFETIME,
    });

    // 5-6. Detect and handle collisions
    detect_and_handle_collisions(state, rng, events, scratch, false, callbacks);

    // 7. Regenerate dead players
    let mut p_idx = 0;
    while p_idx < state.players.len() {
        let p = state.players[p_idx];
        if p.alive {
            p_idx += 1;
            continue;
        }
        let can_regen = if p.is_opponent {
            state.elapsed(p.died_at) >= ARENA_RETURN_PERIOD
        } else {
            p.lives > 0 && state.elapsed(p.died_at) >= SHIP_REGENERATION_WAIT_PERIOD
        };
        if !can_regen {
            p_idx += 1;
            continue;
        }
        if p.is_opponent {
            bring_in_opponent(state, p_idx, rng, callbacks);
        } else {
            state.players[p_idx].alive = true;
            state.players[p_idx].regenerated_at = Some(state.now);
            state.players[p_idx].lives -= 1;
            let pt = callbacks
                .get_regeneration_position(p.id)
                .unwrap_or_else(|| random_unit_point(rng));
            let sid = spawn_ship(state, p.id, pt);
            state.players[p_idx].ship_id = Some(sid);
        }
        if state.players[p_idx].alive {
            events.push(StepEvent::PlayerRegenerated { player_id: p.id });
            callbacks.on_regenerated(state, p.id, rng);
        }
        if state.players.get(p_idx).map(|x| x.id) == Some(p.id) {
            p_idx += 1;
        }
    }

    // 8. Supply globe rocks
    if state.rock_supply && (scratch.supply_dirty || state.rock_growth > 0.0) {
        let prev_len = state.rocks.len();
        supply_globe(state, rng, callbacks);
        if state.rocks.len() != prev_len {
            scratch.bands_valid = false;
        }
        scratch.supply_dirty = false;
    }
}

/// Advance the game by one tick using reusable scratch buffers, invoking `on_regenerated`
/// synchronously during Step 7 (matching TypeScript `hooks.onPlayerRegenerated` RNG ordering
/// when multiple players regenerate on the same tick or before `supply_globe`).
pub fn step_with_scratch_and_regen<F>(
    state: &mut GameState,
    inputs: &[(u32, PlayerInputState)],
    dt_ms: f64,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
    scratch: &mut StepScratch,
    on_regenerated: F,
) where
    F: FnMut(&mut GameState, u32, &mut Rng),
{
    let mut cb = RegenCallbacks {
        on_regen: on_regenerated,
    };
    step_with_callbacks(state, inputs, dt_ms, rng, events, scratch, &mut cb);
}

/// Advance the game by one tick using a reusable `StepScratch` (zero per-tick heap allocations).
pub fn step_with_scratch(
    state: &mut GameState,
    inputs: &[(u32, PlayerInputState)],
    dt_ms: f64,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
    scratch: &mut StepScratch,
) {
    let mut cb = NoopCallbacks;
    step_with_callbacks(state, inputs, dt_ms, rng, events, scratch, &mut cb);
}

/// Advance the game by one tick for any set of `(player_id, input)` pairs.
pub fn step(
    state: &mut GameState,
    inputs: &[(u32, PlayerInputState)],
    dt_ms: f64,
    rng: &mut Rng,
    events: &mut Vec<StepEvent>,
) {
    let mut scratch = StepScratch::new();
    step_with_scratch(state, inputs, dt_ms, rng, events, &mut scratch);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::world::World;

    #[test]
    fn emits_ship_bullet_collision_event() {
        let mut state = GameState::new(World::new(5.0));
        let mut rng = Rng::from_seed_str("bullet-event");
        start_arena(&mut state, 2, &mut rng, 0.0);
        // Ensure a second ship exists (opponents normally enter after the arena return period).
        if state.ships.len() < 2 {
            let opp_pid = state.players[1].id;
            let pt = random_unit_point(&mut rng);
            let sid = spawn_ship(&mut state, opp_pid, pt);
            state.players[1].alive = true;
            state.players[1].ship_id = Some(sid);
        }
        // Move a bullet directly onto the second player's ship and mark it as owned by player 0.
        let target_ship = state.ships[1];
        let target_pid = target_ship.player_id;
        let attacker_pid = state.players[0].id;
        assert_ne!(attacker_pid, target_pid);
        // Clear any spawn invulnerability.
        state.now = 10_000.0;
        state.players[0].regenerated_at = Some(0.0);
        state.players[1].regenerated_at = Some(0.0);
        let bullet_id = state.alloc_id();
        state.bullets.push(Bullet {
            id: bullet_id,
            player_id: attacker_pid,
            orientation: target_ship.orientation,
            angular_velocity: Vec3::ZERO,
            cached_dt_s: 0.0,
            cached_dq: Quat::IDENTITY,
            x: target_ship.x,
            y: target_ship.y,
            z: target_ship.z,
            fired_at: Some(state.now),
            is_from_afar: false,
        });
        let mut events = Vec::new();
        let mut scratch = StepScratch::new();
        let mut cb = NoopCallbacks;
        detect_and_handle_collisions(&mut state, &mut rng, &mut events, &mut scratch, false, &mut cb);
        assert!(events.iter().any(|ev| matches!(
            ev,
            StepEvent::ShipBulletCollision { ship_id } if *ship_id == target_ship.id
        )));
    }
}

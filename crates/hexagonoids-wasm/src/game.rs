use std::cell::RefCell;
use std::slice;

use hexagonoids_core::constants::rock_value_for_size;
use hexagonoids_core::math::{unit_point_to_quat, Quat, Vec3};
use hexagonoids_core::rng::Rng;
use hexagonoids_core::state::{Bullet, BurstFuel, GameMode, GameState, Player, Rock, Ship};
use hexagonoids_core::step::{
    destroy_ship, has_next_round, kill_player, points_of, reseed, set_opponents, start_arena,
    start_next_game, start_next_round, start_overseer, start_player, start_with_countdown,
    step_with_callbacks, StepCallbacks, StepEvent, StepScratch,
};
use hexagonoids_core::vm::PlayerInputState;
use hexagonoids_core::world::World;

pub const FLAG_HOST_ROCK_ON_SCREEN: u32 = 1 << 0;
pub const FLAG_HOST_GET_REGEN_POS: u32 = 1 << 1;
pub const FLAG_HOST_VERIFY_COLLISION: u32 = 1 << 2;
pub const FLAG_EMIT_DETAIL_EVENTS: u32 = 1 << 3;

pub const HEADER_LEN: usize = 16;
pub const SHIP_STRIDE: usize = 14;
pub const ROCK_STRIDE: usize = 13;
pub const BULLET_STRIDE: usize = 14;
pub const PLAYER_STRIDE: usize = 15;
pub const EVENT_STRIDE: usize = 20;

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "env")]
extern "C" {
    fn host_is_rock_on_screen(handle: u32, x: f64, y: f64, z: f64) -> u32;
    fn host_get_regen_pos(handle: u32, player_id: u32, out_ptr: *mut f64) -> u32;
    fn host_verify_collision(handle: u32, kind: u32, a_id: u32, b_id: u32) -> u32;
}

#[cfg(not(target_arch = "wasm32"))]
#[inline]
unsafe fn host_is_rock_on_screen(_handle: u32, _x: f64, _y: f64, _z: f64) -> u32 {
    0
}

#[cfg(not(target_arch = "wasm32"))]
#[inline]
unsafe fn host_get_regen_pos(_handle: u32, _player_id: u32, _out_ptr: *mut f64) -> u32 {
    0
}

#[cfg(not(target_arch = "wasm32"))]
#[inline]
unsafe fn host_verify_collision(_handle: u32, _kind: u32, _a_id: u32, _b_id: u32) -> u32 {
    1
}

struct HostCallbacks {
    handle: u32,
    flags: u32,
}

impl StepCallbacks for HostCallbacks {
    #[inline]
    fn is_rock_on_screen(&mut self, x: f64, y: f64, z: f64) -> bool {
        if (self.flags & FLAG_HOST_ROCK_ON_SCREEN) == 0 {
            return false;
        }
        unsafe { host_is_rock_on_screen(self.handle, x, y, z) != 0 }
    }

    #[inline]
    fn get_regeneration_position(&mut self, player_id: u32) -> Option<Vec3> {
        if (self.flags & FLAG_HOST_GET_REGEN_POS) == 0 {
            return None;
        }
        let mut out = [0.0_f64; 3];
        let ok = unsafe { host_get_regen_pos(self.handle, player_id, out.as_mut_ptr()) };
        if ok != 0 {
            Some(Vec3::new(out[0], out[1], out[2]))
        } else {
            None
        }
    }

    #[inline]
    fn verify_collision(&mut self, kind: u8, a_id: u32, b_id: u32) -> bool {
        if (self.flags & FLAG_HOST_VERIFY_COLLISION) == 0 {
            return true;
        }
        unsafe { host_verify_collision(self.handle, kind as u32, a_id, b_id) != 0 }
    }

    #[inline]
    fn emit_detail_events(&self) -> bool {
        (self.flags & FLAG_EMIT_DETAIL_EVENTS) != 0
    }
}

struct LiveGame {
    state: GameState,
    rng: Rng,
    scratch: StepScratch,
    events: Vec<StepEvent>,
    inputs_scratch: Vec<(u32, PlayerInputState)>,
    flags: u32,
    header_buf: [f64; HEADER_LEN],
    ships_buf: Vec<f64>,
    rocks_buf: Vec<f64>,
    bullets_buf: Vec<f64>,
    players_buf: Vec<f64>,
    events_buf: Vec<f64>,
}

impl LiveGame {
    fn new(world_radius: f64, stretch: f64, seed: &str, flags: u32) -> Self {
        let mut world = World::new(world_radius);
        if stretch > 0.0 && stretch.is_finite() {
            world.stretch = stretch;
        }
        Self {
            state: GameState::new(world),
            rng: Rng::from_seed_str(seed),
            scratch: StepScratch::new(),
            events: Vec::with_capacity(32),
            inputs_scratch: Vec::with_capacity(16),
            flags,
            header_buf: [0.0; HEADER_LEN],
            ships_buf: Vec::with_capacity(16 * SHIP_STRIDE),
            rocks_buf: Vec::with_capacity(128 * ROCK_STRIDE),
            bullets_buf: Vec::with_capacity(64 * BULLET_STRIDE),
            players_buf: Vec::with_capacity(16 * PLAYER_STRIDE),
            events_buf: Vec::with_capacity(32 * EVENT_STRIDE),
        }
    }

    fn sync_buffers(&mut self) {
        let s = &self.state;
        self.header_buf[0] = s.now;
        self.header_buf[1] = match s.mode {
            GameMode::Arena => 0.0,
            GameMode::Overseer => 1.0,
        };
        self.header_buf[2] = s.started_at.unwrap_or(f64::NAN);
        self.header_buf[3] = s.round_started_at.unwrap_or(f64::NAN);
        self.header_buf[4] = s.ended_at.unwrap_or(f64::NAN);
        self.header_buf[5] = s.next_round_at.unwrap_or(f64::NAN);
        self.header_buf[6] = s.rounds.len() as f64;
        self.header_buf[7] = s.ships.len() as f64;
        self.header_buf[8] = s.rocks.len() as f64;
        self.header_buf[9] = s.bullets.len() as f64;
        self.header_buf[10] = s.players.len() as f64;
        self.header_buf[11] = self.events.len() as f64;
        self.header_buf[12] = if s.metered_fire { 1.0 } else { 0.0 };
        self.header_buf[13] = s.opponent_lives as f64;
        self.header_buf[14] = s.globe_rocks;
        self.header_buf[15] = if s.rock_supply { 1.0 } else { 0.0 };

        self.ships_buf.clear();
        self.ships_buf.reserve(s.ships.len() * SHIP_STRIDE);
        for sh in &s.ships {
            self.ships_buf.extend_from_slice(&[
                sh.id as f64,
                sh.player_id as f64,
                sh.x,
                sh.y,
                sh.z,
                sh.orientation.x,
                sh.orientation.y,
                sh.orientation.z,
                sh.orientation.w,
                sh.angular_velocity.x,
                sh.angular_velocity.y,
                sh.angular_velocity.z,
                sh.yaw,
                sh.fired_at.unwrap_or(f64::NAN),
            ]);
        }

        self.rocks_buf.clear();
        self.rocks_buf.reserve(s.rocks.len() * ROCK_STRIDE);
        for (i, r) in s.rocks.iter().enumerate() {
            self.rocks_buf.extend_from_slice(&[
                r.id as f64,
                r.size as f64,
                r.value as f64,
                s.rock_x[i],
                s.rock_y[i],
                s.rock_z[i],
                r.orientation.x,
                r.orientation.y,
                r.orientation.z,
                r.orientation.w,
                r.angular_velocity.x,
                r.angular_velocity.y,
                r.angular_velocity.z,
            ]);
        }

        self.bullets_buf.clear();
        self.bullets_buf.reserve(s.bullets.len() * BULLET_STRIDE);
        for bl in &s.bullets {
            self.bullets_buf.extend_from_slice(&[
                bl.id as f64,
                bl.player_id as f64,
                bl.x,
                bl.y,
                bl.z,
                bl.orientation.x,
                bl.orientation.y,
                bl.orientation.z,
                bl.orientation.w,
                bl.angular_velocity.x,
                bl.angular_velocity.y,
                bl.angular_velocity.z,
                bl.fired_at.unwrap_or(f64::NAN),
                if bl.is_from_afar { 1.0 } else { 0.0 },
            ]);
        }

        self.players_buf.clear();
        self.players_buf.reserve(s.players.len() * PLAYER_STRIDE);
        for p in &s.players {
            self.players_buf.extend_from_slice(&[
                p.id as f64,
                if p.is_opponent { 1.0 } else { 0.0 },
                if p.alive { 1.0 } else { 0.0 },
                p.score as f64,
                p.round_points as f64,
                p.lives as f64,
                p.burst,
                p.burst_shots as f64,
                p.fire_wait,
                p.burst_fuel as u8 as f64,
                p.ship_id.map(|id| id as f64).unwrap_or(f64::NAN),
                p.started_at.unwrap_or(f64::NAN),
                p.died_at.unwrap_or(f64::NAN),
                p.regenerated_at.unwrap_or(f64::NAN),
                points_of(s, p.id) as f64,
            ]);
        }

        self.events_buf.clear();
        self.events_buf.resize(self.events.len() * EVENT_STRIDE, 0.0);
        for (idx, ev) in self.events.iter().enumerate() {
            let base = idx * EVENT_STRIDE;
            let slot = &mut self.events_buf[base..base + EVENT_STRIDE];
            match *ev {
                StepEvent::ScoreChanged { player_id, points } => {
                    slot[0] = 0.0;
                    slot[1] = player_id as f64;
                    slot[2] = points as f64;
                }
                StepEvent::PlayerDied { player_id } => {
                    slot[0] = 1.0;
                    slot[1] = player_id as f64;
                }
                StepEvent::PlayerRegenerated { player_id } => {
                    slot[0] = 2.0;
                    slot[1] = player_id as f64;
                }
                StepEvent::ShipRockCollision { ship_id } => {
                    slot[0] = 3.0;
                    slot[1] = ship_id as f64;
                }
                StepEvent::ShipBulletCollision { ship_id } => {
                    slot[0] = 4.0;
                    slot[1] = ship_id as f64;
                }
                StepEvent::BulletRockCollision {
                    bullet_id,
                    rock_id,
                    rock_size,
                    bullet_x,
                    bullet_y,
                    bullet_z,
                    rock_x,
                    rock_y,
                    rock_z,
                    rock_orientation,
                } => {
                    slot[0] = 5.0;
                    slot[1] = bullet_id as f64;
                    slot[2] = rock_id as f64;
                    slot[3] = rock_size as f64;
                    slot[4] = bullet_x;
                    slot[5] = bullet_y;
                    slot[6] = bullet_z;
                    slot[7] = rock_x;
                    slot[8] = rock_y;
                    slot[9] = rock_z;
                    slot[10] = rock_orientation.x;
                    slot[11] = rock_orientation.y;
                    slot[12] = rock_orientation.z;
                    slot[13] = rock_orientation.w;
                }
                StepEvent::ShipRockCollisionDetail {
                    ship_id,
                    rock_id,
                    rock_size,
                    ship_x,
                    ship_y,
                    ship_z,
                    ship_orientation,
                    ship_yaw,
                    rock_x,
                    rock_y,
                    rock_z,
                    rock_orientation,
                } => {
                    slot[0] = 6.0;
                    slot[1] = ship_id as f64;
                    slot[2] = rock_id as f64;
                    slot[3] = rock_size as f64;
                    slot[4] = ship_x;
                    slot[5] = ship_y;
                    slot[6] = ship_z;
                    slot[7] = ship_orientation.x;
                    slot[8] = ship_orientation.y;
                    slot[9] = ship_orientation.z;
                    slot[10] = ship_orientation.w;
                    slot[11] = ship_yaw;
                    slot[12] = rock_x;
                    slot[13] = rock_y;
                    slot[14] = rock_z;
                    slot[15] = rock_orientation.x;
                    slot[16] = rock_orientation.y;
                    slot[17] = rock_orientation.z;
                    slot[18] = rock_orientation.w;
                }
                StepEvent::BulletShipCollisionDetail {
                    bullet_id,
                    ship_id,
                    bullet_x,
                    bullet_y,
                    bullet_z,
                    ship_x,
                    ship_y,
                    ship_z,
                    ship_orientation,
                    ship_yaw,
                } => {
                    slot[0] = 7.0;
                    slot[1] = bullet_id as f64;
                    slot[2] = ship_id as f64;
                    slot[3] = bullet_x;
                    slot[4] = bullet_y;
                    slot[5] = bullet_z;
                    slot[6] = ship_x;
                    slot[7] = ship_y;
                    slot[8] = ship_z;
                    slot[9] = ship_orientation.x;
                    slot[10] = ship_orientation.y;
                    slot[11] = ship_orientation.z;
                    slot[12] = ship_orientation.w;
                    slot[13] = ship_yaw;
                }
                StepEvent::ShipShipCollision {
                    ship_a_id,
                    ship_b_id,
                    ship_a_x,
                    ship_a_y,
                    ship_a_z,
                    ship_a_orientation,
                    ship_a_yaw,
                    ship_b_x,
                    ship_b_y,
                    ship_b_z,
                    ship_b_orientation,
                    ship_b_yaw,
                } => {
                    slot[0] = 8.0;
                    slot[1] = ship_a_id as f64;
                    slot[2] = ship_b_id as f64;
                    slot[3] = ship_a_x;
                    slot[4] = ship_a_y;
                    slot[5] = ship_a_z;
                    slot[6] = ship_a_orientation.x;
                    slot[7] = ship_a_orientation.y;
                    slot[8] = ship_a_orientation.z;
                    slot[9] = ship_a_orientation.w;
                    slot[10] = ship_a_yaw;
                    slot[11] = ship_b_x;
                    slot[12] = ship_b_y;
                    slot[13] = ship_b_z;
                    slot[14] = ship_b_orientation.x;
                    slot[15] = ship_b_orientation.y;
                    slot[16] = ship_b_orientation.z;
                    slot[17] = ship_b_orientation.w;
                    slot[18] = ship_b_yaw;
                }
                StepEvent::GameOver { player_id } => {
                    slot[0] = 9.0;
                    slot[1] = player_id as f64;
                }
            }
        }
    }
}

thread_local! {
    static GAMES: RefCell<Vec<Option<Box<LiveGame>>>> = const { RefCell::new(Vec::new()) };
}

fn with_game<R>(h: u32, f: impl FnOnce(&mut LiveGame) -> R) -> Option<R> {
    GAMES.with(|tbl| {
        let mut table = tbl.borrow_mut();
        let entry = table.get_mut(h as usize)?.as_mut()?;
        Some(f(entry))
    })
}

#[no_mangle]
pub extern "C" fn game_create(
    world_radius: f64,
    stretch: f64,
    seed_ptr: *const u8,
    seed_len: usize,
    flags: u32,
) -> u32 {
    let seed = if seed_ptr.is_null() || seed_len == 0 {
        "default-seed"
    } else {
        let bytes = unsafe { slice::from_raw_parts(seed_ptr, seed_len) };
        std::str::from_utf8(bytes).unwrap_or("default-seed")
    };
    let mut game = Box::new(LiveGame::new(world_radius, stretch, seed, flags));
    game.sync_buffers();
    GAMES.with(|tbl| {
        let mut table = tbl.borrow_mut();
        for (i, slot) in table.iter_mut().enumerate() {
            if slot.is_none() {
                *slot = Some(game);
                return i as u32;
            }
        }
        let idx = table.len() as u32;
        table.push(Some(game));
        idx
    })
}

#[no_mangle]
pub extern "C" fn game_destroy(h: u32) {
    GAMES.with(|tbl| {
        let mut table = tbl.borrow_mut();
        if let Some(slot) = table.get_mut(h as usize) {
            *slot = None;
        }
    });
}

#[no_mangle]
pub extern "C" fn game_start_arena(h: u32, opponents: u32, rocks: f64) {
    with_game(h, |g| {
        g.events.clear();
        start_arena(&mut g.state, opponents as usize, &mut g.rng, rocks);
        g.scratch.bands_valid = false;
        g.scratch.supply_dirty = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_start_overseer(h: u32, globe_rocks: f64, opponents: u32) {
    with_game(h, |g| {
        g.events.clear();
        start_overseer(&mut g.state, opponents as usize, &mut g.rng, globe_rocks);
        g.scratch.bands_valid = false;
        g.scratch.supply_dirty = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_opponents(h: u32, count: u32) {
    with_game(h, |g| {
        set_opponents(&mut g.state, count as usize);
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_start_player(h: u32, player_id: u32) {
    with_game(h, |g| {
        start_player(&mut g.state, player_id, &mut g.rng);
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_destroy_ship(h: u32, ship_id: u32) {
    with_game(h, |g| {
        destroy_ship(&mut g.state, ship_id);
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_start_next_round(h: u32, player_id: u32, x: f64, y: f64, z: f64) {
    with_game(h, |g| {
        start_next_round(&mut g.state, player_id, Vec3::new(x, y, z));
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_start_next_game(h: u32, player_id: u32, x: f64, y: f64, z: f64) {
    with_game(h, |g| {
        start_next_game(&mut g.state, player_id, Vec3::new(x, y, z));
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_start_with_countdown(h: u32, player_id: u32) {
    with_game(h, |g| {
        start_with_countdown(&mut g.state, player_id);
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_metered_fire(h: u32, enabled: u32) {
    with_game(h, |g| {
        g.state.metered_fire = enabled != 0;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_opponent_lives(h: u32, lives: u32) {
    with_game(h, |g| {
        g.state.opponent_lives = lives;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_rock_supply(h: u32, enabled: u32) {
    with_game(h, |g| {
        g.state.rock_supply = enabled != 0;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_globe_rocks(h: u32, rocks: f64) {
    with_game(h, |g| {
        g.state.globe_rocks = rocks;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_reseed(h: u32, seed_ptr: *const u8, seed_len: usize) {
    let seed = if seed_ptr.is_null() || seed_len == 0 {
        "default-seed"
    } else {
        let bytes = unsafe { slice::from_raw_parts(seed_ptr, seed_len) };
        std::str::from_utf8(bytes).unwrap_or("default-seed")
    };
    with_game(h, |g| {
        g.rng = Rng::from_seed_str(seed);
        g.events.clear();
        reseed(&mut g.state, &mut g.rng);
        g.scratch.bands_valid = false;
        g.scratch.supply_dirty = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_has_next_round(h: u32) -> u32 {
    with_game(h, |g| if has_next_round(&g.state) { 1 } else { 0 }).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn game_points_of(h: u32, player_id: u32) -> u32 {
    with_game(h, |g| points_of(&g.state, player_id)).unwrap_or(0)
}

/// Advance the game by one tick.
/// `inputs_ptr` points to `inputs_len` pairs of `[player_id: u32, key_mask: u32]`:
/// bit0=left, bit1=right, bit2=thrust, bit3=fire.
#[no_mangle]
pub extern "C" fn game_step(h: u32, inputs_ptr: *const u32, inputs_len: usize, dt_ms: f64) {
    with_game(h, |g| {
        g.inputs_scratch.clear();
        if !inputs_ptr.is_null() && inputs_len > 0 {
            let raw = unsafe { slice::from_raw_parts(inputs_ptr, inputs_len * 2) };
            for i in 0..inputs_len {
                let pid = raw[i * 2];
                let mask = raw[i * 2 + 1];
                g.inputs_scratch.push((
                    pid,
                    PlayerInputState {
                        left: (mask & 1) != 0,
                        right: (mask & 2) != 0,
                        thrust: (mask & 4) != 0,
                        fire: (mask & 8) != 0,
                    },
                ));
            }
        }
        let mut cb = HostCallbacks {
            handle: h,
            flags: g.flags,
        };
        step_with_callbacks(
            &mut g.state,
            &g.inputs_scratch,
            dt_ms,
            &mut g.rng,
            &mut g.events,
            &mut g.scratch,
            &mut cb,
        );
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_header_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.header_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_ships_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.ships_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_rocks_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.rocks_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_bullets_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.bullets_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_players_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.players_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_events_ptr(h: u32) -> *const f64 {
    with_game(h, |g| g.events_buf.as_ptr()).unwrap_or(std::ptr::null())
}

#[no_mangle]
pub extern "C" fn game_clone(h: u32) -> u32 {
    let cloned = with_game(h, |g| {
        let mut copy = Box::new(LiveGame {
            state: g.state.clone(),
            rng: g.rng.clone(),
            scratch: StepScratch::new(),
            events: Vec::with_capacity(32),
            inputs_scratch: Vec::with_capacity(16),
            flags: g.flags,
            header_buf: [0.0; HEADER_LEN],
            ships_buf: Vec::with_capacity(g.state.ships.len() * SHIP_STRIDE),
            rocks_buf: Vec::with_capacity(g.state.rocks.len() * ROCK_STRIDE),
            bullets_buf: Vec::with_capacity(g.state.bullets.len() * BULLET_STRIDE),
            players_buf: Vec::with_capacity(g.state.players.len() * PLAYER_STRIDE),
            events_buf: Vec::with_capacity(32 * EVENT_STRIDE),
        });
        copy.sync_buffers();
        copy
    });
    let Some(game) = cloned else {
        return u32::MAX;
    };
    GAMES.with(|tbl| {
        let mut table = tbl.borrow_mut();
        for (i, slot) in table.iter_mut().enumerate() {
            if slot.is_none() {
                *slot = Some(game);
                return i as u32;
            }
        }
        let idx = table.len() as u32;
        table.push(Some(game));
        idx
    })
}

#[no_mangle]
pub extern "C" fn game_spawn_rock_at(
    h: u32,
    x: f64,
    y: f64,
    z: f64,
    avx: f64,
    avy: f64,
    avz: f64,
    size: u32,
) -> u32 {
    with_game(h, |g| {
        let sz = size.min(2) as u8;
        let id = g.state.alloc_id();
        let orientation = unit_point_to_quat(x, y, z);
        g.state.push_rock(
            Rock {
                id,
                orientation,
                angular_velocity: Vec3::new(avx, avy, avz),
                cached_dt_s: 0.0,
                cached_dq: Quat::IDENTITY,
                size: sz,
                value: rock_value_for_size(sz),
            },
            x,
            y,
            z,
        );
        g.scratch.bands_valid = false;
        g.sync_buffers();
        id
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn game_spawn_ship_at(
    h: u32,
    player_id: u32,
    x: f64,
    y: f64,
    z: f64,
    qx: f64,
    qy: f64,
    qz: f64,
    qw: f64,
    avx: f64,
    avy: f64,
    avz: f64,
) -> u32 {
    with_game(h, |g| {
        let id = g.state.alloc_id();
        g.state.ships.push(Ship {
            id,
            player_id,
            orientation: Quat::new(qx, qy, qz, qw),
            x,
            y,
            z,
            angular_velocity: Vec3::new(avx, avy, avz),
            yaw: 0.0,
            alive: true,
            fired_at: None,
        });
        if let Some(p) = g.state.find_player_mut(player_id) {
            p.ship_id = Some(id);
            p.alive = true;
        }
        g.sync_buffers();
        id
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn game_spawn_bullet_at(
    h: u32,
    player_id: u32,
    x: f64,
    y: f64,
    z: f64,
    qx: f64,
    qy: f64,
    qz: f64,
    qw: f64,
    avx: f64,
    avy: f64,
    avz: f64,
) -> u32 {
    with_game(h, |g| {
        let id = g.state.alloc_id();
        g.state.bullets.push(Bullet {
            id,
            player_id,
            orientation: Quat::new(qx, qy, qz, qw),
            x,
            y,
            z,
            angular_velocity: Vec3::new(avx, avy, avz),
            cached_dt_s: 0.0,
            cached_dq: Quat::IDENTITY,
            fired_at: Some(g.state.now),
            is_from_afar: false,
        });
        g.sync_buffers();
        id
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn game_clear_rocks(h: u32) {
    with_game(h, |g| {
        g.state.clear_rocks();
        g.scratch.bands_valid = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_clear_entities(h: u32) {
    with_game(h, |g| {
        g.state.clear_rocks();
        g.state.ships.clear();
        g.state.bullets.clear();
        g.state.players.clear();
        g.events.clear();
        g.scratch.bands_valid = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_ensure_player(h: u32, player_id: u32, is_opponent: u32) {
    with_game(h, |g| {
        if g.state.find_player(player_id).is_none() {
            let mut p = Player::new(player_id, is_opponent != 0);
            p.alive = true;
            p.started_at = Some(g.state.now);
            g.state.players.push(p);
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_remove_player(h: u32, player_id: u32) {
    with_game(h, |g| {
        if let Some(pos) = g.state.players.iter().position(|p| p.id == player_id) {
            g.state.players.remove(pos);
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_player_score(h: u32, player_id: u32, score: u32) {
    with_game(h, |g| {
        if let Some(p) = g.state.find_player_mut(player_id) {
            p.score = score;
            p.round_points = score;
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_player_lives(h: u32, player_id: u32, lives: f64) {
    with_game(h, |g| {
        if let Some(p) = g.state.find_player_mut(player_id) {
            p.lives = if lives.is_infinite() || lives >= 9e15 {
                i64::MAX
            } else if lives <= 0.0 || lives.is_nan() {
                0
            } else {
                lives as i64
            };
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_player_burst_fuel(h: u32, player_id: u32, fuel: u32) {
    with_game(h, |g| {
        if let Some(p) = g.state.find_player_mut(player_id) {
            p.burst_fuel = BurstFuel::from_u8(fuel as u8);
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_clear_player_regen(h: u32, player_id: u32) {
    with_game(h, |g| {
        if let Some(p) = g.state.find_player_mut(player_id) {
            p.regenerated_at = None;
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_ship_velocity(h: u32, ship_id: u32, avx: f64, avy: f64, avz: f64) {
    with_game(h, |g| {
        if let Some(s) = g.state.find_ship_mut(ship_id) {
            s.angular_velocity = Vec3::new(avx, avy, avz);
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_ship_yaw(h: u32, ship_id: u32, yaw: f64) {
    with_game(h, |g| {
        if let Some(s) = g.state.find_ship_mut(ship_id) {
            s.yaw = yaw;
        }
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_clear_bullets(h: u32) {
    with_game(h, |g| {
        g.state.bullets.clear();
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_kill_player(h: u32, player_id: u32) {
    with_game(h, |g| {
        kill_player(&mut g.state, player_id);
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_filter_rocks_near(h: u32, x: f64, y: f64, z: f64, min_dot: f64) {
    with_game(h, |g| {
        let mut i = 0;
        while i < g.state.rocks.len() {
            let dot = g.state.rock_x[i] * x + g.state.rock_y[i] * y + g.state.rock_z[i] * z;
            if dot <= min_dot {
                g.state.remove_rock(i);
            } else {
                i += 1;
            }
        }
        g.state.rock_supply = false;
        g.scratch.bands_valid = false;
        g.sync_buffers();
    });
}

#[no_mangle]
pub extern "C" fn game_set_mode(h: u32, mode: u32) {
    with_game(h, |g| {
        g.state.mode = if mode == 1 {
            GameMode::Overseer
        } else {
            GameMode::Arena
        };
        g.sync_buffers();
    });
}

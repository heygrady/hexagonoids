use crate::constants::*;
use crate::math::{Quat, Vec3};
use crate::world::{World, WorldThresholds};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GameMode {
    Arena,
    Overseer,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RoundScore {
    pub player_id: u32,
    pub score: u32,
    pub made: u32,
}

#[derive(Clone, Copy, Debug)]
pub struct Ship {
    pub id: u32,
    pub player_id: u32,
    pub orientation: Quat,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub angular_velocity: Vec3,
    pub yaw: f64,
    pub alive: bool,
    pub fired_at: Option<f64>,
}

#[derive(Clone, Copy, Debug)]
pub struct Rock {
    pub id: u32,
    pub orientation: Quat,
    pub angular_velocity: Vec3,
    pub cached_dt_s: f64,
    pub cached_dq: Quat,
    pub size: u8,
    pub value: u32,
}

#[derive(Clone, Copy, Debug)]
pub struct Bullet {
    pub id: u32,
    pub player_id: u32,
    pub orientation: Quat,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub angular_velocity: Vec3,
    pub cached_dt_s: f64,
    pub cached_dq: Quat,
    pub fired_at: Option<f64>,
    pub is_from_afar: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum BurstFuel {
    Both = 0,
    Rocks = 1,
    Ships = 2,
}

impl BurstFuel {
    #[inline]
    pub fn from_u8(v: u8) -> Self {
        match v {
            1 => Self::Rocks,
            2 => Self::Ships,
            _ => Self::Both,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Player {
    pub id: u32,
    pub is_opponent: bool,
    pub alive: bool,
    pub score: u32,
    pub round_points: u32,
    pub lives: i64,
    pub burst: f64,
    pub burst_shots: u32,
    pub fire_wait: f64,
    pub burst_fuel: BurstFuel,
    pub ship_id: Option<u32>,
    pub started_at: Option<f64>,
    pub died_at: Option<f64>,
    pub regenerated_at: Option<f64>,
    pub left_pressed_at: Option<f64>,
    pub right_pressed_at: Option<f64>,
    pub thrust_pressed_at: Option<f64>,
}

impl Player {
    pub fn new(id: u32, is_opponent: bool) -> Self {
        Self {
            id,
            is_opponent,
            alive: true,
            score: 0,
            round_points: 0,
            lives: PLAYER_STARTING_LIVES as i64,
            burst: 1.0,
            burst_shots: 0,
            fire_wait: FIRE_COOLDOWN,
            burst_fuel: BurstFuel::Both,
            ship_id: None,
            started_at: None,
            died_at: None,
            regenerated_at: None,
            left_pressed_at: None,
            right_pressed_at: None,
            thrust_pressed_at: None,
        }
    }
}

#[derive(Clone, Debug)]
pub struct GameState {
    pub world: World,
    pub thresh: WorldThresholds,
    pub mode: GameMode,
    pub ships: Vec<Ship>,
    pub rocks: Vec<Rock>,
    /// Structure-of-Arrays hot rock positions kept in lockstep with `rocks`
    /// for L1-dense, SIMD-friendly dot-product broad-phase scans.
    pub rock_x: Vec<f64>,
    pub rock_y: Vec<f64>,
    pub rock_z: Vec<f64>,
    pub bullets: Vec<Bullet>,
    pub players: Vec<Player>,
    pub now: f64,
    pub globe_rocks: f64,
    pub rock_growth: f64,
    pub rock_supply: bool,
    pub metered_fire: bool,
    pub opponent_lives: u32,
    pub rounds: Vec<Vec<RoundScore>>,
    pub started_at: Option<f64>,
    pub round_started_at: Option<f64>,
    pub ended_at: Option<f64>,
    pub next_round_at: Option<f64>,
    pub next_id: u32,
}

impl GameState {
    pub fn new(world: World) -> Self {
        Self {
            world,
            thresh: WorldThresholds::for_world(world),
            mode: GameMode::Arena,
            ships: Vec::with_capacity(16),
            rocks: Vec::with_capacity(128),
            rock_x: Vec::with_capacity(128),
            rock_y: Vec::with_capacity(128),
            rock_z: Vec::with_capacity(128),
            bullets: Vec::with_capacity(64),
            players: Vec::with_capacity(16),
            now: 0.0,
            globe_rocks: GLOBE_ROCKS,
            rock_growth: 0.0,
            rock_supply: true,
            metered_fire: false,
            opponent_lives: (PLAYER_STARTING_LIVES + 1) as u32,
            rounds: Vec::new(),
            started_at: None,
            round_started_at: None,
            ended_at: None,
            next_round_at: None,
            next_id: 0,
        }
    }

    /// Overwrite `self` with `src`, reusing all existing `Vec` heap allocations.
    #[inline]
    pub fn copy_from(&mut self, src: &GameState) {
        self.world = src.world;
        self.thresh = src.thresh;
        self.mode = src.mode;
        self.ships.clear();
        self.ships.extend_from_slice(&src.ships);
        self.rocks.clear();
        self.rocks.extend_from_slice(&src.rocks);
        self.rock_x.clear();
        self.rock_x.extend_from_slice(&src.rock_x);
        self.rock_y.clear();
        self.rock_y.extend_from_slice(&src.rock_y);
        self.rock_z.clear();
        self.rock_z.extend_from_slice(&src.rock_z);
        self.bullets.clear();
        self.bullets.extend_from_slice(&src.bullets);
        self.players.clear();
        self.players.extend_from_slice(&src.players);
        self.now = src.now;
        self.globe_rocks = src.globe_rocks;
        self.rock_growth = src.rock_growth;
        self.rock_supply = src.rock_supply;
        self.metered_fire = src.metered_fire;
        self.opponent_lives = src.opponent_lives;
        self.rounds.clear();
        for round in &src.rounds {
            self.rounds.push(round.clone());
        }
        self.started_at = src.started_at;
        self.round_started_at = src.round_started_at;
        self.ended_at = src.ended_at;
        self.next_round_at = src.next_round_at;
        self.next_id = src.next_id;
    }

    #[inline]
    pub fn clear_rocks(&mut self) {
        self.rocks.clear();
        self.rock_x.clear();
        self.rock_y.clear();
        self.rock_z.clear();
    }

    #[inline]
    pub fn push_rock(&mut self, rock: Rock, x: f64, y: f64, z: f64) {
        self.rocks.push(rock);
        self.rock_x.push(x);
        self.rock_y.push(y);
        self.rock_z.push(z);
    }

    #[inline]
    pub fn remove_rock(&mut self, idx: usize) -> Rock {
        self.rock_x.remove(idx);
        self.rock_y.remove(idx);
        self.rock_z.remove(idx);
        self.rocks.remove(idx)
    }

    #[inline]
    pub fn pop_rock(&mut self) -> Option<Rock> {
        self.rock_x.pop();
        self.rock_y.pop();
        self.rock_z.pop();
        self.rocks.pop()
    }

    #[inline]
    pub fn alloc_id(&mut self) -> u32 {
        let id = self.next_id;
        self.next_id += 1;
        id
    }

    #[inline]
    pub fn elapsed(&self, since: Option<f64>) -> f64 {
        match since {
            None => f64::INFINITY,
            Some(t) => self.now - t,
        }
    }

    #[inline]
    pub fn is_unseen(&self, player: &Player) -> bool {
        if !player.is_opponent && self.mode == GameMode::Overseer {
            return true;
        }
        if self.next_round_at.is_some() && !player.is_opponent {
            return true;
        }
        false
    }

    #[inline]
    pub fn can_be_hit(&self, ship: &Ship) -> bool {
        if !ship.alive {
            return false;
        }
        if let Some(player) = self.find_player(ship.player_id) {
            if self.is_unseen(player) {
                return false;
            }
            if let Some(returned_at) = player.regenerated_at {
                return self.now - returned_at >= SHIP_REGENERATION_GRACE_PERIOD;
            }
        }
        true
    }

    #[inline]
    pub fn find_player(&self, player_id: u32) -> Option<&Player> {
        self.players.iter().find(|p| p.id == player_id)
    }

    #[inline]
    pub fn find_player_mut(&mut self, player_id: u32) -> Option<&mut Player> {
        self.players.iter_mut().find(|p| p.id == player_id)
    }

    #[inline]
    pub fn find_ship(&self, ship_id: u32) -> Option<&Ship> {
        self.ships.iter().find(|s| s.id == ship_id)
    }

    #[inline]
    pub fn find_ship_mut(&mut self, ship_id: u32) -> Option<&mut Ship> {
        self.ships.iter_mut().find(|s| s.id == ship_id)
    }
}

pub const ROCK_BANDS: usize = 32;

/// Compact 32-band Y-latitude spatial index over unit-sphere rock positions.
///
/// By Archimedes' hat-box theorem, uniform `y ∈ [-1, 1]` strips have equal surface
/// area on the unit sphere, so rocks are evenly distributed with zero polar bunching.
/// For any dot-product threshold `cos(θ)`, `|Δy| <= sqrt(2 * (1 - cos(θ)))` is exact.
#[derive(Clone, Debug)]
pub struct RockBandIndex {
    pub starts: [u16; ROCK_BANDS + 1],
    pub write_pos: [u16; ROCK_BANDS],
    /// Original index in `state.rocks` (live coords read from `state.rock_x/y/z`).
    pub orig_idx: Vec<u16>,
    /// Rock size (`0..=2`).
    pub sizes: Vec<u8>,
    /// Accumulated upper bound on `|Δy|` of any rock since `build()`.
    pub drift: f64,
}

impl Default for RockBandIndex {
    fn default() -> Self {
        Self::new()
    }
}

impl RockBandIndex {
    pub fn new() -> Self {
        Self {
            starts: [0; ROCK_BANDS + 1],
            write_pos: [0; ROCK_BANDS],
            orig_idx: Vec::with_capacity(128),
            sizes: Vec::with_capacity(128),
            drift: f64::INFINITY,
        }
    }

    #[inline]
    pub fn band_of(y: f64) -> usize {
        let scaled = ((y + 1.0) * (ROCK_BANDS as f64 * 0.5)) as isize;
        scaled.clamp(0, (ROCK_BANDS - 1) as isize) as usize
    }

    #[inline]
    pub fn max_dy_for_dot(cos_thresh: f64) -> f64 {
        if cos_thresh <= -1.0 {
            2.0
        } else {
            (2.0 * (1.0 - cos_thresh)).max(0.0).sqrt() + 1e-9
        }
    }

    #[inline]
    pub fn band_range(y: f64, max_dy: f64) -> (usize, usize) {
        let lo = (((y - max_dy) + 1.0) * (ROCK_BANDS as f64 * 0.5)) as isize;
        let hi = (((y + max_dy) + 1.0) * (ROCK_BANDS as f64 * 0.5)) as isize;
        (
            lo.clamp(0, (ROCK_BANDS - 1) as isize) as usize,
            hi.clamp(0, (ROCK_BANDS - 1) as isize) as usize,
        )
    }

    pub fn build(&mut self, ry: &[f64], rocks: &[Rock]) {
        let n = rocks.len().min(ry.len());
        let mut counts = [0u16; ROCK_BANDS];
        for i in 0..n {
            counts[Self::band_of(ry[i])] += 1;
        }
        let mut sum = 0u16;
        for b in 0..ROCK_BANDS {
            self.starts[b] = sum;
            self.write_pos[b] = sum;
            sum += counts[b];
        }
        self.starts[ROCK_BANDS] = sum;

        if self.orig_idx.len() < n {
            self.orig_idx.resize(n, 0);
            self.sizes.resize(n, 0);
        }

        for i in 0..n {
            let b = Self::band_of(ry[i]);
            let dst = self.write_pos[b] as usize;
            self.write_pos[b] += 1;
            self.orig_idx[dst] = i as u16;
            self.sizes[dst] = rocks[i].size;
        }
        self.drift = 0.0;
    }
}

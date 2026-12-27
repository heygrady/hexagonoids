use crate::constants::*;
use crate::math::{Quat, Vec3};
use crate::world::{World, WorldThresholds};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GameMode {
    Arena,
    Overseer,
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
    pub x: f64,
    pub y: f64,
    pub z: f64,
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

#[derive(Clone, Copy, Debug)]
pub struct Player {
    pub id: u32,
    pub is_opponent: bool,
    pub alive: bool,
    pub score: u32,
    pub round_points: u32,
    pub lives: i64,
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
    pub bullets: Vec<Bullet>,
    pub players: Vec<Player>,
    pub now: f64,
    pub globe_rocks: f64,
    pub rock_growth: f64,
    pub rock_supply: bool,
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
            bullets: Vec::with_capacity(64),
            players: Vec::with_capacity(16),
            now: 0.0,
            globe_rocks: GLOBE_ROCKS,
            rock_growth: 0.0,
            rock_supply: true,
            started_at: None,
            round_started_at: None,
            ended_at: None,
            next_round_at: None,
            next_id: 0,
        }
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

use std::f64::consts::{FRAC_PI_2, PI};

use crate::constants::*;

#[derive(Clone, Copy, Debug)]
pub struct World {
    pub radius: f64,
    pub stretch: f64,
    pub surface: f64,
}

impl World {
    pub fn new(radius: f64) -> Self {
        let stretch = RADIUS / radius;
        let ratio = radius / RADIUS;
        Self {
            radius,
            stretch,
            surface: ratio * ratio,
        }
    }

    pub fn home() -> Self {
        Self::new(RADIUS)
    }

    #[inline]
    pub fn angle_on(self, angle: f64) -> f64 {
        (angle * self.stretch).min(PI)
    }

    #[inline]
    pub fn closeness_on(self, angle: f64) -> f64 {
        self.angle_on(angle).cos()
    }
}

/// All per-world cosine / dot thresholds computed once per `World` (zero trig in hot loops).
#[derive(Clone, Copy, Debug)]
pub struct WorldThresholds {
    pub bullet_rock: [f64; 3],
    pub ship_rock: [f64; 3],
    pub bullet_ship: f64,
    pub ship_ship: f64,
    pub gun_range: f64,
    pub rock_room: f64,
    pub safe_spawn_room: f64,
    pub start_room: f64,
    pub sight_rocks: f64,
    pub sight_ships: f64,
    pub pilot_rock_sight: f64,
    pub close_call_nearby: f64,
}

impl WorldThresholds {
    pub fn for_world(w: World) -> Self {
        let r = w.radius;
        let touches_rock = |size: f64| {
            [
                ((size + ROCK_SMALL_RADIUS) / r).cos(),
                ((size + ROCK_MEDIUM_RADIUS) / r).cos(),
                ((size + ROCK_LARGE_RADIUS) / r).cos(),
            ]
        };
        let touches_at = |dist: f64| 1.0 - (dist / r) * (dist / r) * 0.5;
        let sight_angle = BULLET_TRAVEL_DISTANCE * (16.0 / 9.0);

        Self {
            bullet_rock: touches_rock(BULLET_RADIUS),
            ship_rock: touches_rock(SHIP_RADIUS),
            bullet_ship: touches_at(BULLET_RADIUS + SHIP_RADIUS),
            ship_ship: touches_at(SHIP_RADIUS * 2.0),
            gun_range: w.closeness_on(ARENA_GUN_RANGE),
            rock_room: w.closeness_on(8.0 * DEG_TO_RAD),
            safe_spawn_room: w.closeness_on(SAFE_SPAWN_ROOM),
            start_room: w.closeness_on(20.0 * DEG_TO_RAD),
            sight_rocks: w.closeness_on(sight_angle),
            sight_ships: if w.stretch < 1.0 {
                w.closeness_on(FRAC_PI_2)
            } else {
                0.0
            },
            pilot_rock_sight: w.closeness_on(64.0 * DEG_TO_RAD),
            close_call_nearby: w.closeness_on(PI / 6.0),
        }
    }
}

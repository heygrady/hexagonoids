use std::f64::consts::PI;

use crate::constants::TWO_PI;
use crate::rng::Rng;

#[derive(Clone, Copy, Debug, Default)]
pub struct Vec3 {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct Quat {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub w: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct ShipAxes {
    pub forward_x: f64,
    pub forward_y: f64,
    pub forward_z: f64,
    pub right_x: f64,
    pub right_y: f64,
    pub right_z: f64,
}

impl Default for Quat {
    fn default() -> Self {
        Self::IDENTITY
    }
}

impl Vec3 {
    pub const ZERO: Self = Self {
        x: 0.0,
        y: 0.0,
        z: 0.0,
    };
    pub const UP: Self = Self {
        x: 0.0,
        y: 1.0,
        z: 0.0,
    };
    pub const RIGHT: Self = Self {
        x: 1.0,
        y: 0.0,
        z: 0.0,
    };
    pub const FORWARD: Self = Self {
        x: 0.0,
        y: 0.0,
        z: 1.0,
    };

    #[inline]
    pub const fn new(x: f64, y: f64, z: f64) -> Self {
        Self { x, y, z }
    }

    #[inline]
    pub fn length_sq(self) -> f64 {
        self.x * self.x + self.y * self.y + self.z * self.z
    }

    #[inline]
    pub fn length(self) -> f64 {
        self.length_sq().sqrt()
    }

    #[inline]
    pub fn scale(self, s: f64) -> Self {
        Self::new(self.x * s, self.y * s, self.z * s)
    }

    #[inline]
    pub fn add(self, o: Self) -> Self {
        Self::new(self.x + o.x, self.y + o.y, self.z + o.z)
    }

    #[inline]
    pub fn sub(self, o: Self) -> Self {
        Self::new(self.x - o.x, self.y - o.y, self.z - o.z)
    }

    #[inline]
    pub fn dot(self, o: Self) -> f64 {
        self.x * o.x + self.y * o.y + self.z * o.z
    }

    #[inline]
    pub fn cross(self, o: Self) -> Self {
        Self::new(
            self.y * o.z - self.z * o.y,
            self.z * o.x - self.x * o.z,
            self.x * o.y - self.y * o.x,
        )
    }

    #[inline]
    pub fn normalize(self) -> Self {
        let len = self.length();
        if len == 0.0 {
            self
        } else {
            self.scale(1.0 / len)
        }
    }

    #[inline]
    pub fn apply_quat(self, q: Quat) -> Self {
        let tx = 2.0 * (q.y * self.z - q.z * self.y);
        let ty = 2.0 * (q.z * self.x - q.x * self.z);
        let tz = 2.0 * (q.x * self.y - q.y * self.x);
        Self::new(
            self.x + q.w * tx + q.y * tz - q.z * ty,
            self.y + q.w * ty + q.z * tx - q.x * tz,
            self.z + q.w * tz + q.x * ty - q.y * tx,
        )
    }
}

impl Quat {
    pub const IDENTITY: Self = Self {
        x: 0.0,
        y: 0.0,
        z: 0.0,
        w: 1.0,
    };

    #[inline]
    pub const fn new(x: f64, y: f64, z: f64, w: f64) -> Self {
        Self { x, y, z, w }
    }

    #[inline]
    pub fn mul(self, q1: Self) -> Self {
        Self::new(
            self.x * q1.w + self.y * q1.z - self.z * q1.y + self.w * q1.x,
            -self.x * q1.z + self.y * q1.w + self.z * q1.x + self.w * q1.y,
            self.x * q1.y - self.y * q1.x + self.z * q1.w + self.w * q1.z,
            -self.x * q1.x - self.y * q1.y - self.z * q1.z + self.w * q1.w,
        )
    }

    #[inline]
    pub fn normalize(self) -> Self {
        let len = (self.x * self.x + self.y * self.y + self.z * self.z + self.w * self.w).sqrt();
        if len == 0.0 {
            self
        } else {
            let inv = 1.0 / len;
            Self::new(self.x * inv, self.y * inv, self.z * inv, self.w * inv)
        }
    }

    #[inline]
    pub fn from_axis_angle(axis: Vec3, angle: f64) -> Self {
        let half = angle * 0.5;
        let (s, c) = half.sin_cos();
        Self::new(axis.x * s, axis.y * s, axis.z * s, c)
    }

    #[inline]
    pub fn from_yaw_pitch_roll(yaw: f64, pitch: f64, roll: f64) -> Self {
        let (sr, cr) = (roll * 0.5).sin_cos();
        let (sp, cp) = (pitch * 0.5).sin_cos();
        let (sy, cy) = (yaw * 0.5).sin_cos();
        Self::new(
            cy * sp * cr + sy * cp * sr,
            sy * cp * cr - cy * sp * sr,
            cy * cp * sr - sy * sp * cr,
            cy * cp * cr + sy * sp * sr,
        )
    }
}

/// Matches `shipAxes.ts` `getShipAxes`.
#[inline]
pub fn get_ship_axes(q: Quat, yaw: f64) -> ShipAxes {
    let x2 = q.x + q.x;
    let y2 = q.y + q.y;
    let z2 = q.z + q.z;
    let xx = q.x * x2;
    let xy = q.x * y2;
    let xz = q.x * z2;
    let yy = q.y * y2;
    let yz = q.y * z2;
    let zz = q.z * z2;
    let wx = q.w * x2;
    let wy = q.w * y2;
    let wz = q.w * z2;

    let up_x = xy - wz;
    let up_y = 1.0 - xx - zz;
    let up_z = yz + wx;

    let local_x = xz + wy;
    let local_y = yz - wx;
    let local_z = 1.0 - xx - yy;

    let (sin_yaw, cos_yaw) = yaw.sin_cos();
    let cross_x = up_y * local_z - up_z * local_y;
    let cross_y = up_z * local_x - up_x * local_z;
    let cross_z = up_x * local_y - up_y * local_x;
    let dot = up_x * local_x + up_y * local_y + up_z * local_z;
    let one_minus_cos = 1.0 - cos_yaw;

    let forward_x = local_x * cos_yaw + cross_x * sin_yaw + up_x * dot * one_minus_cos;
    let forward_y = local_y * cos_yaw + cross_y * sin_yaw + up_y * dot * one_minus_cos;
    let forward_z = local_z * cos_yaw + cross_z * sin_yaw + up_z * dot * one_minus_cos;

    ShipAxes {
        forward_x,
        forward_y,
        forward_z,
        right_x: up_y * forward_z - up_z * forward_y,
        right_y: up_z * forward_x - up_x * forward_z,
        right_z: up_x * forward_y - up_y * forward_x,
    }
}

#[inline]
pub fn compute_delta_quat(omega: Vec3, dt_seconds: f64) -> Quat {
    let speed = omega.length();
    if speed < 0.00001 {
        return Quat::IDENTITY;
    }
    let half_angle = speed * dt_seconds * 0.5;
    let (sin_half, cos_half) = half_angle.sin_cos();
    let k = sin_half / speed;
    Quat::new(omega.x * k, omega.y * k, omega.z * k, cos_half)
}

#[inline]
pub fn apply_delta_quat_in_place(q: &mut Quat, dq: Quat) {
    let rx = dq.w * q.x + dq.x * q.w + dq.y * q.z - dq.z * q.y;
    let ry = dq.w * q.y - dq.x * q.z + dq.y * q.w + dq.z * q.x;
    let rz = dq.w * q.z + dq.x * q.y - dq.y * q.x + dq.z * q.w;
    let rw = dq.w * q.w - dq.x * q.x - dq.y * q.y - dq.z * q.z;

    let len_sq = rx * rx + ry * ry + rz * rz + rw * rw;
    if len_sq < 1e-10 {
        return;
    }
    let inv = if (len_sq - 1.0).abs() < 1e-4 {
        0.5 * (3.0 - len_sq)
    } else {
        1.0 / len_sq.sqrt()
    };
    q.x = rx * inv;
    q.y = ry * inv;
    q.z = rz * inv;
    q.w = rw * inv;
}

#[inline]
pub fn integrate_angular_velocity_in_place(q: &mut Quat, omega: Vec3, dt_seconds: f64) {
    let speed = omega.length();
    if speed < 0.00001 {
        return;
    }
    let dq = compute_delta_quat(omega, dt_seconds);
    apply_delta_quat_in_place(q, dq);
}

#[inline]
pub fn quat_to_unit_point(q: Quat) -> Vec3 {
    Vec3::new(
        2.0 * (q.x * q.y - q.z * q.w),
        1.0 - 2.0 * (q.x * q.x + q.z * q.z),
        2.0 * (q.y * q.z + q.x * q.w),
    )
}

#[inline]
pub fn heading_to_angular_velocity(position_quat: Quat, local_heading: f64, speed: f64) -> Vec3 {
    if speed < 0.00001 {
        return Vec3::ZERO;
    }
    let world_up = Vec3::UP.apply_quat(position_quat);
    let local_heading_rot = Quat::from_axis_angle(Vec3::UP, local_heading);
    let local_heading_3d = Vec3::FORWARD.apply_quat(local_heading_rot);
    let world_heading = local_heading_3d.apply_quat(position_quat);

    let axis = world_up.cross(world_heading);
    let axis_len = axis.length();
    if axis_len < 0.00001 {
        return Vec3::ZERO;
    }
    axis.scale(speed / axis_len)
}

pub fn unit_point_to_quat(x: f64, y: f64, z: f64) -> Quat {
    let mut position = Vec3::new(x, y, z);
    if position.length_sq() < 1e-7 {
        return Quat::IDENTITY;
    }
    position = position.normalize();

    let east_seed = Vec3::new(-position.z, 0.0, position.x);
    let east = if east_seed.length_sq() < 1e-7 {
        Vec3::FORWARD
    } else {
        east_seed.normalize()
    };

    let up = Vec3::UP;
    let axis = up.cross(position);
    let axis_len = axis.length();
    let up_aligned = if axis_len < 0.00001 {
        if position.y > 0.0 {
            Quat::IDENTITY
        } else {
            Quat::from_axis_angle(Vec3::RIGHT, PI)
        }
    } else {
        let norm_axis = axis.scale(1.0 / axis_len);
        let dot = up.dot(position).clamp(-1.0, 1.0);
        Quat::from_axis_angle(norm_axis, dot.acos())
    };

    let forward_after_up = Vec3::FORWARD.apply_quat(up_aligned).normalize();
    let cross = forward_after_up.cross(east);
    let signed_sin = position.dot(cross);
    let signed_cos = forward_after_up.dot(east);
    let twist = signed_sin.atan2(signed_cos);

    Quat::from_axis_angle(position, twist)
        .mul(up_aligned)
        .normalize()
}

/// Matches `maths/points.ts` `randomUnitPoint`.
#[inline]
pub fn random_unit_point(rng: &mut Rng) -> Vec3 {
    let y = rng.gen() * 2.0 - 1.0;
    let theta = rng.gen() * TWO_PI;
    let radial = (1.0 - y * y).max(0.0).sqrt();
    let (st, ct) = theta.sin_cos();
    Vec3::new(radial * ct, y, radial * st)
}

/// Matches `maths/points.ts` `pointAround`.
#[inline]
pub fn point_around(centre: Vec3, bearing: f64, distance: f64) -> Vec3 {
    let near_pole = centre.y.abs() > 0.95;
    let mut ax = if near_pole { 0.0 } else { centre.z };
    let mut ay = if near_pole { -centre.z } else { 0.0 };
    let mut az = if near_pole { centre.y } else { -centre.x };
    let length = (ax * ax + ay * ay + az * az).sqrt();
    ax /= length;
    ay /= length;
    az /= length;
    let bx = centre.y * az - centre.z * ay;
    let by = centre.z * ax - centre.x * az;
    let bz = centre.x * ay - centre.y * ax;

    let (sd, cd) = distance.sin_cos();
    let (sb, cb) = bearing.sin_cos();
    let along_a = sd * cb;
    let along_b = sd * sb;
    Vec3::new(
        centre.x * cd + ax * along_a + bx * along_b,
        centre.y * cd + ay * along_a + by * along_b,
        centre.z * cd + az * along_a + bz * along_b,
    )
}

/// Matches `maths/points.ts` `randomPointNear`.
#[inline]
pub fn random_point_near(centre: Vec3, distance: f64, rng: &mut Rng) -> Vec3 {
    let closeness = 1.0 - rng.gen() * (1.0 - distance.cos());
    let bearing = rng.gen() * TWO_PI;
    point_around(centre, bearing, closeness.acos())
}

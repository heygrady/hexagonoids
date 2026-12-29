use napi::bindgen_prelude::*;
use napi_derive::napi;
use rayon::prelude::*;

use hexagonoids_core::fly_together::{fly_together_packed, FlyTogetherOutput, GameMetrics, Hit};
use hexagonoids_core::vm::OwnedPackedPhenotype;

#[napi(object)]
pub struct JsPackedPhenotype {
    pub version: u32,
    pub node_count: u32,
    pub inputs: Int32Array,
    pub outputs: Int32Array,
    pub action_types: Uint8Array,
    pub action_node_or_from: Int32Array,
    pub action_to_or_activation: Int32Array,
    pub action_value: Float64Array,
    pub output_activation: i32,
}

#[napi(object)]
pub struct JsHit {
    pub what: String,
    pub points: u32,
    pub speed: f64,
}

impl From<Hit> for JsHit {
    fn from(h: Hit) -> Self {
        Self {
            what: if h.is_ship {
                "ship".to_string()
            } else {
                "rock".to_string()
            },
            points: h.points,
            speed: h.speed,
        }
    }
}

#[napi(object)]
pub struct JsGameMetrics {
    pub score: u32,
    pub deaths: u32,
    pub shots_fired: u32,
    pub hits: Vec<JsHit>,
    pub distance_traveled: f64,
    pub time_alive: f64,
    pub elapsed_ticks: u32,
    pub alive_frames: u32,
    pub time_moving: f64,
    pub thrust_frames: u32,
    pub fire_frames: u32,
    pub left_frames: u32,
    pub right_frames: u32,
}

impl From<GameMetrics> for JsGameMetrics {
    fn from(m: GameMetrics) -> Self {
        Self {
            score: m.score,
            deaths: m.deaths,
            shots_fired: m.shots_fired,
            hits: m.hits.into_iter().map(Into::into).collect(),
            distance_traveled: m.distance_traveled,
            time_alive: m.time_alive,
            elapsed_ticks: m.elapsed_ticks,
            alive_frames: m.alive_frames,
            time_moving: m.time_moving,
            thrust_frames: m.thrust_frames,
            fire_frames: m.fire_frames,
            left_frames: m.left_frames,
            right_frames: m.right_frames,
        }
    }
}

#[napi(object)]
pub struct JsFlyTogetherOutput {
    pub metrics: Vec<Vec<JsGameMetrics>>,
    pub close_call_shares: Vec<Option<f64>>,
    pub aim_shares: Vec<Option<f64>>,
}

impl From<FlyTogetherOutput> for JsFlyTogetherOutput {
    fn from(o: FlyTogetherOutput) -> Self {
        Self {
            metrics: o
                .metrics
                .into_iter()
                .map(|flights| flights.into_iter().map(Into::into).collect())
                .collect(),
            close_call_shares: o.close_call_shares,
            aim_shares: o.aim_shares,
        }
    }
}

fn to_owned(p: &JsPackedPhenotype) -> OwnedPackedPhenotype {
    OwnedPackedPhenotype {
        node_count: p.node_count as usize,
        inputs: p.inputs.as_ref().to_vec(),
        outputs: p.outputs.as_ref().to_vec(),
        action_types: p.action_types.as_ref().to_vec(),
        action_node_or_from: p.action_node_or_from.as_ref().to_vec(),
        action_to_or_activation: p.action_to_or_activation.as_ref().to_vec(),
        action_value: p.action_value.as_ref().to_vec(),
        output_activation: p.output_activation,
    }
}

#[napi]
#[allow(clippy::too_many_arguments)]
pub fn fly_together_native(
    phenotypes: Vec<JsPackedPhenotype>,
    flights: u32,
    seed: String,
    world_radius: f64,
    seats: u32,
    max_ticks: u32,
    dt_ms: f64,
    start_speed: f64,
    record_close_calls: bool,
    aim_mode: Option<u32>,
    globe_rocks: Option<f64>,
) -> JsFlyTogetherOutput {
    let owned: Vec<OwnedPackedPhenotype> = phenotypes.iter().map(to_owned).collect();
    fly_together_packed(
        &owned,
        flights as usize,
        &seed,
        world_radius,
        seats as usize,
        max_ticks,
        dt_ms,
        start_speed,
        record_close_calls,
        aim_mode.unwrap_or(0) as u8,
        globe_rocks,
    )
    .into()
}

/// Evaluate multiple groups of pilots in parallel across all CPU cores via Rayon.
#[napi]
#[allow(clippy::too_many_arguments)]
pub fn fly_together_batch_native(
    groups: Vec<Vec<JsPackedPhenotype>>,
    flights: u32,
    seeds: Vec<String>,
    world_radius: f64,
    seats: u32,
    max_ticks: u32,
    dt_ms: f64,
    start_speed: f64,
    record_close_calls: bool,
    aim_mode: Option<u32>,
    globe_rocks: Option<f64>,
) -> Vec<JsFlyTogetherOutput> {
    let owned_groups: Vec<Vec<OwnedPackedPhenotype>> = groups
        .iter()
        .map(|g| g.iter().map(to_owned).collect())
        .collect();
    let aim = aim_mode.unwrap_or(0) as u8;
    owned_groups
        .par_iter()
        .zip(seeds.par_iter())
        .map(|(g, seed)| {
            fly_together_packed(
                g,
                flights as usize,
                seed,
                world_radius,
                seats as usize,
                max_ticks,
                dt_ms,
                start_speed,
                record_close_calls,
                aim,
                globe_rocks,
            )
            .into()
        })
        .collect()
}

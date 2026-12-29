use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::sync::Arc;

use napi::bindgen_prelude::*;
use napi::{sys, Env, JsObject, NapiRaw, Result as NapiResult};
use napi_derive::napi;
use rayon::prelude::*;

use hexagonoids_core::dodging::{gets_away_with_scratch, hits_target_with_scratch, DodgingScratch};
use hexagonoids_core::fly_together::{
    finish_fly_together_sequential, simulate_fly_together_refs, FlyTogetherOutput, FlyTogetherSim,
    GameMetrics, Hit,
};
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
    pub recurrent_from: Option<Int32Array>,
    pub recurrent_to: Option<Int32Array>,
    pub recurrent_weights: Option<Float64Array>,
}

/// Compact hit payload using `&'static str` to avoid per-hit Rust `String` heap allocations.
pub struct JsHit {
    pub what: &'static str,
    pub points: u32,
    pub speed: f64,
}

impl From<Hit> for JsHit {
    #[inline]
    fn from(h: Hit) -> Self {
        Self {
            what: if h.is_ship { "ship" } else { "rock" },
            points: h.points,
            speed: h.speed,
        }
    }
}

impl ToNapiValue for JsHit {
    unsafe fn to_napi_value(env: sys::napi_env, val: Self) -> NapiResult<sys::napi_value> {
        let env_wrapper = Env::from_raw(env);
        let mut obj: JsObject = env_wrapper.create_object()?;
        obj.set_named_property("what", val.what)?;
        obj.set_named_property("points", val.points)?;
        obj.set_named_property("speed", val.speed)?;
        Ok(obj.raw())
    }
}

impl FromNapiValue for JsHit {
    unsafe fn from_napi_value(env: sys::napi_env, napi_val: sys::napi_value) -> NapiResult<Self> {
        let obj = JsObject::from_napi_value(env, napi_val)?;
        let what_str: String = obj.get_named_property("what")?;
        let what: &'static str = if what_str == "ship" { "ship" } else { "rock" };
        let points: u32 = obj.get_named_property("points")?;
        let speed: f64 = obj.get_named_property("speed")?;
        Ok(Self {
            what,
            points,
            speed,
        })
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

/// Borrowed content key for deduplicating identical shared opponent/HoF networks across groups
/// without allocating `Vec`s on cache hits.
struct PhenotypeKey<'a> {
    node_count: u32,
    output_activation: i32,
    inputs: &'a [i32],
    outputs: &'a [i32],
    action_types: &'a [u8],
    action_node_or_from: &'a [i32],
    action_to_or_activation: &'a [i32],
    action_value_bytes: &'a [u8],
    recurrent_from: &'a [i32],
    recurrent_to: &'a [i32],
    recurrent_weight_bytes: &'a [u8],
}

impl<'a> PhenotypeKey<'a> {
    #[inline]
    fn from_js(p: &'a JsPackedPhenotype) -> Self {
        let vals = p.action_value.as_ref();
        // SAFETY: f64 slice is plain initialized bytes; used solely for bitwise equality/hashing
        // so NaN/±0.0 are compared consistently without UB.
        let action_value_bytes = unsafe {
            std::slice::from_raw_parts(vals.as_ptr() as *const u8, std::mem::size_of_val(vals))
        };
        let rvals: &[f64] = p
            .recurrent_weights
            .as_ref()
            .map(|a| a.as_ref())
            .unwrap_or(&[]);
        let recurrent_weight_bytes = unsafe {
            std::slice::from_raw_parts(rvals.as_ptr() as *const u8, std::mem::size_of_val(rvals))
        };
        Self {
            node_count: p.node_count,
            output_activation: p.output_activation,
            inputs: p.inputs.as_ref(),
            outputs: p.outputs.as_ref(),
            action_types: p.action_types.as_ref(),
            action_node_or_from: p.action_node_or_from.as_ref(),
            action_to_or_activation: p.action_to_or_activation.as_ref(),
            action_value_bytes,
            recurrent_from: p.recurrent_from.as_ref().map(|a| a.as_ref()).unwrap_or(&[]),
            recurrent_to: p.recurrent_to.as_ref().map(|a| a.as_ref()).unwrap_or(&[]),
            recurrent_weight_bytes,
        }
    }
}

impl PartialEq for PhenotypeKey<'_> {
    #[inline]
    fn eq(&self, other: &Self) -> bool {
        self.node_count == other.node_count
            && self.output_activation == other.output_activation
            && self.inputs == other.inputs
            && self.outputs == other.outputs
            && self.action_types == other.action_types
            && self.action_node_or_from == other.action_node_or_from
            && self.action_to_or_activation == other.action_to_or_activation
            && self.action_value_bytes == other.action_value_bytes
            && self.recurrent_from == other.recurrent_from
            && self.recurrent_to == other.recurrent_to
            && self.recurrent_weight_bytes == other.recurrent_weight_bytes
    }
}

impl Eq for PhenotypeKey<'_> {}

impl Hash for PhenotypeKey<'_> {
    #[inline]
    fn hash<H: Hasher>(&self, state: &mut H) {
        self.node_count.hash(state);
        self.output_activation.hash(state);
        self.inputs.hash(state);
        self.outputs.hash(state);
        self.action_types.hash(state);
        self.action_node_or_from.hash(state);
        self.action_to_or_activation.hash(state);
        self.action_value_bytes.hash(state);
        self.recurrent_from.hash(state);
        self.recurrent_to.hash(state);
        self.recurrent_weight_bytes.hash(state);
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
        recurrent_from: p
            .recurrent_from
            .as_ref()
            .map(|a| a.as_ref().to_vec())
            .unwrap_or_default(),
        recurrent_to: p
            .recurrent_to
            .as_ref()
            .map(|a| a.as_ref().to_vec())
            .unwrap_or_default(),
        recurrent_weight: p
            .recurrent_weights
            .as_ref()
            .map(|a| a.as_ref().to_vec())
            .unwrap_or_default(),
    }
}

/// Evaluate close calls and aim moments in parallel across VMs using one `DodgingScratch` per worker.
fn finish_fly_together_parallel(mut sim: FlyTogetherSim) -> FlyTogetherOutput {
    let pilot_count = sim.vms.len();
    let world = sim.world;
    let dt_ms = sim.dt_ms;
    let aim_mode = sim.aim_mode;

    let close_call_shares = if sim.record_close_calls && !sim.close_calls.is_empty() {
        let calls = &sim.close_calls;
        let total = calls.len() as f64;
        sim.vms
            .par_iter_mut()
            .map_init(
                || DodgingScratch::for_world(world),
                |scratch, vm| {
                    let escaped: usize = calls
                        .iter()
                        .filter(|call| gets_away_with_scratch(vm, call, dt_ms, scratch))
                        .count();
                    Some(escaped as f64 / total)
                },
            )
            .collect()
    } else {
        vec![None; pilot_count]
    };

    let aim_shares = if aim_mode > 0 && !sim.aim_calls.is_empty() {
        let calls = &sim.aim_calls;
        let total = calls.len() as f64;
        sim.vms
            .par_iter_mut()
            .map_init(
                || DodgingScratch::for_world(world),
                |scratch, vm| {
                    let landed_hits: usize = calls
                        .iter()
                        .filter(|call| hits_target_with_scratch(vm, call, aim_mode, dt_ms, scratch))
                        .count();
                    Some(landed_hits as f64 / total)
                },
            )
            .collect()
    } else {
        vec![None; pilot_count]
    };

    FlyTogetherOutput {
        metrics: sim.metrics,
        close_call_shares,
        aim_shares,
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
    burst_fuel: Option<u32>,
) -> JsFlyTogetherOutput {
    let owned: Vec<OwnedPackedPhenotype> = phenotypes.iter().map(to_owned).collect();
    let refs: Vec<&OwnedPackedPhenotype> = owned.iter().collect();
    let sim = simulate_fly_together_refs(
        &refs,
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
        burst_fuel.unwrap_or(0) as u8,
    );
    finish_fly_together_parallel(sim).into()
}

/// Evaluate multiple groups of pilots in parallel across all CPU cores via Rayon.
/// Deduplicates shared opponent/HoF networks across groups via `Arc<OwnedPackedPhenotype>`
/// and parallelizes close-call/aim replay across VMs when `groups.len() < num_cpus`.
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
    burst_fuel: Option<u32>,
) -> Vec<JsFlyTogetherOutput> {
    let total_refs: usize = groups.iter().map(|g| g.len()).sum();
    let mut cache: HashMap<PhenotypeKey<'_>, Arc<OwnedPackedPhenotype>> =
        HashMap::with_capacity(total_refs);
    let owned_groups: Vec<Vec<Arc<OwnedPackedPhenotype>>> = groups
        .iter()
        .map(|g| {
            g.iter()
                .map(|p| {
                    let key = PhenotypeKey::from_js(p);
                    if let Some(existing) = cache.get(&key) {
                        Arc::clone(existing)
                    } else {
                        let arc = Arc::new(to_owned(p));
                        cache.insert(key, Arc::clone(&arc));
                        arc
                    }
                })
                .collect()
        })
        .collect();
    let aim = aim_mode.unwrap_or(0) as u8;
    let fuel = burst_fuel.unwrap_or(0) as u8;
    let par_replay = owned_groups.len() < rayon::current_num_threads();

    owned_groups
        .par_iter()
        .zip(seeds.par_iter())
        .map(|(g, seed)| {
            let refs: Vec<&OwnedPackedPhenotype> = g.iter().map(|arc| arc.as_ref()).collect();
            let sim = simulate_fly_together_refs(
                &refs,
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
                fuel,
            );
            let out = if par_replay {
                finish_fly_together_parallel(sim)
            } else {
                finish_fly_together_sequential(sim)
            };
            out.into()
        })
        .collect()
}

use std::f64::consts::PI;

use crate::constants::ACTIVATION_THRESHOLD;

pub const ACTION_LINK: u8 = 0;
pub const ACTION_ACTIVATION: u8 = 1;
pub const ACTIVATION_SOFTMAX: i32 = 11;

/// PackedPhenotype v1 — exact contract agreed with `@neat-evolution/executor`,
/// plus optional 1-tick recurrent links.
pub struct PackedPhenotype<'a> {
    pub node_count: usize,
    pub inputs: &'a [i32],
    pub outputs: &'a [i32],
    pub action_types: &'a [u8],
    pub action_node_or_from: &'a [i32],
    pub action_to_or_activation: &'a [i32],
    pub action_value: &'a [f64],
    pub output_activation: i32,
    pub recurrent_from: &'a [i32],
    pub recurrent_to: &'a [i32],
    pub recurrent_weight: &'a [f64],
}

/// Owned version of PackedPhenotype (for batch / multi-threaded evaluation).
#[derive(Clone, Debug)]
pub struct OwnedPackedPhenotype {
    pub node_count: usize,
    pub inputs: Vec<i32>,
    pub outputs: Vec<i32>,
    pub action_types: Vec<u8>,
    pub action_node_or_from: Vec<i32>,
    pub action_to_or_activation: Vec<i32>,
    pub action_value: Vec<f64>,
    pub output_activation: i32,
    pub recurrent_from: Vec<i32>,
    pub recurrent_to: Vec<i32>,
    pub recurrent_weight: Vec<f64>,
}

impl OwnedPackedPhenotype {
    #[inline]
    pub fn as_ref(&self) -> PackedPhenotype<'_> {
        PackedPhenotype {
            node_count: self.node_count,
            inputs: &self.inputs,
            outputs: &self.outputs,
            action_types: &self.action_types,
            action_node_or_from: &self.action_node_or_from,
            action_to_or_activation: &self.action_to_or_activation,
            action_value: &self.action_value,
            output_activation: self.output_activation,
            recurrent_from: &self.recurrent_from,
            recurrent_to: &self.recurrent_to,
            recurrent_weight: &self.recurrent_weight,
        }
    }
}

/// Exact frozen ActivationId 0..23 table matching `@neat-evolution/core` `Activation.ts`.
#[inline]
pub fn apply_activation(id: i32, x: f64) -> f64 {
    match id {
        0 | 1 => x, // None, Linear
        2 => {
            if x > 0.0 {
                1.0
            } else {
                0.0
            }
        } // Step
        3 => x.max(0.0), // ReLU
        4 => {
            if x > 0.0 {
                x
            } else {
                0.01 * x
            }
        } // LeakyReLU
        5 => {
            if x > 0.0 {
                x
            } else {
                x.exp_m1()
            }
        } // ELU
        6 => 1.0 / (1.0 + (-x).exp()), // Sigmoid
        7 => x / (1.0 + (-x).exp()), // Swish
        8 => {
            if x < -2.5 {
                0.0
            } else if x > 2.5 {
                1.0
            } else {
                0.2 * x + 0.5
            }
        } // HardSigmoid
        9 => x.tanh(), // Tanh
        10 => x.clamp(-1.0, 1.0), // HardTanh
        11 => x.exp(), // Softmax (unshifted per-node + post-pass)
        12 => (-2.5 * x * x).exp(), // Gaussian
        13 => 2.0 * ((-2.5 * x * x).exp_m1() + 0.5), // OffsetGaussian
        14 => 0.5 * x * (1.0 + ((2.0 / PI).sqrt() * (x + 0.044715 * x * x * x)).tanh()), // GELU
        15 => (2.0 * x).sin(), // Sine
        16 => (2.0 * x).cos(), // Cos
        17 => x * x, // Square
        18 => x.abs(), // Abs
        19 => x / (x.abs() + 1.0), // Softsign
        20 => x.exp(), // Exp
        21 => x.min(1.0).exp(), // ClippedExp
        22 => (1.0 + x.exp()).ln(), // Softplus
        23 => x * (1.0 + x.exp()).ln().tanh(), // Mish
        _ => x,
    }
}

/// Pre-validated compact VM instruction: either a contiguous run of LINK ops or a single ACTIVATION.
#[derive(Clone, Copy, Debug)]
enum CompiledOp {
    LinkRun { start: u32, end: u32 },
    Activation { node: u32, act_id: i32, bias: f64 },
}

/// Reusable scratch buffer + compiled plan for zero-allocation, bounds-check-free forward passes.
pub struct VmScratch {
    values: Vec<f64>,
    prev_values: Vec<f64>,
    ops: Vec<CompiledOp>,
    link_from: Vec<u32>,
    link_to: Vec<u32>,
    link_weight: Vec<f64>,
    recurrent_from: Vec<u32>,
    recurrent_to: Vec<u32>,
    recurrent_weight: Vec<f64>,
    valid_inputs: Vec<(u32, u32)>, // (dst_node, src_input_idx)
    valid_outputs: Vec<u32>,
    output_activation: i32,
    node_count: usize,
    compiled: bool,
}

impl VmScratch {
    pub fn new(node_count: usize) -> Self {
        Self {
            values: vec![0.0; node_count],
            prev_values: vec![0.0; node_count],
            ops: Vec::new(),
            link_from: Vec::new(),
            link_to: Vec::new(),
            link_weight: Vec::new(),
            recurrent_from: Vec::new(),
            recurrent_to: Vec::new(),
            recurrent_weight: Vec::new(),
            valid_inputs: Vec::new(),
            valid_outputs: Vec::new(),
            output_activation: -1,
            node_count,
            compiled: false,
        }
    }

    #[inline]
    pub fn reset(&mut self) {
        if !self.recurrent_from.is_empty() {
            self.prev_values[..self.node_count].fill(0.0);
        }
    }

    /// Compile and validate a `PackedPhenotype` once per episode so every tick runs without
    /// per-action bounds checks or op-type branching inside link runs.
    pub fn compile(&mut self, phenotype: &PackedPhenotype<'_>, max_input_len: usize) {
        self.node_count = phenotype.node_count;
        if self.values.len() < self.node_count {
            self.values.resize(self.node_count, 0.0);
        }
        if self.prev_values.len() < self.node_count {
            self.prev_values.resize(self.node_count, 0.0);
        }
        self.prev_values[..self.node_count].fill(0.0);
        self.ops.clear();
        self.link_from.clear();
        self.link_to.clear();
        self.link_weight.clear();
        self.recurrent_from.clear();
        self.recurrent_to.clear();
        self.recurrent_weight.clear();
        self.valid_inputs.clear();
        self.valid_outputs.clear();
        self.output_activation = phenotype.output_activation;

        let rec_len = phenotype
            .recurrent_from
            .len()
            .min(phenotype.recurrent_to.len())
            .min(phenotype.recurrent_weight.len());
        for i in 0..rec_len {
            let from = phenotype.recurrent_from[i];
            let to = phenotype.recurrent_to[i];
            if from >= 0
                && to >= 0
                && (from as usize) < self.node_count
                && (to as usize) < self.node_count
            {
                self.recurrent_from.push(from as u32);
                self.recurrent_to.push(to as u32);
                self.recurrent_weight.push(phenotype.recurrent_weight[i]);
            }
        }

        for (i, &input_idx) in phenotype.inputs.iter().enumerate() {
            if i < self.node_count && input_idx >= 0 && (input_idx as usize) < max_input_len {
                self.valid_inputs.push((i as u32, input_idx as u32));
            }
        }
        for &o in phenotype.outputs {
            if o >= 0 && (o as usize) < self.node_count {
                self.valid_outputs.push(o as u32);
            } else {
                self.valid_outputs.push(u32::MAX);
            }
        }

        let action_count = phenotype.action_types.len();
        let mut i = 0;
        while i < action_count {
            if phenotype.action_types[i] == ACTION_LINK {
                let run_start = self.link_from.len() as u32;
                while i < action_count && phenotype.action_types[i] == ACTION_LINK {
                    let from = phenotype.action_node_or_from[i];
                    let to = phenotype.action_to_or_activation[i];
                    if from >= 0
                        && to >= 0
                        && (from as usize) < self.node_count
                        && (to as usize) < self.node_count
                    {
                        self.link_from.push(from as u32);
                        self.link_to.push(to as u32);
                        self.link_weight.push(phenotype.action_value[i]);
                    }
                    i += 1;
                }
                let run_end = self.link_from.len() as u32;
                if run_end > run_start {
                    self.ops.push(CompiledOp::LinkRun {
                        start: run_start,
                        end: run_end,
                    });
                }
            } else {
                let node = phenotype.action_node_or_from[i];
                if node >= 0 && (node as usize) < self.node_count {
                    self.ops.push(CompiledOp::Activation {
                        node: node as u32,
                        act_id: phenotype.action_to_or_activation[i],
                        bias: phenotype.action_value[i],
                    });
                }
                i += 1;
            }
        }
        self.compiled = true;
    }

    #[inline]
    pub fn execute(&mut self, phenotype: &PackedPhenotype<'_>, input_vec: &[f64], out: &mut [f64]) {
        if !self.compiled {
            self.compile(phenotype, input_vec.len());
        }
        self.execute_compiled(input_vec, out);
    }

    #[inline]
    pub fn execute_compiled(&mut self, input_vec: &[f64], out: &mut [f64]) {
        let values = &mut self.values[..self.node_count];
        values.fill(0.0);

        // SAFETY: all indices validated against `node_count` and `input_vec.len()` in `compile()`.
        unsafe {
            let vptr = values.as_mut_ptr();
            let in_ptr = input_vec.as_ptr();
            for &(dst, src) in &self.valid_inputs {
                *vptr.add(dst as usize) = *in_ptr.add(src as usize);
            }

            if !self.recurrent_from.is_empty() {
                let prev_ptr = self.prev_values.as_ptr();
                for k in 0..self.recurrent_from.len() {
                    let from = *self.recurrent_from.get_unchecked(k) as usize;
                    let to = *self.recurrent_to.get_unchecked(k) as usize;
                    let w = *self.recurrent_weight.get_unchecked(k);
                    *vptr.add(to) += *prev_ptr.add(from) * w;
                }
            }

            let link_from = self.link_from.as_ptr();
            let link_to = self.link_to.as_ptr();
            let link_weight = self.link_weight.as_ptr();

            for &op in &self.ops {
                match op {
                    CompiledOp::LinkRun { start, end } => {
                        let mut k = start as usize;
                        let end = end as usize;
                        while k < end {
                            let from = *link_from.add(k) as usize;
                            let to = *link_to.add(k) as usize;
                            let w = *link_weight.add(k);
                            *vptr.add(to) += *vptr.add(from) * w;
                            k += 1;
                        }
                    }
                    CompiledOp::Activation { node, act_id, bias } => {
                        let n = node as usize;
                        let v = *vptr.add(n);
                        *vptr.add(n) = apply_activation(act_id, v + bias);
                    }
                }
            }
        }

        if !self.recurrent_from.is_empty() {
            self.prev_values[..self.node_count].copy_from_slice(values);
        }

        let out_len = out.len().min(self.valid_outputs.len());
        for i in 0..out_len {
            let o = self.valid_outputs[i];
            let v = if o != u32::MAX {
                unsafe { *values.get_unchecked(o as usize) }
            } else {
                0.0
            };
            out[i] = if v.is_finite() { v } else { 0.0 };
        }

        if self.output_activation == ACTIVATION_SOFTMAX {
            let mut sum = 0.0;
            for v in &out[..out_len] {
                sum += *v;
            }
            if sum != 0.0 {
                for v in &mut out[..out_len] {
                    *v /= sum;
                }
            }
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct PlayerInputState {
    pub left: bool,
    pub right: bool,
    pub thrust: bool,
    pub fire: bool,
}

/// Matches `decodeOutputs.ts`.
#[inline]
pub fn decode_outputs(outputs: &[f64]) -> PlayerInputState {
    let thrust_val = outputs.first().copied().unwrap_or(0.0);
    let fire_val = outputs.get(1).copied().unwrap_or(0.0);
    let left_val = outputs.get(2).copied().unwrap_or(0.0);
    let right_val = outputs.get(3).copied().unwrap_or(0.0);

    let left_active = left_val > ACTIVATION_THRESHOLD;
    let right_active = right_val > ACTIVATION_THRESHOLD;
    let (left, right) = if left_active && right_active {
        (left_val >= right_val, right_val > left_val)
    } else {
        (left_active, right_active)
    };

    PlayerInputState {
        thrust: thrust_val > ACTIVATION_THRESHOLD,
        fire: fire_val > ACTIVATION_THRESHOLD,
        left,
        right,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recurrent_edge_applies_previous_tick_and_resets() {
        // 1 input (node 0), 1 output (node 1) with identity activation.
        // Feedforward: node 0 -> node 1 (weight 1.0)
        // Recurrent: node 1 -> node 1 (weight 0.5, 1-tick self-loop)
        let phenotype = PackedPhenotype {
            node_count: 2,
            inputs: &[0],
            outputs: &[1],
            action_types: &[ACTION_LINK, ACTION_ACTIVATION],
            action_node_or_from: &[0, 1],
            action_to_or_activation: &[1, 1], // Linear activation id = 1
            action_value: &[1.0, 0.0],
            output_activation: 1,
            recurrent_from: &[1],
            recurrent_to: &[1],
            recurrent_weight: &[0.5],
        };

        let mut vm = VmScratch::new(2);
        vm.compile(&phenotype, 1);

        let mut out = [0.0; 1];

        // Tick 1: prev_values[1] = 0 -> out = 2.0
        vm.execute_compiled(&[2.0], &mut out);
        assert!((out[0] - 2.0).abs() < 1e-12, "tick 1 expected 2.0, got {}", out[0]);

        // Tick 2: prev_values[1] = 2.0 -> out = 2.0 + 0.5 * 2.0 = 3.0
        vm.execute_compiled(&[2.0], &mut out);
        assert!((out[0] - 3.0).abs() < 1e-12, "tick 2 expected 3.0, got {}", out[0]);

        // Tick 3: prev_values[1] = 3.0 -> out = 0.0 + 0.5 * 3.0 = 1.5
        vm.execute_compiled(&[0.0], &mut out);
        assert!((out[0] - 1.5).abs() < 1e-12, "tick 3 expected 1.5, got {}", out[0]);

        // After reset(), prev_values is cleared -> out = 2.0 again
        vm.reset();
        vm.execute_compiled(&[2.0], &mut out);
        assert!((out[0] - 2.0).abs() < 1e-12, "after reset expected 2.0, got {}", out[0]);
    }
}

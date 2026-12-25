// The same network as the library's executor makes, link by link into each node. Exact to the last bit (see fastcheck.mjs), and faster.
import { PhenotypeActionType } from '@neat-evolution/core'
/** raw: leave the inputs as they are. The library's NEAT puts them through the activation of the hidden nodes first. */
export const fastExecutor = (p, toFn, raw = false) => {
  const inputs = [...p.inputs],
    isInput = { has: (slot) => slot < inputs.length },
    into = new Map(),
    order = [],
    bent = []
  for (const a of p.actions)
    if (a[0] === PhenotypeActionType.Activation) {
      if (isInput.has(a[1])) {
        if (!raw && a[3] !== 'None') bent.push([a[1], a[2], toFn(a[3])])
      } else order.push([a[1], a[2], toFn(a[3]), into.get(a[1]) ?? []])
    } else {
      if (!into.has(a[2])) into.set(a[2], [])
      into.get(a[2]).push([a[1], a[3]])
    }
  const n = order.length,
    start = new Int32Array(n + 1),
    node = new Int32Array(n),
    bias = new Float64Array(n),
    fns = [],
    from = [],
    w = []
  order.forEach(([id, b, f, l], k) => {
    node[k] = id
    bias[k] = b
    fns.push(f)
    for (const [x, y] of l) {
      from.push(x)
      w.push(y)
    }
    start[k + 1] = from.length
  })
  const F = Int32Array.from(from),
    Wt = Float64Array.from(w),
    v = new Float64Array(p.length),
    ni = inputs.length,
    nb = bent.length,
    outs = [...p.outputs]
  return {
    forward: (input) => {
      for (let i = 0; i < ni; i++) v[i] = input[inputs[i]]
      for (let i = 0; i < nb; i++) {
        const [k, b, f] = bent[i]
        v[k] = f(v[k] + b)
      }
      for (let k = 0; k < n; k++) {
        let s = 0
        for (let j = start[k], e = start[k + 1]; j < e; j++)
          s += v[F[j]] * Wt[j]
        v[node[k]] = fns[k](s + bias[k])
      }
      const o = [0, 0, 0, 0]
      for (let i = 0; i < o.length; i++) {
        const x = v[outs[i]]
        o[i] = Number.isFinite(x) ? x : 0
      }
      return o
    },
  }
}

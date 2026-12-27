// Makes a network smaller, and keeps what it does. The links that matter least go first. What such a link brought on average becomes a
// part of the bias of the node that it went to.

const mean = (numbers) =>
  numbers.reduce((sum, x) => sum + x, 0) / Math.max(1, numbers.length)

/** The part of the links that goes in one step. Then what is left is judged again. */
const STEP = 0.04

/** Links name a node by its number and its kind. */
const HIDDEN = 2 ** 32
const OUTPUT = 2 * HIDDEN
/** A node is its number and its bias, or only its number when it has none. */
const named = (nodes, kind) =>
  nodes.map((node) => {
    const [key, bias = 0] = Array.isArray(node) ? node : [node]
    return [kind + key, bias]
  })

/**
 * `network` is `factoryOptions` of a saved genome, and `moments` are lists of inputs from flights. Hidden nodes have tanh and each output
 * has its own sigmoid. Returns a copy with at most `most` links.
 */
export const trim = (network, moments, most) => {
  let links = network.links.map((link) => [...link])
  const nodes = named(network.hiddenNodes, HIDDEN)
  const ends = named(network.outputs, OUTPUT)
  const biases = new Map([...nodes, ...ends])
  const hidden = new Set(nodes.map(([key]) => key))
  const outputs = ends.map(([key]) => key)
  // Each node after all nodes that it hears.
  const order = []
  const seen = new Set()
  const heard = Map.groupBy(links, ([, to]) => to)
  const visit = (key) => {
    if (seen.has(key)) return
    seen.add(key)
    for (const [from] of heard.get(key) ?? []) if (hidden.has(from)) visit(from)
    order.push(key)
  }
  for (const key of [...hidden, ...outputs]) visit(key)

  while (links.length > most) {
    const into = Map.groupBy(links, ([, to]) => to)
    const values = moments.map((moment) => {
      const value = new Map(moment.map((x, i) => [i, x]))
      for (const key of order) {
        let sum = biases.get(key) ?? 0
        for (const [from, , weight] of into.get(key) ?? [])
          sum += (value.get(from) ?? 0) * weight
        value.set(key, hidden.has(key) ? Math.tanh(sum) : sum)
      }
      return value
    })
    const usual = new Map()
    for (const [from] of links)
      if (!usual.has(from))
        usual.set(from, mean(values.map((value) => value.get(from) ?? 0)))
    const effect = new Map(links.map((link) => [link, 0]))
    for (const value of values) {
      // How much each output moves with the sum of a node.
      for (const output of outputs) {
        const slope = new Map([[output, 1]])
        for (const key of order.toReversed()) {
          const own = slope.get(key)
          if (own === undefined) continue
          for (const link of into.get(key) ?? []) {
            const [from, , weight] = link
            const activation = value.get(from) ?? 0
            effect.set(
              link,
              effect.get(link) +
                Math.abs(own * weight * (activation - usual.get(from)))
            )
            if (hidden.has(from))
              slope.set(
                from,
                (slope.get(from) ?? 0) + own * weight * (1 - activation ** 2)
              )
          }
        }
      }
    }
    const count = Math.min(links.length - most, Math.ceil(links.length * STEP))
    const least = new Set(
      links.toSorted((a, b) => effect.get(a) - effect.get(b)).slice(0, count)
    )
    for (const [from, to, weight] of least)
      biases.set(to, biases.get(to) + weight * usual.get(from))
    links = links.filter((link) => !least.has(link))
  }
  const speaks = new Set(links.map(([from]) => from))
  return {
    ...network,
    links: links.filter(([, to]) => !hidden.has(to) || speaks.has(to)),
    hiddenNodes: [...hidden]
      .filter((key) => speaks.has(key))
      .map((key) => [key - HIDDEN, biases.get(key)]),
    outputs: outputs.map((key) => [key - OUTPUT, biases.get(key)]),
  }
}

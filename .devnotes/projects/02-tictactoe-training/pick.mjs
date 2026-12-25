// How good is the page's pick (best fitness ever) next to the last generation's best, and to the strongest agent in it?
import { readFileSync } from 'node:fs'
for (const file of process.argv.slice(2)) {
  const by = Map.groupBy(
    readFileSync(new URL(`./out/${file}.jsonl`, import.meta.url), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l)),
    (r) => r.name
  )
  const m = (x) =>
    ((100 * x.reduce((a, b) => a + b, 0)) / x.length).toFixed(1).padStart(5)
  console.log(
    `${file.padEnd(20)} | last pick | page's pick (from generation) worse in | rematch, worse in | strongest in last generation | rank agreement, range`
  )
  for (const [n, rs] of by) {
    const match = rs.flatMap((r) => r.rows.map((x) => x.match))
    console.log(
      `${n.padEnd(20)} | ${m(rs.map((r) => r.random))}% | ${m(rs.map((r) => r.site))}% (${(rs.reduce((a, r) => a + r.siteG, 0) / rs.length).toFixed(0)}) ${rs.filter((r) => r.site > r.random + 1e-9).length}/${rs.length} | ${rs[0].rematch === undefined ? '-' : m(rs.map((r) => r.rematch)) + '% ' + rs.filter((r) => r.rematch > r.random + 1e-9).length + '/' + rs.length} | ${m(rs.map((r) => r.strongest))}% | ${(match.reduce((a, b) => a + b, 0) / match.length).toFixed(2)} (${Math.min(...match).toFixed(2)} to ${Math.max(...match).toFixed(2)})`
    )
  }
}

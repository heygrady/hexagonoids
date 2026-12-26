/** Without an argument it lists the sessions, and with the number of one it describes that. */
import { readSessions, telemetryFolder } from '@heygrady/telemetry/node'

import { list, report } from './report.js'

const folder = telemetryFolder()
const sessions = readSessions(folder)
const [number] = process.argv.slice(2)

if (sessions.length === 0) {
  console.log(`No session has been recorded in ${folder}.`)
} else if (number === undefined) {
  console.log(`${list(sessions)}\n\nyarn telemetry 1 describes the newest one.`)
} else {
  const session = sessions.toReversed()[Number(number) - 1]
  if (session === undefined) {
    console.error(
      `There is no session ${number}. There are ${sessions.length}.`
    )
    process.exitCode = 1
  } else console.log(report(session))
}

# @heygrady/telemetry

Records what happens in an app while you try it out, and keeps it in small files on your own computer. An event is an
[OpenTelemetry](https://opentelemetry.io/docs/specs/otel/logs/) log record with a name. Private to this repo for now. It knows nothing of the
game, and will move to a repo of its own when a second project uses it.

| Import                       | For            | What it does                                                             |
| ---------------------------- | -------------- | ------------------------------------------------------------------------ |
| `@heygrady/telemetry`         | apps, packages | names events and records them. No dependencies, and nothing happens until something is plugged in |
| `@heygrady/telemetry/browser` | a page         | plugs OpenTelemetry in, and sends                                          |
| `@heygrady/telemetry/node`    | a server       | takes what pages send, keeps it in files, and reads them                   |

A site made with Astro needs only [@heygrady/astro-telemetry](../astro-telemetry), which connects the last two.

## Recording

```ts
import { defineEvent, record } from '@heygrady/telemetry'

const orderSent = defineEvent<{ items: number; price: number }>('shop.order')

record(orderSent, { items: 3, price: 12.5 })
```

`record` never throws and never waits. Its third argument is an attachment: something large, which gets a file of its own. The event
then says in `attachment` which one.

**Workers.** Give each worker the name `workerName()`, and call `recordToPage()` once in the worker. Its events go to the page, which sends
them. So OpenTelemetry is loaded once, and nothing gets lost in a worker when the page closes.

## Sending

`startTelemetry({ endpoint, headers, facts })` sends to `<endpoint>/v1/logs` every five seconds, and when the page is hidden or closed. The
facts are what is true for the whole session, such as the version of the app. It also records errors that nothing has caught, each message once.
In a browser that a program drives or that has no window it does nothing, unless you pass `recordsAutomation: true`.

- When a tab closes, the last events still arrive. When the whole browser is killed in the same moment, those of up to five seconds are missing.
- If the server is away, it tries again for some seconds and then drops those events. When 2,048 are waiting, new ones are dropped.
- It uses the official SDK and exporter. The SDK for logs is stable, but the exporter for OTLP over HTTP is still 0.x, so both are used in
  `src/browser.ts` only.

## Receiving

`createReceiver()` gives a request handler for any Node server. It resolves to `false` for a request that is not its own. `serveSite(folder, port)`
is a small server with that handler, for a finished build. From the command line: `node dist/esm/node/serve.js <folder> [port]`.

- **Only from here.** It takes requests from this computer, for `localhost`, from a page of the same server, of 2 MB at most. No file name comes
  from a page.
- **Where.** `.local/telemetry` in the main checkout of the repository, for all of its worktrees. `LOCAL_TELEMETRY_DIR` names another folder.
- **What.** For a session `<name>.jsonl`, JSON Lines of OTLP as the
  [file format of OpenTelemetry](https://opentelemetry.io/docs/specs/otel/protocol/file-exporter/) says. That format is still in development, so
  only `src/node/otlpFile.ts` knows it. Each full megabyte becomes `<name>.1.jsonl.gz`, and attachments are `<name>.2.json`.
- **How much.** At most 5 MB on the disk for a session, 50 MB for all, and 14 days. It cleans up when it starts and when a new session comes.

`readSessions(folder)` reads all of it back, as plain events.

## In production

It does nothing in production today. The standard is there so that it could: a service that takes OTLP needs only another `endpoint`. But a key
in the code of a page can be read by everybody, so a page must not send to such a service by itself. It would send to a small relay on your own server, which
adds the key.

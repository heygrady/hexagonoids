# @heygrady/hexagonoids-telemetry

What the game records about a play session, and a report that answers what one wants to know after it. How events are sent and kept is the
business of [@heygrady/telemetry](../telemetry). Private to this repo.

- [The events](docs/events.md): what each one means, and which question it answers
- `yarn telemetry` lists the sessions, and `yarn telemetry 1` describes the newest one. Run `yarn build:packages` first.

`yarn workspace @heygrady/hexagonoids-app dev` records by itself, but not the browsers of tests. For a finished build:

```sh
LOCAL_TELEMETRY=1 yarn build
yarn playtest apps/hexagonoids/dist 4331
```

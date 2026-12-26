# @heygrady/astro-telemetry

Connects [@heygrady/telemetry](../telemetry) to an Astro site: what the pages record is kept on your own computer. Private to this repo for now.

```js
// astro.config.js
import telemetry from '@heygrady/astro-telemetry'

export default defineConfig({ integrations: [telemetry()] })
```

|                                           | Pages record | Who keeps it                                      |
| ----------------------------------------- | ------------ | ------------------------------------------------- |
| `astro dev`                               | yes          | the dev server                                    |
| `astro dev` with `LOCAL_TELEMETRY=0`      | no           |                                                   |
| `astro build`                             | no           |                                                   |
| `astro build` with `LOCAL_TELEMETRY=1`    | yes          | [`serveSite`](../telemetry/README.md#receiving). `astro preview` keeps nothing |

It sets `import.meta.env.TELEMETRY`. Put what only records behind an `if` on it, and nothing of it is in a normal build. In JSX, Solid wraps a
condition in a function, and the bundler then keeps both sides. Choose between two components outside of JSX instead.

A browser that a program drives, or that has no window, records nothing. So the runs of tests do not mix with what people did. With
`LOCAL_TELEMETRY=all` those record as well, in the dev server and in a build.

A session says which commit it was, with a `+` if something was not committed. A build tool that keeps results has to know the variable, or it
gives you the build from before.

---
'@heygrady/telemetry': minor
'@heygrady/astro-telemetry': minor
'@heygrady/hexagonoids-telemetry': minor
'@heygrady/hexagonoids-app': minor
---

Local play sessions leave a record: generations, lessons, deaths, rounds, rocks and frames. `astro dev` keeps it on this
computer, and so does a build that was made with `LOCAL_TELEMETRY=1`. A normal build has nothing of it. A browser that a program drives
records nothing either, unless the variable is `all`.

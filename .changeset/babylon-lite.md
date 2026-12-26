---
'@heygrady/hexagonoids-app': minor
---

Draw the game with Babylon Lite in place of Babylon.js. The page downloads 223 kB of JavaScript, down from 603 kB, and a
frame takes half the work. The game needs a browser with WebGPU now, and says so in one that has none. During a pause
and out of view it draws nothing.

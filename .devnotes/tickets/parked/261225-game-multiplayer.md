---
title: Play in one arena with other people
status: parked
track: game
created: 2026-12-25
updated: 2026-12-25
---

Several people fly in the same world, each in their own browser. It builds on arena mode, which puts
several ships in one world first. There is no menu entry until it works.

Reopen: arena mode is on `main`, and it is fun against agents.

## Two ways to do it

| | A room on a server | Browser to browser (WebRTC) |
| --- | --- | --- |
| Who runs the game | a small server, with our own engine | the browser of the player who started it |
| When that player leaves or hides the tab | nothing happens | the game stops for everybody |
| Servers to run | one | one to introduce the players, and a relay for networks that block direct links |
| Delay | to the nearest data centre and back | often shorter, and none for the host |
| Lost packets | hold up the ones behind them | can be skipped |

**First choice: a room on a server,** as a Cloudflare Durable Object with WebSockets. All players of a
room reach the same object, so it can hold the one true game. The site can stay on Vercel.

## What the free plans allow, checked on 2026-12-25

- **Cloudflare Durable Objects:** 100,000 requests and 13,000 GB-s a day. Twenty messages from players count
  as one request, and messages to players are free. A room uses 0.125 GB, so the time limit is about 29
  hours of play a day, over all rooms. Five players who each send 5 key changes a second reach the request
  limit after about 22 hours. At 20 messages a second each it would be under 6, so send changes only.
- **Vercel Functions** can hold WebSockets, but on the free plan for 5 minutes at most, and players of one
  room can land on different machines. That needs a shared store as well.
- **Cloudflare's WebRTC relay:** its FAQ gives 1,000 GB a month free. Another page says that it is free only
  together with a second product. Check before using it.

## What makes it easier here

- The engine has no browser code, and takes the keys of each player by id.
- Rocks and bullets fly on fixed paths. A client needs them once, when they appear, not in every frame.

## Done when

- [ ] Two browsers on different networks play one game, joined by a link, and it feels good at 100 ms delay.
- [ ] A player who leaves, reloads or loses the network does not disturb the others.
- [ ] The cost of an hour of play is measured.

## Log

- 2026-12-25: the owner wants it scoped, not built. Filed and parked.

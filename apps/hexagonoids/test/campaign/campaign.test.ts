import { type Round, worldOf } from '@heygrady/hexagonoids-engine'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  afterGame,
  CAMPAIGN_KEY,
  campaignPoints,
  loadCampaign,
  newCampaign,
  nextWorld,
  orderByLeague,
  pilotsOn,
  saveCampaign,
} from '../../src/components/hexagonoids/campaign/campaign'
import {
  COLONY_IDS,
  type ColonyId,
} from '../../src/components/hexagonoids/worlds/colonies'

/** A round with these points for the player, and then for the pilots. */
const round = (...scores: number[]): Round =>
  scores.map((score, i) => ({
    playerId: i === 0 ? 'player-1' : `opponent-${i}`,
    score,
    made: score,
  }))
const WON = round(3000, 1000, 1950)
/** More than each pilot, but not more than all of them. */
const LOST = round(1000, 500, 500)

/** A league with 20 turns for each of these worlds. */
const league =
  (middles: Partial<Record<ColonyId, number>>, turns = 20) =>
  (world: ColonyId) => ({
    turns: middles[world] === undefined ? 0 : turns,
    middle: middles[world],
  })
const NOBODY = league({})

beforeEach(() => localStorage.clear())

describe('the order of the worlds', () => {
  it('is that of their orbits while nobody has been to the arena', () => {
    expect(newCampaign(NOBODY).order).toEqual(COLONY_IDS)
  })

  it('has the weakest first, and leaves worlds that are not measured where they are', () => {
    const before: ColonyId[] = ['pale', 'rust', 'haze', 'cinder', 'brim']
    const rowOf = league({ pale: 3000, haze: 2000, brim: 1000 })
    const after = ['brim', 'rust', 'haze', 'cinder', 'pale']
    expect(orderByLeague(before, rowOf)).toEqual(after)
  })

  it('does not change for a small difference, or for a few turns', () => {
    const before: ColonyId[] = ['pale', 'rust']
    const by = (middle: number, turns?: number) =>
      orderByLeague(before, league({ pale: middle, rust: 1000 }, turns))
    expect(by(1090)).toEqual(['pale', 'rust'])
    expect(by(1110)).toEqual(['rust', 'pale'])
    expect(by(5000, 19)).toEqual(['pale', 'rust'])
  })

  it('goes on from the order of the last campaign', () => {
    const before = COLONY_IDS.toReversed()
    expect(newCampaign(NOBODY, before).order).toEqual(before)
  })
})

it('has more pilots on a larger world, wherever it is in the order', () => {
  const counts = COLONY_IDS.map((id) => [id, pilotsOn(worldOf(id))])
  expect(Object.fromEntries(counts)).toEqual({
    ultima: 8,
    pale: 8,
    brim: 8,
    cinder: 9,
    amber: 9,
    rust: 9,
    haze: 10,
    deep: 10,
    halo: 10,
    magnus: 10,
  })
})

describe('a game on a world', () => {
  const start = newCampaign(NOBODY)

  it('opens the next world for two rounds of three', () => {
    const next = afterGame(start, [WON, LOST, WON])
    expect(nextWorld(start)).toBe('pale')
    expect(nextWorld(next)).toBe('rust')
    expect(next.won).toMatchObject([{ points: 7000, tries: 1 }])
  })

  it('is played again for fewer, and only the points of the last one count', () => {
    const lost = afterGame(start, [WON, LOST, LOST])
    expect(nextWorld(lost)).toBe('pale')
    const won = afterGame(lost, [WON, WON, WON])
    expect(won.won).toMatchObject([{ points: 9000, tries: 2 }])
    expect(won.lost).toBe(0)
  })

  it('ends the campaign on the tenth world', () => {
    let campaign = start
    for (let i = 0; i < 12; i++) {
      campaign = afterGame(campaign, [WON, WON, LOST])
    }
    expect(nextWorld(campaign)).toBeUndefined()
    expect(campaign.won).toHaveLength(10)
    expect(campaignPoints(campaign)).toBe(70_000)
  })
})

describe('the saved campaign', () => {
  it('goes on where the player was', () => {
    const campaign = afterGame(newCampaign(NOBODY), [WON, WON, WON])
    saveCampaign(campaign)
    expect(loadCampaign()).toEqual(campaign)
  })

  it('may be from the time when only the points of the player were kept', () => {
    const old = { order: COLONY_IDS, won: [{ points: 700, tries: 2 }], lost: 1 }
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(old))
    expect(loadCampaign()).toEqual(old)
  })

  it.each([
    ['nothing', null],
    ['damage', '{"order":['],
    ['worlds that are not there', '{"order":["home"],"won":[],"lost":0}'],
    [
      'more victories than worlds',
      JSON.stringify({
        order: COLONY_IDS,
        won: Array.from({ length: 11 }, () => ({ points: 1, tries: 1 })),
        lost: 0,
      }),
    ],
    [
      'points that are no number',
      JSON.stringify({ order: COLONY_IDS, won: [{ points: 'x' }], lost: 0 }),
    ],
  ])('is none for %s', (_name, saved) => {
    if (saved !== null) localStorage.setItem(CAMPAIGN_KEY, saved)
    expect(loadCampaign()).toBeUndefined()
  })
})

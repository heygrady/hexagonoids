import './gameResult.css'

import {
  type GameState,
  type Round,
  winnerOf,
} from '@heygrady/hexagonoids-engine'
import { type Component, For, Show } from 'solid-js'

import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { BackRow } from '../menu/BackRow'
import { useGameScreen } from '../menu/GameScreenProvider'
import { InitialsRows, type InitialsRowsProps } from '../menu/InitialsRows'
import { LastScore } from '../menu/LastScore'
import { MenuRow } from '../menu/MenuRow'
import { MenuScreen } from '../menu/MenuScreen'
import { VectorText } from '../menu/VectorText'
import { lookOf } from '../ship/lookOf'
import { ShipOutline } from '../ship/ShipOutline'

/** What one round says: the points of the player, and the best of the others. */
function resultOf({ players }: GameState, round: Round) {
  const isOwn = ({ playerId }: { playerId: string }) =>
    playerId === DEFAULT_PLAYER_ID
  const best = winnerOf(round.filter((each) => !isOwn(each)))
  return {
    own: round.find(isOwn)?.score ?? 0,
    best: best?.score ?? 0,
    look: lookOf(players.get(best?.playerId ?? '')),
  }
}

/**
 * The end of a game in the arena: its three rounds, and what they make together. The world goes on in the middle of the
 * screen. The points of everybody in the last round are on the scoreboard.
 */
export const GameResult: Component<InitialsRowsProps> = (props) => {
  const { state } = useEngine()
  const { screen, send } = useGameScreen()
  const results = state.rounds.map((round) => resultOf(state, round))

  return (
    <MenuScreen title="Your game" aside>
      <table class="game-result">
        <thead>
          <tr>
            <th scope="col">
              <span class="sr-only">Round</span>
            </th>
            <th scope="col">
              <span class="sr-only">You</span>
              <ShipOutline look="player" />
            </th>
            <th scope="col">
              <VectorText text="Best AI" />
            </th>
          </tr>
        </thead>
        <tbody>
          <For each={results}>
            {({ own, best, look }, round) => (
              <tr>
                <th scope="row">
                  <VectorText text={`Round ${round() + 1}`} />
                </th>
                <td>
                  <VectorText text={String(own)} tabular />
                </td>
                <td>
                  <div>
                    <ShipOutline look={look} />
                    <VectorText text={String(best)} tabular />
                  </div>
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <LastScore game="arena" />
      <Show
        when={screen().sub === 'initials'}
        fallback={
          <div class="game-menu-rows">
            <MenuRow
              label="Play again"
              onChoose={() => send({ type: 'start', game: 'arena' })}
            />
            <BackRow />
          </div>
        }
      >
        <InitialsRows onKeys={props.onKeys} />
      </Show>
    </MenuScreen>
  )
}

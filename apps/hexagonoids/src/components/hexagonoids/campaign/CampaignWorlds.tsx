import './campaignWorlds.css'

import { WORLDS } from '@heygrady/hexagonoids-engine'
import { type Component, For, untrack } from 'solid-js'

import { useGameScreen } from '../menu/GameScreenProvider'
import { VectorText } from '../menu/VectorText'

/** At the end of a campaign: all worlds in their order, with the points of the player and of all pilots there. */
export const CampaignWorlds: Component = () => {
  const { campaign } = useGameScreen()
  // Nothing changes it while this is on the screen.
  const { order, won } = untrack(campaign)
  const worlds = order.map((id, i) => ({ name: WORLDS[id].name, ...won[i] }))
  const half = Math.ceil(worlds.length / 2)

  return (
    <div class="campaign-worlds">
      <For each={[worlds.slice(0, half), worlds.slice(half)]}>
        {(worlds) => (
          <table>
            <thead>
              <tr>
                <td>
                  <span class="sr-only">World</span>
                </td>
                <th scope="col">
                  <VectorText text="You" />
                </th>
                <th scope="col">
                  <VectorText text="AI" />
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={worlds}>
                {({ name, points, theirs }) => (
                  <tr>
                    <th scope="row">
                      <VectorText text={name} />
                    </th>
                    <td>
                      <VectorText text={String(points ?? '-')} />
                    </td>
                    <td>
                      <VectorText text={String(theirs ?? '-')} />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        )}
      </For>
    </div>
  )
}

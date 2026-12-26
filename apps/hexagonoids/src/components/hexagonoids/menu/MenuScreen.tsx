import type { JSX } from '@solidjs/web'
import { type Component, onSettled, Show } from 'solid-js'

import { useInView } from '../canvas/GameCanvas'
import { focusFirstRow } from './menuFocus'
import { VectorText } from './VectorText'

export interface MenuScreenProps {
  title: string
  /** The name of the game is drawn larger than other titles. */
  large?: boolean
  /** Only screen readers get the title. */
  isTitleHidden?: boolean
  children: JSX.Element
}

/** One screen of the menu. It takes the focus when it opens in view. */
export const MenuScreen: Component<MenuScreenProps> = (props) => {
  let section: HTMLElement | undefined
  const inView = useInView()
  onSettled(() => {
    if (section !== undefined && inView()) focusFirstRow(section)
  })

  return (
    <section
      ref={(element) => {
        section = element
      }}
      class="game-menu-screen"
      aria-label={props.title}
    >
      <Show
        when={!props.isTitleHidden}
        fallback={<h2 class="sr-only">{props.title}</h2>}
      >
        <h2
          class={['game-menu-title', { 'game-menu-title-large': props.large }]}
        >
          <VectorText text={props.title} />
        </h2>
      </Show>
      {props.children}
    </section>
  )
}

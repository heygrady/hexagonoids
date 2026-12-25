import type { JSX } from '@solidjs/web'
import { type Component, onSettled } from 'solid-js'

import { useSceneStore } from '../../solid-babylon/hooks/useScene'
import { focusFirstRow } from './menuFocus'
import { VectorText } from './VectorText'

export interface MenuScreenProps {
  title: string
  /** The name of the game is drawn larger than other titles. */
  large?: boolean
  children: JSX.Element
}

/** One screen of the menu. It takes the focus when it opens in view. */
export const MenuScreen: Component<MenuScreenProps> = (props) => {
  let section: HTMLElement | undefined
  const [$scene] = useSceneStore()
  onSettled(() => {
    if (section !== undefined && $scene.get().running) focusFirstRow(section)
  })

  return (
    <section
      ref={(element) => {
        section = element
      }}
      class="game-menu-screen"
      aria-label={props.title}
    >
      <h2 class={['game-menu-title', { 'game-menu-title-large': props.large }]}>
        <VectorText text={props.title} />
      </h2>
      {props.children}
    </section>
  )
}

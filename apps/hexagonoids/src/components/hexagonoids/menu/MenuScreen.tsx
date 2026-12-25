import { type Component, createEffect, createSignal, type JSX } from 'solid-js'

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
  const [section, setSection] = createSignal<HTMLElement>()
  const [$scene] = useSceneStore()
  createEffect(() => {
    const opened = section()
    if (opened !== undefined && $scene.get().running) focusFirstRow(opened)
  })

  return (
    <section ref={setSection} class="game-menu-screen" aria-label={props.title}>
      <h2
        class="game-menu-title"
        classList={{ 'game-menu-title-large': props.large }}
      >
        <VectorText text={props.title} />
      </h2>
      {props.children}
    </section>
  )
}

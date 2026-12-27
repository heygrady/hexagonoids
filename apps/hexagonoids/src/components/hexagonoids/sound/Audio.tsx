import type { Component } from 'solid-js'

import { GameMusic } from '../music/GameMusic'
import Sounds from './Sounds'

/** What the first key press loads. */
const Audio: Component = () => (
  <>
    <Sounds />
    <GameMusic />
  </>
)

export default Audio

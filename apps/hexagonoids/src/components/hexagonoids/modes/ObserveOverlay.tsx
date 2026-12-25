import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import { type Component, createEffect, onCleanup } from 'solid-js'

import { useScene } from '../../solid-babylon/hooks/useScene'
import { getCommonMaterial } from '../common/commonMaterial'
import { updateText } from '../hud/createTextMesh'
import { useUI } from '../UI'
import { useAppMode } from './AppModeProvider'

export const ObserveOverlay: Component = () => {
  const scene = useScene()
  const engine = useGameState()
  const hudNode = useUI()
  const {
    appMode,
    observeTrainingGeneration,
    observeTrainingElapsedSeconds,
    observeRunningGeneration,
    observeRunningFitness,
    observeSummary,
  } = useAppMode()

  const trainingMaterial = getCommonMaterial(scene, {
    emissiveColor: new Color3(1, 0.9, 0.2),
  })
  const runningMaterial = getCommonMaterial(scene, {
    emissiveColor: Color3.White(),
  })
  const summaryMaterial = getCommonMaterial(scene, {
    emissiveColor: Color3.White(),
  })
  const summaryHintMaterial = getCommonMaterial(scene, {
    emissiveColor: new Color3(0.7, 0.7, 0.7),
  })

  const trainingOrigin = new TransformNode('observeTrainingText', scene)
  trainingOrigin.parent = hudNode
  trainingOrigin.position.set(0, 0, 0.22)
  trainingOrigin.setEnabled(false)

  const runningOrigin = new TransformNode('observeRunningText', scene)
  runningOrigin.parent = hudNode
  runningOrigin.position.set(0, 0, 0.34)
  runningOrigin.setEnabled(false)

  const summaryLine1Origin = new TransformNode('observeSummaryLine1', scene)
  summaryLine1Origin.parent = hudNode
  summaryLine1Origin.position.set(0, 0.02, 0.22)
  summaryLine1Origin.setEnabled(false)

  const summaryLine2Origin = new TransformNode('observeSummaryLine2', scene)
  summaryLine2Origin.parent = hudNode
  summaryLine2Origin.position.set(0, -0.08, 0.22)
  summaryLine2Origin.setEnabled(false)

  const hideNode = (origin: TransformNode) => {
    origin.setEnabled(false)
    origin.getChildMeshes().forEach((mesh) => {
      mesh.isVisible = false
    })
  }

  const showNode = (
    origin: TransformNode,
    scale: number,
    material: StandardMaterial
  ) => {
    origin.setEnabled(true)
    origin.getChildMeshes().forEach((mesh) => {
      mesh.scaling.setAll(scale)
      mesh.material = material
      mesh.isVisible = true
    })
  }

  createEffect(
    () => {
      if (appMode() !== 'observe') return {}

      const summary = observeSummary()
      if (summary != null && engine.state.endedAt == null) {
        return {
          summary: `Trained ${summary.generations} generations. Best fitness ${summary.bestFitness.toFixed(2)} at generation ${summary.bestGeneration}.`,
        }
      }

      const runningGeneration = observeRunningGeneration()
      if (runningGeneration != null) {
        return {
          running: `Generation ${runningGeneration}, Fitness ${(observeRunningFitness() ?? 0).toFixed(2)}`,
        }
      }

      return {
        training: `Training Generation ${observeTrainingGeneration()} for ${observeTrainingElapsedSeconds()}s`,
      }
    },
    ({ summary, running, training }) => {
      if (summary == null) {
        hideNode(summaryLine1Origin)
        hideNode(summaryLine2Origin)
      } else {
        updateText(summaryLine1Origin, summary)
        showNode(summaryLine1Origin, 0.042, summaryMaterial)
        updateText(
          summaryLine2Origin,
          'Space: Play | Shift+O: Observe | Shift+S: Spawn Debug'
        )
        showNode(summaryLine2Origin, 0.036, summaryHintMaterial)
      }

      if (running == null) {
        hideNode(runningOrigin)
      } else {
        updateText(runningOrigin, running)
        showNode(runningOrigin, 0.05, runningMaterial)
      }

      if (training == null) {
        hideNode(trainingOrigin)
      } else {
        updateText(trainingOrigin, training)
        showNode(trainingOrigin, 0.05, trainingMaterial)
      }
    }
  )

  onCleanup(() => {
    trainingOrigin.dispose(false, true)
    runningOrigin.dispose(false, true)
    summaryLine1Origin.dispose(false, true)
    summaryLine2Origin.dispose(false, true)
  })

  return null
}

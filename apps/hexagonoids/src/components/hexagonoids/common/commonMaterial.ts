import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import QuickLRU from 'quick-lru'

import { CELL_CACHE_SIZE } from '../constants'

export interface CommonMaterialOptions {
  alpha: number
  ambientColor: Color3
  diffuseColor: Color3
  emissiveColor: Color3
  specularColor: Color3
}

export const materialCache = new QuickLRU<string, StandardMaterial>({
  maxSize: CELL_CACHE_SIZE,
  onEviction: (key, _value) => {
    console.log('evicting material', key)
  },
})

export const COMMON_MATERIAL_KEY_PREFIX = 'commonMaterial'
let materialIdCounter = 0

export const getMaterialKey = (
  options?: Partial<CommonMaterialOptions>
): string => {
  let suffix = ''

  if (options != null) {
    if (options.alpha != null) {
      suffix += `_alpha_${Math.floor(options.alpha * 1000)}`
    }
    if (options.ambientColor != null) {
      suffix += `_ambient_${options.ambientColor.toHexString()}`
    }
    if (options.diffuseColor != null) {
      suffix += `_diffuse_${options.diffuseColor.toHexString()}`
    }
    if (options.emissiveColor != null) {
      suffix += `_emissive_${options.emissiveColor.toHexString()}`
    }
    if (options.specularColor != null) {
      suffix += `_specular_${options.specularColor.toHexString()}`
    }
  }

  return `${COMMON_MATERIAL_KEY_PREFIX}${suffix}`
}

/**
 * A material that everything with the same options shares. Without options it is the one of the ships, rocks,
 * bullets and digits: white, so that the lights alone give them colour.
 *
 * Never dispose of a mesh together with its material (`dispose(false, true)`). That takes the material from
 * every other mesh that has it.
 */
export const getCommonMaterial = (
  scene: Scene,
  options?: Partial<CommonMaterialOptions>
): StandardMaterial => {
  const key = getMaterialKey(options)
  if (materialCache.has(key)) {
    return materialCache.get(key) as StandardMaterial
  }

  materialIdCounter += 1
  const id = materialIdCounter

  // get the no-options material
  const commonMaterial = materialCache.get(COMMON_MATERIAL_KEY_PREFIX)

  // clone it or create if we must
  const material =
    commonMaterial != null
      ? commonMaterial.clone(`commonMaterial_${id}_${key}`)
      : new StandardMaterial(`commonMaterial_${id}_${key}`, scene)

  if (!materialCache.has(COMMON_MATERIAL_KEY_PREFIX)) {
    materialCache.set(
      COMMON_MATERIAL_KEY_PREFIX,
      material.clone(`commonMaterial_${id}_${COMMON_MATERIAL_KEY_PREFIX}`)
    )
  }

  if (options?.alpha != null) {
    material.alpha = options.alpha
  }

  if (options?.ambientColor != null) {
    material.ambientColor = options.ambientColor
  }

  material.diffuseColor = options?.diffuseColor ?? Color3.White()
  material.specularColor =
    options?.specularColor ??
    (options === undefined ? Color3.White() : Color3.Black())
  material.emissiveColor = options?.emissiveColor ?? Color3.Black()

  materialCache.set(key, material)

  material.onDisposeObservable.addOnce(() => {
    materialCache.delete(key)
  })

  return material
}

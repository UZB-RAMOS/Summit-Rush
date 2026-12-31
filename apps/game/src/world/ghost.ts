import { SURFACES } from '@sr/content'
import type { Track } from '@sr/sim'
import * as THREE from 'three'
import { ROAD } from './ground.ts'

/** Trassaning qayerida yo'lni suv bosgan: 2 metrga bitta nuqta. */
const WIDE = 4096
function flooded(track: Track): THREE.DataTexture {
  const data = new Uint8Array(WIDE * 4)
  for (let i = 0; i < WIDE; i++) data[i * 4] = SURFACES[track.surfaceAt((i + 0.5) * 2 - 200)].key === 'brine' ? 255 : 0
  const map = new THREE.DataTexture(data, WIDE, 1)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

/** Ko'zgudek ko'ldagi aks: jism yer ostida teskari turadi. Quruq tuz yo'lda aks ko'rinmaydi. */
export function ghostMaterial(track: Track, opacity: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.BackSide })
  m.stencilWrite = true
  m.stencilRef = 1
  m.stencilFunc = THREE.EqualStencilFunc
  const map = flooded(track)
  // Kamera yo'ldan necha metr balandda: nur suvga shu tekislikda tegadi.
  const eye = { value: 5.6 }
  m.onBeforeRender = (_r, _s, camera) => { eye.value = Math.max(0.6, camera.position.y - track.heightAt(camera.position.x + 6)) }
  m.addEventListener('dispose', () => map.dispose())
  m.onBeforeCompile = (s) => {
    s.uniforms.brine = { value: map }
    s.uniforms.eye = eye
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 place_ = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      place_ = instanceMatrix * place_;
      #endif
      vPlace = (modelMatrix * place_).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace; uniform sampler2D brine; uniform float eye;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 way = vPlace - cameraPosition; float deep = max(cameraPosition.y - vPlace.y, .01), k = clamp(eye / deep, 0., 1.);
        vec2 spot = cameraPosition.xz + way.xz * k; float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.6).toFixed(2)}, abs(spot.y));
        diffuseColor.a *= mix(1., texture2D(brine, vec2((spot.x + 200.) / ${(WIDE * 2).toFixed(1)}, .5)).r, road); if (diffuseColor.a < .01) discard; }`)
  }
  m.customProgramCacheKey = () => 'street-ghost'
  return m
}

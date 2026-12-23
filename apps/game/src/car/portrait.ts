/**
 * Garaj qatoridagi va saytdagi mashinalar shu yerda suratga olinadi. O'yin bu faylni yuklamaydi:
 * uni faqat `npm run portraits` va `npm run shots` brauzerda chaqiradi.
 */
import { CARS, type CarKey } from '@sr/content'
import * as THREE from 'three'
import { createCar, INSIDE } from '../carModel.ts'
import { studioEnvironment } from '../studio.ts'
import { StripLights } from './strips.ts'

/** Rasmdagi 1 metr, piksel. Hamma mashina bir masshtabda: pikap kupedan rostdan ham katta ko'rinadi. */
export const PX = 84
const OVER = 3 // yirik chizib kichraytiriladi: qirralar silliq chiqadi
const [W, H] = [6.4, 2.9]

/** px — 1 metr necha piksel; yaw, pitch — kamera burchagi. Sayt uchun kattarog'i olinadi (tools/shots.ts). */
export async function portrait(key: CarKey, { px = PX, yaw = 0.42, pitch = 0.13 } = {}): Promise<{ url: string; width: number; height: number }> {
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.25
  renderer.setSize(W * px * OVER, H * px * OVER, false)
  renderer.setClearColor(0, 0)
  const scene = new THREE.Scene()
  scene.environment = studioEnvironment(renderer)
  scene.environmentIntensity = 0.9
  const key1 = new THREE.DirectionalLight(0xf3f6ff, 1.5)
  key1.position.set(3, 9, 9)
  // Orqa yorug'lik tom va g'ildirak chetini qora fondan ajratib turadi.
  const rim = new THREE.DirectionalLight(0xbfd0e6, 1.1)
  rim.position.set(-4, 7, -8)
  scene.add(new THREE.HemisphereLight(0xc6cad2, 0x3a3632, 1.1), key1, rim)

  const lights = new StripLights()
  lights.set(0, [0, 6.2, 7.5], [10, 0, 0], [0, 0.42, -0.42], 1.3)
  lights.set(1, [0, 6.5, -17], [15, 0, 0], [0, 0.5, 0], 1)
  lights.set(2, [0.6, 8, -1.5], [7, 0, 0], [0, 0, 0.35], 1)
  lights.set(3, [3.4, 5.2, 0], [0, 0, 7], [0.2, 0, 0], 0.6)
  lights.upload()

  const car = createCar(key, CARS[key], lights, 1)
  const { front, rear } = CARS[key].axle
  for (const g of [car.front, car.frontHub]) g.position.x = front
  for (const g of [car.rear, car.rearHub]) g.position.x = rear
  car.headLamp.emissiveIntensity = 3
  car.tailLamp.emissiveIntensity = 1.7
  scene.add(car.root)

  const far = 26
  const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / far)), W / H, 1, 80)
  camera.position.set(Math.sin(yaw) * Math.cos(pitch) * far, Math.sin(pitch) * far + 0.45, Math.cos(yaw) * Math.cos(pitch) * far)
  camera.lookAt(0, 0.45, 0)
  camera.layers.enable(INSIDE)
  await renderer.compileAsync(scene, camera)
  renderer.render(scene, camera)

  const small = document.createElement('canvas')
  ;[small.width, small.height] = [W * px, H * px]
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, small.width, small.height)
  // Bo'sh chetlar kesiladi.
  const { data } = ctx.getImageData(0, 0, small.width, small.height)
  let [x0, y0, x1, y1] = [small.width, small.height, 0, 0]
  for (let i = 3, n = 0; i < data.length; i += 4, n++)
    if (data[i] > 8) {
      const [x, y] = [n % small.width, Math.floor(n / small.width)]
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
    }
  const out = document.createElement('canvas')
  ;[out.width, out.height] = [x1 - x0 + 1, y1 - y0 + 1]
  out.getContext('2d')!.drawImage(small, -x0, -y0)
  car.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  return { url: out.toDataURL('image/webp', 0.86), width: out.width, height: out.height }
}

import { TRACK_AFTER, TRACK_BEFORE, type Track } from '@sr/sim'
import * as THREE from 'three'
import { LAMP_GLSL, type StripLights } from './car/strips.ts'

const CHUNK = 100
export const ROAD = 3.1
const EDGE = ROAD + 0.16
/** Ko'ndalang qatorlar (z). */
const ROWS = [17, 12, 8, 5.2, 3.9, EDGE + 0.1, ROAD, 1.6, 0, -1.6, -ROAD, -EDGE - 0.1, -4.2, -6, -10, -17, -28, -46]
/** Studiya ustunlari oralig'i: harakat tezligi shulardan seziladi. */
const POST = 26

const C = {
  asphalt: new THREE.Color(0x15171a), soil: new THREE.Color(0x3b2413), floor: new THREE.Color(0x0b0b0c), cut: new THREE.Color(0x070707),
  white: new THREE.Color(1.9, 1.86, 1.78), amber: new THREE.Color(2.0, 0.92, 0.26),
}

const TUBE = new THREE.Color(1.6, 1.57, 1.5)
const SOFT = new THREE.Color(0.62, 0.61, 0.58)

function groundHeight(track: Track, x: number, z: number): number {
  const road = track.heightAt(x)
  const a = Math.abs(z)
  if (a <= ROAD) return road
  const d = a - ROAD
  if (z > 0) return road - 0.05 - d * 0.16 - d * d * 0.035
  // Orqada pol yo'l shaklidan asta tekis studiya poliga o'tadi.
  const smooth = (track.heightAt(x - 24) + track.heightAt(x - 10) + road + track.heightAt(x + 10) + track.heightAt(x + 24)) / 5
  const blend = Math.min(1, d / 24)
  return road * (1 - blend) + smooth * blend - Math.min(d, 3) * 0.08
}

export interface GroundUniforms {
  carReflection: { value: THREE.Texture | null }
  resolution: { value: THREE.Vector2 }
  mirrorOn: { value: number }
  car: { value: THREE.Vector3 }
  /** Chet chiroqlari yorqinligi: garajda matnni kesib o'tmasligi uchun pasayadi. */
  glow: { value: number }
}

/** Jilolangan pol: mashina aksi yumshatilib, chiroq chiziqlari esa hisoblab chiziladi. */
function groundMaterial(lights: StripLights, own: GroundUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.25 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lights.uniforms, own)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 floorLook; varying vec4 vLook; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = floorLook; vWorld = (modelMatrix * vec4(position, 1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vLook; varying vec3 vWorld; uniform sampler2D carReflection; uniform vec2 resolution; uniform float mirrorOn; uniform vec3 car; uniform float glow;
${LAMP_GLSL}
float fhash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <opaque_fragment>', `
  {
    float gloss = vLook.x;               // 1 — jilolangan asfalt, 0 — tuproq
    float az = abs(vWorld.z);
    float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.06).toFixed(2)}, az);
    // Plita choklari va yo'l o'rtasidagi chiziq.
    float px = fwidth(vWorld.x);
    float joint = abs(fract(vWorld.x / 6. + .5) - .5) * 6.;
    float seam = (1. - smoothstep(.012, .012 + px * 1.5, joint)) * min(1., .03 / max(px, .001)) * road * gloss;
    outgoingLight *= 1. - .6 * seam;
    float pz = fwidth(vWorld.z);
    float dash = (1. - smoothstep(.05, .05 + pz, az)) * step(fract(vWorld.x / 6.), .34) * gloss;
    outgoingLight = mix(outgoingLight, vec3(.2, .2, .195), dash * glow);
    // Tuproq donadorligi.
    float grit = fnoise(vWorld.xz * 5.) * .6 + fnoise(vWorld.xz * 17.) * .4;
    outgoingLight *= mix(.55 + .9 * grit, 1., max(gloss, 1. - road));
    // Chet chiroqlarining yo'lga tushgan nuri.
    vec3 led = vec3(vLook.yzw);
    float dz = az - ${EDGE.toFixed(2)};
    float spill = exp(-abs(dz) * 1.9) * .1 + exp(-abs(dz) * .55) * .022;
    outgoingLight += led * spill * glow * (.35 + .65 * road) * mix(1., .75, gloss);
    // Orqa panellar ostidagi xira yorug'lik: pol va devor chuqurligi ko'rinsin.
    outgoingLight += vec3(.030, .0305, .032) * exp(-abs(vWorld.z + 17.) * .16) * step(vWorld.z, 0.) * (.75 + .25 * cos(vWorld.x * .2856));
    // Studiya chiroqlarining yoyilgan aksi.
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 n = normalize(vec3(-dFdx(vWorld.y) / max(abs(dFdx(vWorld.x)), 1e-4) * sign(dFdx(vWorld.x)), 1., 0.));
    float fres = .04 + .96 * pow(1. - clamp(-dot(view, n), 0., 1.), 5.);
    vec2 hit = stripReflection(vWorld, mirrorRay(view, n), .5, 1.2);
    outgoingLight += vec3(1., .985, .96) * (hit.x * .5 + hit.y * .3) * fres * (gloss * road * .3 + .012);
    // Pol ostidagi ikkinchi kamera: uzoqlashgan sari xiralashgan mashina aksi.
    if (mirrorOn > 0. && road > 0.) {
      vec2 uv = gl_FragCoord.xy / resolution;
      float away = max(0., vWorld.z - .4);
      float radius = .0012 + .0045 * away * mix(2.2, 1., gloss);
      vec4 sum = vec4(0.);
      float turn = fhash(gl_FragCoord.xy) * 6.283;
      for (int i = 0; i < 9; i++) {
        float a = turn + float(i) * 2.39996;
        float r = radius * sqrt((float(i) + .5) / 9.);
        sum += texture2D(carReflection, uv + vec2(cos(a) * resolution.y / resolution.x, sin(a)) * r);
      }
      sum /= 9.;
      float fade = exp(-away * .55) * smoothstep(4.6, 2.2, abs(vWorld.x - car.x)) * mix(.07, .42, gloss) * road * mirrorOn;
      outgoingLight = outgoingLight * (1. - sum.a * fade * .8) + sum.rgb * fade;
    }
  }
  #include <opaque_fragment>`)
      .replace('void main() {', 'vec3 mirrorRay(vec3 v, vec3 n){ return v - 2. * dot(v, n) * n; }\nvoid main() {')
  }
  m.customProgramCacheKey = () => 'studio-floor'
  return m
}

/** Yorug' harfli qora taxta. */
function board(text: string, w: number, h: number, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.round((512 * h) / w)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0a0b0d'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = fg
  ctx.font = `600 ${Math.round(canvas.height * 0.6)}px Bahnschrift, "Roboto Condensed", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.54)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, fog: false }))
}

export class Terrain {
  readonly group = new THREE.Group()
  readonly uniforms: GroundUniforms = {
    carReflection: { value: null }, resolution: { value: new THREE.Vector2(1, 1) }, mirrorOn: { value: 0 }, car: { value: new THREE.Vector3() }, glow: { value: 1 },
  }
  private readonly start = new THREE.Group()
  private readonly chunks = new Map<number, THREE.Group>()
  private readonly ground: THREE.MeshStandardMaterial
  private readonly led = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
  private readonly tube = new THREE.MeshBasicMaterial({ color: TUBE, fog: false })
  private readonly metal = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.5, metalness: 0.6 })
  private readonly soft = new THREE.MeshBasicMaterial({ color: SOFT, fog: false })
  private readonly panel = new THREE.BoxGeometry(1, 1, 0.2)
  private readonly far = new THREE.MeshBasicMaterial({ color: 0x3b4046, fog: false })
  private readonly post = new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0)
  private readonly lamp = new THREE.BoxGeometry(0.05, 1, 0.03).translate(0, 0.5, 0)

  constructor(private readonly track: Track, lights: StripLights) {
    this.ground = groundMaterial(lights, this.uniforms)

    this.gate(0, 'START', '#f4f1ea', this.start)
    this.group.add(this.start)
    this.gate(track.length, 'MARRA', '#ff3b30')
    for (let d = 500; d < track.length; d += 500) {
      const sign = board(`${d} m`, 2, 0.62, '#f4f1ea')
      sign.position.set(d, track.heightAt(d) + 1.7, -4.4)
      const pole = new THREE.Mesh(this.post, this.metal)
      pole.scale.set(0.7, 1.6, 0.7)
      pole.position.set(d, track.heightAt(d) - 0.2, -4.46)
      this.group.add(sign, pole)
    }
  }

  dim(k: number): void {
    if (this.uniforms.glow.value === k) return
    this.uniforms.glow.value = k
    this.led.color.setScalar(k * k)
    this.tube.color.copy(TUBE).multiplyScalar(k * k)
    this.soft.color.copy(SOFT).multiplyScalar(k)
    this.start.visible = k > 0.5
  }

  /** Yorug' chiziqdan iborat darvoza. */
  private gate(x: number, text: string, color: string, into: THREE.Group = this.group): void {
    const y = this.track.heightAt(x)
    const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), fog: false })
    const bar = (w: number, h: number, dx: number, dy: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), light)
      b.position.set(x + dx, y + dy, -3.75)
      into.add(b)
    }
    bar(0.05, 4.5, -2.5, 2.25)
    bar(0.05, 4.5, 2.5, 2.25)
    bar(5.05, 0.05, 0, 4.5)
    const sign = board(text, 2.6, 0.72, color)
    sign.position.set(x, y + 3.95, -3.74)
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, ROAD * 2), new THREE.MeshBasicMaterial({ color: 0xb9b7b1 }))
    stripe.position.set(x, y + 0.008, 0)
    into.add(sign, stripe)
  }

  /** Mashina atrofidagi bo'laklarni yaratadi, uzoqdagilarni o'chiradi. */
  update(x: number): void {
    const now = Math.floor(x / CHUNK)
    for (let k = now - 1; k <= now + 2; k++)
      if (!this.chunks.has(k) && (k + 1) * CHUNK > -TRACK_BEFORE - 100 && k * CHUNK < this.track.length + TRACK_AFTER + 100) this.build(k)
    for (const [k, g] of this.chunks)
      if (k < now - 2 || k > now + 3) {
        this.group.remove(g)
        g.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose()
          else if (o instanceof THREE.Mesh) o.geometry.dispose()
        })
        this.chunks.delete(k)
      }
  }

  private build(k: number): void {
    const g = new THREE.Group()
    const from = k * CHUNK
    const land = new THREE.Mesh(this.landGeometry(from), this.ground)
    land.receiveShadow = true
    g.add(land, new THREE.Mesh(this.edgeGeometry(from), this.led))

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material, items: [number, number, number, number, number, number][]) => {
      if (!items.length) return
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      items.forEach(([x, y, z, sx, sy, sz], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))))
      mesh.computeBoundingSphere()
      g.add(mesh)
    }
    const posts: [number, number, number, number, number, number][] = []
    const lamps: typeof posts = []
    const distant: typeof posts = []
    for (let x = Math.ceil((from - POST / 2) / POST) * POST + POST / 2; x < from + CHUNK; x += POST) {
      const y = groundHeight(this.track, x, -8)
      posts.push([x, y - 0.5, -8, 1, 7.5, 1])
      lamps.push([x, y + 3.6, -7.92, 1, 3.2, 1])
    }
    // Uzoqdagi xira chiroqlar qatori: chuqurlik va harakat sezilsin.
    for (let x = Math.ceil(from / 17) * 17; x < from + CHUNK; x += 17) distant.push([x, groundHeight(this.track, x, -30) + 2.5, -30, 2.2, 6.5, 1])
    // Shift ostidagi uzun panellar: kuzovda aks etadigan chiziqlarning o'zi.
    const strips: typeof posts = []
    for (let x = Math.ceil(from / 22) * 22; x < from + CHUNK; x += 22) strips.push([x, groundHeight(this.track, x, -17) + 7.4, -17, 14, 0.16, 1])
    place(this.panel, this.soft, strips)
    place(this.post, this.metal, posts)
    place(this.lamp, this.tube, lamps)
    place(this.lamp, this.far, distant)
    this.group.add(g)
    this.chunks.set(k, g)
  }

  private landGeometry(from: number): THREE.BufferGeometry {
    const nx = CHUNK + 1
    const nz = ROWS.length
    const pos = new Float32Array(nx * nz * 3)
    const col = new Float32Array(nx * nz * 3)
    const look = new Float32Array(nx * nz * 4)
    const c = new THREE.Color()
    for (let i = 0; i < nx; i++) {
      const x = from + i
      const soil = this.track.surfaceAt(x) === 1
      const led = soil ? C.amber : C.white
      for (let j = 0; j < nz; j++) {
        const z = ROWS[j]
        const v = i * nz + j
        pos.set([x, groundHeight(this.track, x, z), z], v * 3)
        c.copy(Math.abs(z) <= ROAD ? (soil ? C.soil : C.asphalt) : z > 0 ? C.cut : C.floor)
        col.set([c.r, c.g, c.b], v * 3)
        look.set([soil ? 0 : 1, led.r, led.g, led.b], v * 4)
      }
    }
    const index: number[] = []
    for (let i = 0; i < nx - 1; i++)
      for (let j = 0; j < nz - 1; j++) {
        const a = i * nz + j
        index.push(a, a + nz, a + 1, a + 1, a + nz, a + nz + 1)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('floorLook', new THREE.BufferAttribute(look, 4))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }

  /** Yo'l chetidagi uzluksiz chiroq: oq — asfalt, sariq — tuproq. Yo'l shakli shundan o'qiladi. */
  private edgeGeometry(from: number): THREE.BufferGeometry {
    const pos: number[] = []
    const col: number[] = []
    const index: number[] = []
    for (const side of [1, -1]) {
      const base = pos.length / 3
      for (let i = 0; i <= CHUNK; i++) {
        const x = from + i
        const y = this.track.heightAt(x)
        const c = this.track.surfaceAt(x) === 1 ? C.amber : C.white
        const k = side > 0 ? 0.5 : 1
        // Kameraga qaragan yuz: tepa va old qirra.
        for (const [dy, dz] of [[-0.045, 0.05], [0.03, 0.05], [0.03, -0.05]]) {
          pos.push(x, y + dy, side * EDGE + dz)
          col.push(c.r * k, c.g * k, c.b * k)
        }
        if (i) for (const s of [0, 1]) {
          const a = base + (i - 1) * 3 + s
          index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(index)
    return g
  }
}

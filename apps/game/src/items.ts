import { UP, type Item, type ItemKind, type Track } from '@sr/sim'
import * as THREE from 'three'
import type { Stage } from './tape.ts'
import { built } from './world/blender.ts'

const MAX_COINS = 200
const MAX_GEMS = 8
const MAX_SPOTS = MAX_COINS + MAX_GEMS + 6
/** Chizilgan o'lchamga nisbatan kattalik: yo'lda uzoqdan ham ko'rinsin. */
const SIZE = { coin: 1.25, gem: 1.75 }
/** Tagidagi dog'ning yarim eni, metr. */
const SPOT: Record<ItemKind, number> = { coin: 0.38, gem: 0.85, fuel: 0.5 }
const GEM = new THREE.Color(0x7fe3ff)
const DARK = new THREE.Color(0x05070a)
const GLOW = new THREE.Color(0x35c8ff)
/** Yondan qaralganda va yo'l bo'ylab qaralganda buyumlar shuncha metr oldindan ko'rinadi. */
const AHEAD = { side: 60, along: 150 }
const BEHIND = 34
const COIN = { 1: new THREE.Color(0xf0b429), 5: new THREE.Color(0xff6a3d), 20: new THREE.Color(0xb48cff) } as Record<number, THREE.Color>

const extrude = (points: [number, number][], depth: number, bevel: number) => {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2)
}

/** Nuri ham o'z rangida bo'ladi. */
const ownLight = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n#endif')
  }
  return m
}

/** Yo'ldagi tanga, olmos va kanistrlar. Mashina yaqinidagilargina chiziladi. */
export class Items {
  readonly group = new THREE.Group()
  private readonly coins: THREE.InstancedMesh
  private readonly gems: THREE.InstancedMesh
  /** Tagidagi soya: buyum yerda turgani shundan bilinadi. Olmosniki o'z nurida. */
  private readonly spots: THREE.InstancedMesh
  private readonly cans: THREE.Group[] = []
  private readonly fly: { mesh: THREE.Mesh; t: number; x: number; y: number; z: number }[] = []
  private track: Track
  private clock = 0
  /** O'z nuri bor materiallar va ularning kunduzgi kuchi. */
  private readonly shining: [THREE.MeshStandardMaterial, number][] = []
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly v = new THREE.Vector3()
  private readonly size = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)

  constructor(track: Track) {
    this.track = track
    // Tanga: qalin gardish va ko'tarilgan halqa, tashqi yorug'liksiz ham ko'rinadi.
    const profile = [[0, 0.028], [0.13, 0.028], [0.145, 0.045], [0.175, 0.045], [0.185, 0.03], [0.185, -0.03], [0.175, -0.045], [0.145, -0.045], [0.13, -0.028], [0, -0.028]]
    const coin = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2)
    const gold = ownLight(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.42 }))
    this.coins = new THREE.InstancedMesh(coin, gold, MAX_COINS)
    this.coins.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.coins.setColorAt(0, COIN[1])
    this.coins.frustumCulled = false
    this.group.add(this.coins)
    // Olmos: qirralari tekis yaltiraydi, tangadan uch barobar katta va shakli boshqa.
    const cut = new THREE.LatheGeometry([[0, -0.34], [0.29, 0.06], [0.19, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 8).toNonIndexed()
    cut.computeVertexNormals()
    this.gems = new THREE.InstancedMesh(cut, new THREE.MeshStandardMaterial({ color: GEM, metalness: 0.35, roughness: 0.08, emissive: 0x2fb4ff, emissiveIntensity: 0.55, flatShading: true }), MAX_GEMS)
    this.gems.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.gems.frustumCulled = false
    this.group.add(this.gems)
    this.spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 at; varying vec3 tone; void main() { at = uv * 2. - 1.; tone = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 at; varying vec3 tone; void main() { float k = max(0., 1. - length(at)); gl_FragColor = vec4(tone, k * k * (3. - 2. * k) * .62); }',
    }), MAX_SPOTS)
    this.spots.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.spots.setColorAt(0, DARK)
    this.spots.frustumCulled = false
    this.group.add(this.spots)
    for (let i = 0; i < 6; i++) this.cans.push(this.can())
    this.group.add(...this.cans)
    this.group.traverse((o) => {
      const m = o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial)
      if (m && m.emissiveIntensity && m.emissive.getHex() && !this.shining.some(([had]) => had === m)) this.shining.push([m, m.emissiveIntensity])
    })
  }

  /** Tunda buyumlar o'z nuri bilan ko'rinadi: atrof yorug'i ularga yetmaydi. */
  light(day: number): void {
    for (const [m, power] of this.shining) m.emissiveIntensity = power * (1.75 - 0.75 * day)
  }

  private canPaint?: THREE.MeshStandardMaterial
  /** Qizil kanistr: dasta, qopqoq va X shaklidagi qirra. */
  private can(): THREE.Group {
    const g = new THREE.Group()
    const model = built('kanistr')
    if (model) {
      this.canPaint ??= ownLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.35 }))
      g.add(new THREE.Mesh(model, this.canPaint))
      return g
    }
    const red = new THREE.MeshStandardMaterial({ color: 0xe0201b, roughness: 0.42, metalness: 0.1, emissive: 0xe0201b, emissiveIntensity: 0.35 })
    const dark = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6 })
    const light = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5, emissive: 0xf4f1ea, emissiveIntensity: 0.4 })
    const add = (geometry: THREE.BufferGeometry, m: THREE.Material) => g.add(new THREE.Mesh(geometry, m))
    add(extrude([[-0.27, -0.36], [0.27, -0.36], [0.29, -0.33], [0.29, 0.2], [0.14, 0.34], [-0.27, 0.34], [-0.29, 0.31], [-0.29, -0.33]], 0.2, 0.025), red)
    add(new THREE.BoxGeometry(0.3, 0.05, 0.07).translate(-0.08, 0.45, 0), red)
    for (const x of [-0.21, 0.05]) add(new THREE.BoxGeometry(0.045, 0.1, 0.07).translate(x, 0.4, 0), red)
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 14).rotateZ(-0.75).translate(0.25, 0.33, 0), dark)
    for (const side of [-1, 1]) {
      for (const a of [-1, 1]) add(new THREE.BoxGeometry(0.56, 0.045, 0.012).rotateZ(a * 0.8).translate(-0.01, -0.06, side * 0.13), light)
    }
    return g
  }

  setTrack(track: Track): void {
    this.track = track
    for (const f of this.fly) f.mesh.removeFromParent()
    this.fly.length = 0
  }

  /** Olingan buyum yuqoriga uchib, so'nadi. */
  pop(kind: ItemKind, x: number, y: number, z: number, value: number): void {
    if (this.fly.length > 14) return
    const color = kind === 'fuel' ? new THREE.Color(0xe0201b) : kind === 'gem' ? GEM : COIN[value]
    const mesh = new THREE.Mesh(this.ringGeometry, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.6), transparent: true, depthWrite: false, fog: false }))
    this.group.add(mesh)
    this.fly.push({ mesh, t: 0, x, y, z })
  }
  private readonly ringGeometry = new THREE.TorusGeometry(0.2, 0.018, 6, 28)

  /** Buyum turgan yuza: ko'prikda bo'lsa — ko'prikniki. */
  private spot(i: number, item: Item): void {
    if (i >= MAX_SPOTS) return
    const ground = item.y - UP[item.kind]
    let slope = this.track.slopeAt(item.x)
    if (ground > this.track.heightAt(item.x) + 0.3)
      for (const list of [this.track.spans, this.track.decks]) for (const d of list) if (item.x > d.x0 && item.x < d.x1) slope = (d.y1 - d.y0) / (d.x1 - d.x0)
    this.q.setFromAxisAngle(this.across, Math.atan(slope))
    this.spots.setMatrixAt(i, this.m.compose(this.v.set(item.x, ground + 0.03, item.z ?? 0), this.q, this.size.setScalar(SPOT[item.kind])))
    this.spots.setColorAt(i, item.kind === 'gem' ? GLOW : DARK)
  }
  private readonly across = new THREE.Vector3(0, 0, 1)

  update(stage: Stage, x: number, dt: number, along: boolean): void {
    this.clock += dt
    const { items } = this.track
    let from = 0
    let to = items.length
    while (from < to) {
      const mid = (from + to) >> 1
      if (items[mid].x < x - BEHIND) from = mid + 1
      else to = mid
    }
    let coins = 0
    let cans = 0
    let gems = 0
    let spots = 0
    for (let i = from; i < items.length && items[i].x < x + (along ? AHEAD.along : AHEAD.side); i++) {
      const item = items[i]
      if (item.kind === 'coin') {
        if (stage.took(i) || coins >= MAX_COINS) continue
        this.spot(spots++, item)
        // Tangalar to'lqin bo'lib aylanadi.
        this.q.setFromAxisAngle(this.up, this.clock * 2.6 - item.x * 0.28)
        this.m.compose(this.v.set(item.x, item.y, item.z ?? 0), this.q, this.size.setScalar(SIZE.coin))
        this.coins.setMatrixAt(coins, this.m)
        this.coins.setColorAt(coins++, COIN[item.value])
      } else if (item.kind === 'gem') {
        if (stage.took(i) || gems >= MAX_GEMS) continue
        this.spot(spots++, item)
        this.q.setFromAxisAngle(this.up, this.clock * 1.7 + item.x)
        this.gems.setMatrixAt(gems++, this.m.compose(this.v.set(item.x, item.y + Math.sin(this.clock * 2.4 + item.x) * 0.05, item.z ?? 0), this.q, this.size.setScalar(SIZE.gem)))
      } else {
        if (stage.took(i) || cans >= this.cans.length) continue
        this.spot(spots++, item)
        const g = this.cans[cans++]
        g.position.set(item.x, item.y + Math.sin(this.clock * 2.2 + item.x) * 0.05, item.z ?? 0)
        g.rotation.y = Math.sin(this.clock * 1.1 + item.x) * 0.5
        g.visible = true
      }
    }
    this.spots.count = Math.min(spots, MAX_SPOTS)
    this.spots.instanceMatrix.needsUpdate = true
    this.spots.instanceColor!.needsUpdate = true
    this.coins.count = coins
    this.coins.instanceMatrix.needsUpdate = true
    this.coins.instanceColor!.needsUpdate = true
    this.gems.count = gems
    this.gems.instanceMatrix.needsUpdate = true
    for (let i = cans; i < this.cans.length; i++) this.cans[i].visible = false
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i]
      f.t += dt / 0.45
      if (f.t >= 1) {
        f.mesh.removeFromParent()
        ;(f.mesh.material as THREE.Material).dispose()
        this.fly.splice(i, 1)
        continue
      }
      f.mesh.position.set(f.x, f.y + f.t * 0.7, f.z + 0.9)
      f.mesh.scale.setScalar(1 + f.t * 2)
      ;(f.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - f.t) ** 2
    }
  }
}

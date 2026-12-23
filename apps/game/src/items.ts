import { BARREL, CRATE, LOG, RAMP, ROCK, type Item, type ItemKind, type Track } from '@sr/sim'
import * as THREE from 'three'
import type { Stage } from './tape.ts'

const MAX_COINS = 90
const AHEAD = 60
const BEHIND = 34
const COIN = { 5: new THREE.Color(0xf0b429), 25: new THREE.Color(0xff6a3d), 100: new THREE.Color(0x58d0ff) } as Record<number, THREE.Color>

const extrude = (points: [number, number][], depth: number, bevel: number) => {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2)
}

function stripes(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 32
  const x = c.getContext('2d')!
  x.fillStyle = '#e9b414'
  x.fillRect(0, 0, 256, 32)
  x.fillStyle = '#141414'
  for (let i = -1; i < 9; i++) {
    x.beginPath()
    x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0)
    x.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  return t
}

function wood(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = '#8a5a2e'
  x.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 4; i++) {
    x.fillStyle = ['#94632f', '#855528', '#9a6a36', '#7f5126'][i]
    x.fillRect(12, 12 + i * 26, 104, 24)
  }
  // Ramka va diagonal taxta.
  x.fillStyle = '#6d4420'
  x.fillRect(0, 0, 128, 13); x.fillRect(0, 115, 128, 13); x.fillRect(0, 0, 13, 128); x.fillRect(115, 0, 13, 128)
  x.save(); x.translate(64, 64); x.rotate(Math.PI / 4); x.fillRect(-72, -8, 144, 16); x.restore()
  x.fillStyle = '#d9c49a'
  for (const [a, b] of [[6, 6], [122, 6], [6, 122], [122, 122]]) { x.beginPath(); x.arc(a, b, 2.4, 0, 7); x.fill() }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Yo'ldagi tanga, kanistr va to'siqlar. Mashina yaqinidagilargina chiziladi. */
export class Items {
  readonly group = new THREE.Group()
  private readonly coins: THREE.InstancedMesh
  private readonly cans: THREE.Group[] = []
  private readonly props = new Map<ItemKind, THREE.InstancedMesh[]>()
  private readonly fly: { mesh: THREE.Mesh; t: number; x: number; y: number }[] = []
  private track: Track
  private clock = 0
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly v = new THREE.Vector3()
  private readonly one = new THREE.Vector3(1, 1, 1)
  private readonly up = new THREE.Vector3(0, 1, 0)
  private readonly out = new THREE.Vector3(0, 0, 1)

  constructor(track: Track) {
    this.track = track
    // Tanga: qalin gardish va ko'tarilgan halqa, tashqi yorug'liksiz ham ko'rinadi.
    const profile = [[0, 0.028], [0.13, 0.028], [0.145, 0.045], [0.175, 0.045], [0.185, 0.03], [0.185, -0.03], [0.175, -0.045], [0.145, -0.045], [0.13, -0.028], [0, -0.028]]
    const coin = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2)
    const gold = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.42 })
    // Nur ham tanga rangida bo'lsin.
    gold.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n#endif')
    }
    this.coins = new THREE.InstancedMesh(coin, gold, MAX_COINS)
    this.coins.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.coins.setColorAt(0, COIN[5])
    this.coins.frustumCulled = false
    this.group.add(this.coins)
    for (let i = 0; i < 4; i++) this.cans.push(this.can())
    this.group.add(...this.cans)

    const add = (kind: ItemKind, count: number, ...parts: [THREE.BufferGeometry, THREE.Material][]) => {
      const list = parts.map(([g, m]) => {
        const mesh = new THREE.InstancedMesh(g, m, count)
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        mesh.frustumCulled = false
        mesh.castShadow = mesh.receiveShadow = true
        this.group.add(mesh)
        return mesh
      })
      this.props.set(kind, list)
    }
    const warn = new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0.12 })
    warn.emissiveMap = warn.map
    const hump = extrude(RAMP, 4.4, 0)
    // Chiziqlar yo'l eniga cho'zilsin.
    const uv = hump.attributes.uv
    const pos = hump.attributes.position
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getZ(i) * 0.55, pos.getX(i) * 0.72 + 0.5)
    add('ramp', 6, [hump, warn])
    const stone = new THREE.MeshStandardMaterial({ color: 0x5d6064, roughness: 0.95, flatShading: true })
    const chunks: THREE.BufferGeometry[] = [-1.55, -0.62, 0.32, 1.3].map((z, i) => {
      const k = [0.92, 1, 0.96, 0.9][i]
      return extrude(ROCK.map(([x, y]) => [x * k + [0.05, 0, -0.06, 0.03][i], y * k]), 0.72, 0.03).translate(0, -0.02, z)
    })
    add('rock', 6, ...chunks.map((g) => [g, stone] as [THREE.BufferGeometry, THREE.Material]))
    const bark = new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 0.95 })
    const cut = new THREE.MeshStandardMaterial({ color: 0xd0a366, roughness: 0.8, emissive: 0xd0a366, emissiveIntensity: 0.1 })
    const ring = new THREE.CylinderGeometry(LOG.radius * 0.93, LOG.radius * 0.93, 3.62, 14).rotateX(Math.PI / 2).translate(0, LOG.up, 0)
    add('log', 6, [new THREE.CylinderGeometry(LOG.radius, LOG.radius, 3.56, 14, 6).rotateX(Math.PI / 2).translate(0, LOG.up, 0), bark], [ring, cut])
    const box = new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.1 })
    box.emissiveMap = box.map
    const pair = [-0.95, 0, 0.95].map((z) => new THREE.BoxGeometry(CRATE * 2, CRATE * 2, CRATE * 2).translate(0, 0, z))
    add('crate', 30, ...pair.map((g) => [g, box] as [THREE.BufferGeometry, THREE.Material]))
    const drum = new THREE.MeshStandardMaterial({ color: 0xc23b16, roughness: 0.5, metalness: 0.35, emissive: 0xc23b16, emissiveIntensity: 0.1 })
    const band = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6, emissive: 0xe8e4da, emissiveIntensity: 0.08 })
    const roll = (r: number, l: number, z: number) => new THREE.CylinderGeometry(r, r, l, 22).rotateX(Math.PI / 2).translate(0, 0, z)
    add('barrel', 8, [roll(BARREL, 0.86, -0.75), drum], [roll(BARREL, 0.86, 0.75), drum], [roll(BARREL + 0.006, 0.14, -0.75), band], [roll(BARREL + 0.006, 0.14, 0.75), band])
  }

  /** Qizil kanistr: dasta, qopqoq va X shaklidagi qirra. */
  private can(): THREE.Group {
    const g = new THREE.Group()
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
  pop(kind: 'coin' | 'fuel', x: number, y: number, value: number): void {
    if (this.fly.length > 14) return
    const color = kind === 'fuel' ? new THREE.Color(0xe0201b) : COIN[value]
    const mesh = new THREE.Mesh(this.ringGeometry, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.6), transparent: true, depthWrite: false, fog: false }))
    this.group.add(mesh)
    this.fly.push({ mesh, t: 0, x, y })
  }
  private readonly ringGeometry = new THREE.TorusGeometry(0.2, 0.018, 6, 28)

  update(stage: Stage, x: number, alpha: number, dt: number): void {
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
    const count = new Map<ItemKind, number>()
    const place = (item: Item, px: number, py: number, angle: number) => {
      const meshes = this.props.get(item.kind)!
      const n = count.get(item.kind) ?? 0
      if (n >= meshes[0].instanceMatrix.count) return
      this.m.compose(this.v.set(px, py, 0), this.q.setFromAxisAngle(this.out, angle), this.one)
      for (const mesh of meshes) mesh.setMatrixAt(n, this.m)
      count.set(item.kind, n + 1)
    }
    for (let i = from; i < items.length && items[i].x < x + AHEAD; i++) {
      const item = items[i]
      if (item.kind === 'coin') {
        if (stage.took(i) || coins >= MAX_COINS) continue
        // Tangalar to'lqin bo'lib aylanadi.
        this.q.setFromAxisAngle(this.up, this.clock * 2.6 - item.x * 0.28)
        this.m.compose(this.v.set(item.x, item.y, 0), this.q, this.one)
        this.coins.setMatrixAt(coins, this.m)
        this.coins.setColorAt(coins++, COIN[item.value])
      } else if (item.kind === 'fuel') {
        if (stage.took(i) || cans >= this.cans.length) continue
        const g = this.cans[cans++]
        g.position.set(item.x, item.y + Math.sin(this.clock * 2.2 + item.x) * 0.05, 0)
        g.rotation.y = Math.sin(this.clock * 1.1 + item.x) * 0.5
        g.visible = true
      } else if (item.kind === 'ramp' || item.kind === 'rock' || item.kind === 'log') place(item, item.x, item.y, item.tilt)
    }
    for (const o of stage.loose) {
      if (o.x < x - BEHIND || o.x > x + AHEAD) continue
      const lerp = (a: number, b: number) => a + (b - a) * alpha
      place(items[o.item], lerp(o.last.x, o.x), lerp(o.last.y, o.y), lerp(o.last.angle, o.angle))
    }
    this.coins.count = coins
    this.coins.instanceMatrix.needsUpdate = true
    this.coins.instanceColor!.needsUpdate = true
    for (let i = cans; i < this.cans.length; i++) this.cans[i].visible = false
    for (const [kind, meshes] of this.props)
      for (const mesh of meshes) {
        mesh.count = count.get(kind) ?? 0
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = true
      }
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i]
      f.t += dt / 0.45
      if (f.t >= 1) {
        f.mesh.removeFromParent()
        ;(f.mesh.material as THREE.Material).dispose()
        this.fly.splice(i, 1)
        continue
      }
      f.mesh.position.set(f.x, f.y + f.t * 0.7, 0.9)
      f.mesh.scale.setScalar(1 + f.t * 2)
      ;(f.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - f.t) ** 2
    }
  }
}

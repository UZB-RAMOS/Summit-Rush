import * as THREE from 'three'

const PIECES = 190
const SPARKS = 520
const BURST = 130
const TAU = Math.PI * 2
const PAPER = [0xf2f4f6, 0xf0b429, 0xd3121b, 0x18b8c8, 0x2f6be0, 0xe0688f].map((c) => new THREE.Color(c))
const FIRE = [0xffa81f, 0xff2f4e, 0x1fb8ff, 0x9a5cff, 0x28e07a].map((c) => new THREE.Color(c))
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const spread = (r: number) => (Math.random() - 0.5) * 2 * r

/** Bayram: marrada va yangi mashina olinganda qog'oz parchalari hamda mushak. Tinch turganda hech narsa chizilmaydi. */
export class Party {
  readonly group = new THREE.Group()
  private readonly paper: THREE.InstancedMesh
  private readonly bits = Array.from({ length: PIECES }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), turn: new THREE.Euler(), life: 0 }))
  private readonly fire: THREE.Points
  private readonly at = new Float32Array(SPARKS * 3)
  private readonly tone = new Float32Array(SPARKS * 4)
  private readonly sparks = Array.from({ length: SPARKS }, () => ({ v: new THREE.Vector3(), c: new THREE.Color(), life: 0, span: 1 }))
  private readonly shells: { wait: number; x: number; y: number; z: number }[] = []
  private free = 0
  private car = 0
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly one = new THREE.Vector3(1, 1, 1)
  private readonly none = new THREE.Vector3(0, 0, 0)

  /** Mushak otilganda: ovoz uchun. */
  onShell: () => void = () => {}

  constructor() {
    this.paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.08), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), PIECES)
    this.paper.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.paper.frustumCulled = false
    for (let i = 0; i < PIECES; i++) this.paper.setColorAt(i, pick(PAPER))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(this.tone, 4).setUsage(THREE.DynamicDrawUsage))
    this.fire = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, transparent: true, depthWrite: false, fog: false, map: glow() }))
    this.fire.frustumCulled = false
    this.group.add(this.paper, this.fire)
    this.group.visible = false
  }

  /** (x, y) — mashina joyi. shells — mushaklar soni; ularning joyi mashinaga nisbatan. */
  start(x: number, y: number, shells: number): void {
    // Yo'lda mashina ekranning chap choragida turadi: ikkinchi otqich ancha oldinda.
    const [behind, ahead] = shells ? [-1.5, 9] : [-3.2, 3.2]
    this.group.visible = true
    this.car = x
    this.bits.forEach((b, i) => {
      const side = i % 2 ? 1 : -1
      b.p.set(x + (side > 0 ? ahead : behind) + spread(0.2), y - 0.1, spread(1.6))
      b.v.set(-side * (0.5 + Math.random() * 5.5), 4.5 + Math.random() * 5, spread(2.2))
      b.spin.set(spread(9), spread(9), spread(9))
      b.turn.set(Math.random() * TAU, Math.random() * TAU, 0)
      b.life = 3 + Math.random() * 1.6
    })
    for (let i = 0; i < shells; i++) this.shells.push({ wait: 0.25 + i * 0.55 + Math.random() * 0.2, x: 1.5 + ((i * 5.3) % 13) + spread(1), y: 3.4 + Math.random() * 2, z: -4 - Math.random() * 3 })
  }

  stop(): void {
    this.shells.length = 0
    for (const b of this.bits) b.life = 0
    for (const s of this.sparks) s.life = 0
    this.group.visible = false
  }

  /** (x, y) — mashinaning hozirgi joyi: marradan uchib o'tgan mashina bayramni orqada qoldirmaydi. */
  update(dt: number, x: number, y: number): void {
    if (!this.group.visible || dt === 0) return
    const along = (x - this.car) * 0.97
    this.car = x
    let alive = this.shells.length > 0
    for (const s of this.shells) s.wait -= dt
    while (this.shells[0]?.wait <= 0) this.burst(this.shells.shift()!, x, y)
    this.bits.forEach((b, i) => {
      b.life -= dt
      if (b.life > 0) {
        alive = true
        // Qog'oz yengil: tez sekinlashadi va chayqalib tushadi.
        b.v.multiplyScalar(Math.exp(-1.5 * dt))
        b.v.y -= 3.1 * dt
        b.p.addScaledVector(b.v, dt)
        b.p.x += along + Math.sin(b.life * 5 + i) * 0.5 * dt
        b.turn.x += b.spin.x * dt
        b.turn.y += b.spin.y * dt
      }
      this.paper.setMatrixAt(i, this.m.compose(b.p, this.q.setFromEuler(b.turn), b.life > 0 ? this.one : this.none))
    })
    this.paper.instanceMatrix.needsUpdate = true
    this.sparks.forEach((s, i) => {
      s.life -= dt
      const k = Math.max(0, s.life / s.span)
      if (s.life > 0) {
        alive = true
        s.v.multiplyScalar(Math.exp(-1.7 * dt))
        s.v.y -= 1.9 * dt
        this.at[i * 3] += along + s.v.x * dt
        this.at[i * 3 + 1] += s.v.y * dt
        this.at[i * 3 + 2] += s.v.z * dt
      }
      s.c.toArray(this.tone, i * 4)
      this.tone[i * 4 + 3] = Math.min(1, k * 1.8)
    })
    this.fire.geometry.attributes.position.needsUpdate = this.fire.geometry.attributes.color.needsUpdate = true
    this.group.visible = alive
  }

  private burst(shell: { x: number; y: number; z: number }, x: number, y: number): void {
    const color = pick(FIRE)
    for (let i = 0; i < BURST; i++) {
      const k = (this.free = (this.free + 1) % SPARKS)
      const s = this.sparks[k]
      const [a, up] = [Math.random() * TAU, spread(1)]
      const flat = Math.sqrt(1 - up * up)
      const speed = i % 4 ? 5.6 + Math.random() * 1.2 : 2 + Math.random() * 2
      s.v.set(Math.cos(a) * flat * speed, up * speed, Math.sin(a) * flat * speed)
      s.c.copy(color).lerp(PAPER[0], Math.random() * 0.25)
      s.life = s.span = 1.2 + Math.random() * 0.6
      this.at.set([x + shell.x, y + shell.y, shell.z], k * 3)
    }
    this.onShell()
  }
}

function glow(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  r.addColorStop(0, '#fff')
  r.addColorStop(0.45, 'rgba(255,255,255,.95)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 32, 32)
  return new THREE.CanvasTexture(c)
}

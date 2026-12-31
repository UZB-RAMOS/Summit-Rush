import type { Track } from '@sr/sim'
import * as THREE from 'three'
import type { Look } from './climate.ts'
import { ROAD, type GroundUniforms } from './ground.ts'
import { hash, noiseTexture } from './noise.ts'
import { SKIN } from './skin.ts'

/** Daraxtning yo'ldagi aksi uchun: toj rangi, eni, bo'yi va shakli (0 — yumaloq, 1 — terak). */
interface Crown { tone: number; wide: number; high: number; slim: number }
/** Botqoq suvi qayerdaligi va suvo't qalinligi: yer shaderidagi bilan bir xil hisob. */
const POOLED = `float a_ = texture2D(noise, spot * .011).r * .7 + texture2D(noise, spot * .06).g * .3;
          float flood = smoothstep(.3, .4, a_) * smoothstep(${(ROAD + 0.2).toFixed(2)}, ${(ROAD + 1.6).toFixed(2)}, abs(spot.y)) * (1. - white * .9);
          float weed = smoothstep(.5, .6, texture2D(noise, spot * .043 + .21).g * .7 + texture2D(noise, spot * .12).b * .3);`
const CROWNS: Partial<Record<string, Crown>> = {
  blossom: { tone: 0xf0c3cb, wide: 5.6, high: 5.6, slim: 0 },
  poplar: { tone: 0x5f7a35, wide: 3.2, high: 11.5, slim: 1 },
  bayou: { tone: 0x24301f, wide: 9.5, high: 13.6, slim: 2 },
  deadTree: { tone: 0x1c1a16, wide: 2.4, high: 10.5, slim: 2 },
  heron: { tone: 0xe9ece8, wide: 0.7, high: 1.35, slim: 0 },
}
/** Soy o'rtasi yo'l chetidan qancha narida va yarim eni. */
export const MID = 4.15
const HALF = 0.55
const bend = (x: number) => 0.34 * Math.sin(x * 0.11) + 0.2 * Math.sin(x * 0.27 + 1.3)

const HASH = 'float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'
const END = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`

/**
 * Bahor bog'i: gullagan daraxt tagiga to'kilgan yaproqchalar, daraxtlarning ho'l yo'ldagi aksi va yo'l yoqalab oqadigan soy.
 * Hammasi oddiy to'rtburchaklar, shaklini shader chizadi.
 */
export class Orchard {
  private readonly light = { value: new THREE.Color(1, 1, 1) }
  private readonly disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  private readonly card = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0)
  private readonly petals: THREE.ShaderMaterial
  private readonly mirror: THREE.ShaderMaterial
  private readonly water: THREE.ShaderMaterial

  private readonly mist: THREE.ShaderMaterial | null = null
  private readonly pads: THREE.ShaderMaterial | null = null

  /** marsh — botqoq: soy va gul yaproqchalari o'rnida nilufar, suv ustidagi tuman va daraxtlarning qora aksi. */
  constructor(private readonly track: Track, sky: GroundUniforms, dry: number, private readonly marsh = false) {
    const fog = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog)
    this.petals = new THREE.ShaderMaterial({
      uniforms: fog(), fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `varying vec2 at, spot; varying float vFogDepth; void main(){ at = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); spot = w.xz; vec4 mv = modelViewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 light; uniform float white, fogNear, fogFar; varying vec2 at, spot; varying float vFogDepth; ${HASH}
        void main(){
          float d = length(at), px = max(fwidth(spot.x), fwidth(spot.y)), near = clamp(1.7 - px * 13., 0., 1.);
          float thick = (1. - smoothstep(.25, 1., d)); thick *= thick * .85 + .15;
          // Har katakda bitta yaproqcha: joyi, burilishi va rangi o'ziga xos.
          vec2 cell = floor(spot / .13), f = fract(spot / .13) - .5; float id = h1(cell), a = id * 40.;
          f -= (vec2(h1(cell + 3.7), h1(cell + 9.1)) - .5) * .45; f = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));
          float leaf = (1. - smoothstep(.2, .3, length(f * vec2(1., 1.7)))) * step(h1(cell + 21.), thick);
          float k = mix(thick * .3, leaf, near) * (1. - smoothstep(fogNear, fogFar, vFogDepth)) * (1. - white);
          if (k < .01) discard;
          gl_FragColor = vec4(mix(vec3(.8, .4, .47), vec3(.92, .72, .74), mix(.5, id, near)) * light, k * .92);${END}
        }`,
    })
    Object.assign(this.petals.uniforms, { light: this.light, white: SKIN.white })
    this.mirror = new THREE.ShaderMaterial({
      uniforms: { ...fog(), noise: { value: noiseTexture() }, dry: { value: dry } }, fog: true, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc,
      vertexShader: `attribute vec4 crown; varying vec2 at; flat varying vec4 vCrown; flat varying float vFoot; varying vec3 vAt; varying float vFogDepth;
        void main(){
          vec3 foot = instanceMatrix[3].xyz; float wide = length(instanceMatrix[0].xyz), high = length(instanceMatrix[1].xyz);
          vec2 side = normalize(vec2(-(cameraPosition.z - foot.z), cameraPosition.x - foot.x));
          at = position.xy; vCrown = crown; vFoot = foot.y;
          vAt = foot + vec3(side.x * at.x * wide, -at.y * high * 1.2, side.y * at.x * wide);
          vec4 mv = viewMatrix * vec4(vAt, 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D noise; uniform vec3 light; uniform float dry, wet, white, time, fogNear, fogFar; varying vec2 at; flat varying vec4 vCrown; flat varying float vFoot; varying vec3 vAt; varying float vFogDepth;
        void main(){
          // Yo'lning shu nuqtasi: aks faqat qoplamada, o'tda emas.
          vec3 way = vAt - cameraPosition; float k = clamp((cameraPosition.y - vFoot) / max(cameraPosition.y - vAt.y, .01), 0., 1.);
          vec2 spot = cameraPosition.xz + way.xz * k;
          float on = 1. - smoothstep(${(ROAD - 0.3).toFixed(2)}, ${(ROAD + 0.1).toFixed(2)}, abs(spot.y));
          ${marsh ? POOLED + '\n          float lake = flood * (1. - weed * .92); if (on + lake < .01) discard;' : 'if (on < .01) discard;'}
          vec4 n = texture2D(noise, spot * .31 + time * vec2(.02, .014)), m = texture2D(noise, vec2(spot.x * .09, spot.y * .4));
          vec2 e = at + (n.rg + m.gr - 1.) * vec2(.42, .1);
          float ragged = 1. + (m.b - .5) * .9 + (n.b - .5) * .5, round_ = 1. - smoothstep(.3, 1.1, length((e - vec2(0., .62)) * vec2(1., 2.1)) * ragged), slim = (1. - smoothstep(.2, 1., ragged * abs(e.x) / (.35 + .75 * sqrt(max(0., 1. - e.y))))) * smoothstep(.02, .16, e.y) * (1. - smoothstep(.86, 1., e.y));
          float trunk = (1. - smoothstep(.03, .1, abs(e.x))) * (1. - smoothstep(.3, .45, e.y)) * .7;
          float body = max(mix(round_, slim, min(vCrown.a, 1.)), trunk);
          ${marsh ? `if (vCrown.a > 1.5) {
            // Botqoq sarvi: yo'g'on tana, tepasida yassi toj.
            float top_ = (1. - smoothstep(.45, 1., abs(e.x) * ragged)) * smoothstep(.42, .62, e.y + (m.r - .5) * .22) * (1. - smoothstep(.86, 1., e.y));
            body = max(top_, (1. - smoothstep(.05, .11, abs(e.x) - .16 * exp(-max(e.y, 0.) * 11.))) * (1. - smoothstep(.7, .8, e.y)));
          }` : ''}
          float graze = 1. - abs(normalize(way).y), gloss = mix(dry, 1., wet) * (.2 + .8 * pow(graze, 2.2)) * (1. - white * .95) * (.7 + .5 * n.b);
          vec3 c = mix(vCrown.rgb * (.45 + .5 * e.y), vec3(.05, .04, .03), trunk * (1. - round_) * (1. - vCrown.a)) * light;
          float a = body * ${marsh ? 'mix(gloss * on * .95, .98 * (.35 + .65 * graze), lake)' : 'gloss * on * .95'} * (1. - smoothstep(fogNear, fogFar, vFogDepth));
          if (a < .008) discard;
          gl_FragColor = vec4(c, min(a, .85) * ${marsh ? 'mix(.8, 1., lake)' : '.8'});${END}
        }`,
    })
    Object.assign(this.mirror.uniforms, { light: this.light, wet: SKIN.wet, white: SKIN.white, time: SKIN.wetTime })
    this.water = new THREE.ShaderMaterial({
      uniforms: { ...fog(), noise: { value: noiseTexture() } }, fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec2 way; varying vec2 vWay; varying vec3 vAt; varying float vFogDepth; void main(){ vWay = way; vAt = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform sampler2D noise; uniform vec3 light, skyTop, skyHorizon, sunColor, sunDir, fogColor; uniform float time, wet, white, fogNear, fogFar; varying vec2 vWay; varying vec3 vAt; varying float vFogDepth; ${HASH}
        void main(){
          float x = vWay.x, s = vWay.y, px = max(fwidth(x), fwidth(s)), near = clamp(1.6 - px * 9., 0., 1.);
          vec4 n = texture2D(noise, vec2(x * .11, s * .16)), f = texture2D(noise, vec2(x, s) * .47);
          float e = abs(s) + (n.r - .5) * .75 + (n.b - .5) * .3 + (f.g - .5) * .16;
          // Qirg'oq toshlari: har biri o'z o'lchami va rangida.
          vec2 g = vec2(x / .42, s * 2.3 + 7.), c0 = floor(g); float best = 9., id = 0.;
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = c0 + vec2(i, j); vec2 o = c + .5 + (vec2(h1(c), h1(c + 5.3)) - .5) * .7 - g; float d = length(o * vec2(1., 1.2)) / (.36 + .36 * h1(c + 2.1)); if (d < best) { best = d; id = h1(c + 8.8); } }
          float bank = smoothstep(.46, .56, e), stone = smoothstep(.36, .44, e) * (1. - smoothstep(1.02, 1.1, e)) * (1. - smoothstep(.86, 1., best)), out_ = max(1. - smoothstep(.6, .86, e), stone);
          vec3 rock = mix(vec3(.24, .225, .2), vec3(.62, .6, .55), id * id) * (.75 + .5 * f.r) * (1.2 - .75 * best * best) * (1. - .35 * wet);
          vec3 mud = vec3(.1, .085, .05) * (.7 + .6 * f.r);
          // Suv: tubidagi shag'al ko'rinib turadi, yuzasida osmon aksi va mayda jimirlash.
          vec2 rip = (texture2D(noise, vec2(x * .19 - time * .17, s * .8 + n.r * .3)).rg + texture2D(noise, vec2(x * .43 - time * .3, s * 1.5)).gr - 1.) * mix(.35, 1., near);
          vec3 v = normalize(cameraPosition - vAt), nor = normalize(vec3(rip.x * .34, 1., rip.y * .5)), r = reflect(-v, nor);
          float fres = .06 + .94 * pow(1. - max(dot(v, nor), 0.), 2.6);
          vec3 sky = mix(skyHorizon, skyTop, smoothstep(.05, .75, max(r.y, 0.)));
          vec3 bed = mix(vec3(.09, .12, .08), vec3(.2, .19, .13), smoothstep(.2, .6, e)) * (.6 + .8 * texture2D(noise, vec2(x, s) * .8 + rip * .04).b) * light;
          vec3 c = mix(bed, sky * .92, clamp(fres, 0., .92)) + min(sunColor * pow(max(dot(r, sunDir), 0.), 90.) * 1.4, vec3(.5)) * smoothstep(.35, .7, texture2D(noise, vec2(x * .8 - time * .4, s * 2.3)).g);
          c += light * .4 * smoothstep(.6, .78, texture2D(noise, vec2(x * .3 - time * .3, s * 1.7)).r) * (.3 + .7 * smoothstep(.2, .45, e)) * near;
          // Suv yuzida oqib borayotgan yaproqchalar.
          vec2 q = vec2((x - time * .55) / .3, s * 2.6), cell = floor(q), w = fract(q) - .5 - (vec2(h1(cell + 1.7), h1(cell + 4.4)) - .5) * .5;
          c = mix(c, vec3(.93, .72, .76) * light, (1. - smoothstep(.13, .2, length(w * vec2(1., 1.3)))) * step(h1(cell + 6.2), .22) * near);
          c = mix(c, mud * light, bank); c = mix(c, rock * light, stone);
          c = mix(c, vec3(.76, .81, .89) * light, white * mix(.55, .95, bank));
          float mist = smoothstep(fogNear, fogFar, vFogDepth);
          gl_FragColor = vec4(mix(c, fogColor, mist), out_);${END}
        }`,
    })
    const { skyTop, skyHorizon, sunColor, sunDir, time } = sky
    if (marsh) {
      this.pads = new THREE.ShaderMaterial({
        uniforms: { ...fog(), noise: { value: noiseTexture() } }, fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        vertexShader: 'varying vec2 at, spot; varying float vFogDepth; void main(){ at = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); spot = w.xz; vec4 mv = modelViewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `uniform sampler2D noise; uniform vec3 light, fogColor; uniform float white, time, fogNear, fogFar; varying vec2 at, spot; varying float vFogDepth; ${HASH}
          void main(){
            ${POOLED}
            float d = length(at), thick = (1. - smoothstep(.35, 1., d)) * smoothstep(.4, .8, flood) * (1. - white);
            float px = max(fwidth(spot.x), fwidth(spot.y));
            vec2 g = spot / .58, c0 = floor(g); vec3 c = vec3(0.); float k = 0.;
            // Nilufar barglari: yumaloq, bir joyi kesik; ba'zisida oq-pushti gul ochilgan.
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
              vec2 q = c0 + vec2(i, j); float id = h1(q); if (h1(q + 11.) > thick * 1.15) continue;
              vec2 o = g - q - .5 - (vec2(h1(q + 2.3), h1(q + 6.1)) - .5) * .75 + .02 * vec2(sin(time * .7 + id * 20.), cos(time * .6 + id * 30.));
              float r = .3 + .24 * h1(q + 4.7), l = length(o), a = atan(o.y, o.x) + id * 6.28, e = px * 1.6 + .02;
              float pad = smoothstep(r + e, r - e, l) * smoothstep(0., .05 + e, abs(mod(a, 6.2832) - 3.1416) * l - .03);
              vec3 tone = mix(vec3(.05, .12, .03), vec3(.13, .23, .05), h1(q + 9.)) * (.75 + .5 * l / r) * (1. - .18 * smoothstep(.75, 1., abs(sin(a * 4.5))));
              c = mix(c, tone, pad); k = max(k, pad);
              if (id > .8) { float petal = .17 * (.62 + .38 * abs(cos(a * 4.))), f = smoothstep(petal + e, petal - e, l); c = mix(c, mix(vec3(.95, .62, .72), vec3(.98, .94, .92), smoothstep(.03, .15, l)) * 1.5, f); c = mix(c, vec3(1.1, .75, .15), smoothstep(.05 + e, .05 - e, l)); }
            }
            k *= 1. - smoothstep(fogNear, fogFar, vFogDepth); if (k < .02) discard;
            gl_FragColor = vec4(c * (light + .03), k);${END}
          }`,
      })
      Object.assign(this.pads.uniforms, { light: this.light, white: SKIN.white, time })
      this.mist = new THREE.ShaderMaterial({
        uniforms: { ...fog(), noise: { value: noiseTexture() } }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 at; varying float vSeed, vFogDepth; void main(){
          vec3 foot = instanceMatrix[3].xyz; float wide = length(instanceMatrix[0].xyz), high = length(instanceMatrix[1].xyz); vec2 side = normalize(vec2(-(cameraPosition.z - foot.z), cameraPosition.x - foot.x));
          at = position.xy; vSeed = foot.x * .37 + foot.z; vec4 mv = viewMatrix * vec4(foot + vec3(side.x * at.x * wide, at.y * high, side.y * at.x * wide), 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D noise; uniform vec3 skyHorizon, light; uniform float time, wind, fogNear, fogFar; varying vec2 at; varying float vSeed, vFogDepth;
          void main(){
            float n = texture2D(noise, vec2(at.x * .21 + vSeed + time * .006, at.y * .12 + vSeed * .7)).r * .6 + texture2D(noise, vec2(at.x * .5 + vSeed - time * .011, at.y * .3)).g * .4;
            float a = smoothstep(1., .2, abs(at.x)) * smoothstep(0., .16, at.y) * smoothstep(1., .1, at.y + (n - .5) * .7) * smoothstep(.3, .68, n) * .5 * smoothstep(5., 16., vFogDepth) * (1. - smoothstep(fogNear, fogFar, vFogDepth) * .7) * (1. - .6 * wind);
            if (a < .006) discard; gl_FragColor = vec4(skyHorizon * 1.15 + light * .05, a);${END}
          }`,
      })
      Object.assign(this.mist.uniforms, { skyHorizon, light: this.light, time, wind: SKIN.wind })
    }
    Object.assign(this.water.uniforms, { light: this.light, white: SKIN.white, wet: SKIN.wet, skyTop, skyHorizon, sunColor, sunDir, time })
  }

  apply(o: Look): void {
    const { value } = this.light
    const lamp = o.power * 0.72
    value.setRGB(o.hemiSky.r * o.hemi + o.key.r * lamp, o.hemiSky.g * o.hemi + o.key.g * lamp, o.hemiSky.b * o.hemi + o.key.b * lamp).multiplyScalar(1.1 / Math.PI)
  }

  /** Soy oqadigan joyda o't va gul o'smaydi. */
  wet(x: number, z: number): boolean { return !this.marsh && Math.abs(Math.abs(z) - ROAD - MID - bend(x)) < HALF + 0.25 }

  /** Shu bo'lakdagi daraxtlar: tagidagi yaproqchalar va yo'ldagi akslari. list — [turi, x, y, z, o'lchami]. */
  plant(g: THREE.Group, list: [kind: string, x: number, y: number, z: number, size: number][], slope: (x: number, z: number) => THREE.Quaternion): void {
    const [at, size, q] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]
    const fallen: THREE.Matrix4[] = []
    const seen: THREE.Matrix4[] = []
    const crowns: number[] = []
    const c = new THREE.Color()
    for (const [kind, x, y, z, s] of list) {
      const crown = CROWNS[kind]
      if (!crown) continue
      if (kind === 'blossom') fallen.push(new THREE.Matrix4().compose(at.set(x - 0.4, y + 0.06, z), slope(x, z), size.set(3.9 * s, 1, 3.5 * s)))
      if (Math.abs(z) > ROAD + (this.marsh ? 24 : 12)) continue
      // Shamol yo'l chetiga ham olib chiqadi.
      if (kind === 'blossom') fallen.push(new THREE.Matrix4().compose(at.set(x - 1.5, this.track.heightAt(x - 1.5) + 0.03, Math.sign(z) * (ROAD - 0.1)), slope(x - 1.5, Math.sign(z) * ROAD), size.set(6.5 * s, 1, 1.15)))
      seen.push(new THREE.Matrix4().compose(at.set(x, y, z), q.identity(), size.set((crown.wide / 2) * s, crown.high * s, 1)))
      c.set(crown.tone).toArray(crowns, crowns.length)
      crowns.push(crown.slim)
    }
    this.add(g, this.disc, this.petals, fallen, 2)
    const card = this.add(g, this.card, this.mirror, seen, 0.6, crowns)
    if (card) card.frustumCulled = false
  }

  private add(g: THREE.Group, shape: THREE.BufferGeometry, material: THREE.Material, list: THREE.Matrix4[], order: number, crowns?: number[]): THREE.InstancedMesh | null {
    if (!list.length) return null
    const own = shape.clone()
    if (crowns) own.setAttribute('crown', new THREE.InstancedBufferAttribute(Float32Array.from(crowns), 4))
    const mesh = new THREE.InstancedMesh(own, material, list.length)
    list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    mesh.renderOrder = order
    mesh.userData.own = true
    g.add(mesh)
    return mesh
  }

  /** Botqoq yuzasi: nilufar to'plari va past tuman. */
  bog(g: THREE.Group, from: number, to: number, sides: readonly number[]): void {
    const [pads, mist]: THREE.Matrix4[][] = [[], []]
    const [at, size, q, axis] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(0, 0, 1)]
    for (const side of sides) {
      const r = (i: number, k: number) => hash(i + Math.round(from / 10) * 31, k * 7 + (side > 0 ? 500 : 0))
      const gone = (x: number, m: number) => this.track.spans.some((s) => x > s.x0 - m && x < s.x1 + m)
      for (let i = 0; i < 11; i++) {
        const x = from + r(i, 1) * (to - from)
        const wide = 2 + 2.4 * r(i, 2)
        const d = 1.7 + wide * 0.7 + r(i, 3) ** 1.4 * 17
        if (gone(x, wide + 1)) continue
        const lean = Math.atan((this.track.heightAt(x + 1) - this.track.heightAt(x - 1)) / 2)
        pads.push(new THREE.Matrix4().compose(at.set(x, this.track.heightAt(x) - 0.12 + 0.035, side * (ROAD + d)), q.setFromAxisAngle(axis, lean), size.set(wide * 1.3, 1, wide * 0.85)))
      }
      for (let i = 0; i < 6; i++) {
        const x = from + ((i + r(i, 4)) / 6) * (to - from)
        const d = 9 + r(i, 5) * 17
        if (gone(x, 4)) continue
        mist.push(new THREE.Matrix4().compose(at.set(x, this.track.heightAt(x) - 0.1, side * (ROAD + d)), q.identity(), size.set(Math.min(13, d - 1.5), 1.6 + 1.7 * r(i, 6), 1)))
      }
    }
    this.add(g, this.disc, this.pads!, pads, 1.6)
    this.add(g, this.card, this.mist!, mist, 2.5)
  }

  /** Yo'l yoqalab oqadigan soy: `land` — shu joydagi yer balandligi. */
  brook(g: THREE.Group, from: number, to: number, sides: readonly number[], land: (x: number, z: number) => number): void {
    const pos: number[] = []
    const way: number[] = []
    const index: number[] = []
    const across = [-1.35, -0.45, 0.45, 1.35]
    for (const side of sides) {
      const first = pos.length / 3
      for (let x = from, i = 0; x <= to + 0.01; x += 1.5, i++) {
        const gone = this.track.spans.some((s) => x > s.x0 - 1.5 && x - 1.5 < s.x1 + 1.5)
        for (const [j, a] of across.entries()) {
          const z = side * (ROAD + MID + bend(x) + a)
          pos.push(x, land(x, z) + 0.035, z)
          way.push(x, a)
          if (!i || gone || j === across.length - 1) continue
          const [p, q] = [first + (i - 1) * across.length + j, first + i * across.length + j]
          if (side < 0) index.push(p, q, p + 1, p + 1, q, q + 1)
          else index.push(p, p + 1, q, p + 1, q + 1, q)
        }
      }
    }
    if (!index.length) return
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('way', new THREE.Float32BufferAttribute(way, 2))
    geometry.setIndex(index)
    const mesh = new THREE.Mesh(geometry, this.water)
    mesh.renderOrder = 1.5
    mesh.userData.own = true
    g.add(mesh)
  }

  dispose(): void {
    for (const o of [this.disc, this.card, this.petals, this.mirror, this.water, this.pads, this.mist]) o?.dispose()
  }
}

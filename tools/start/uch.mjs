// Mashinani manzaraning kamerasi bilan alohida qatlam qilib chizadi: qora va oq fonda (shaffoflik shundan topiladi) va poldagi aksi.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const { W, H, fov, pitch, camH, cars } = JSON.parse(process.argv[2])
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const c of cars) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('XATO', e.message.slice(0, 300)))
  await p.addInitScript(() => { localStorage.setItem('sr:guest', '1'); localStorage.setItem('sr:lang', 'uz') })
  await p.goto(`http://localhost:5190/?intro=0&q=high&car=${c.key}`); await p.waitForSelector('.spec h2 span', { timeout: 200000 }); await p.evaluate((k) => document.querySelector(`[data-car="${k}"]`).click(), c.key); await p.waitForFunction((k) => !window.__game.view.trip && window.__game.view.model0 === k, c.key, { timeout: 60000 }).catch(() => console.log('kutildi')); await p.waitForTimeout(1200)
  const out = await p.evaluate(async ({ W, H, fov, pitch, camH, c }) => {
    window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 300))
    const v = window.__game.view, r = v.renderer, S = v.scene.constructor, C = v.camera.constructor, G = v.car.root.constructor, Col = v.key.color.constructor
    const { moodTheme, THEMES } = await import('/src/world/theme.ts'), { skyEnvironment } = await import('/src/world/backdrop.ts')
    const s = new S(); s.environment = c.studio ? v.scene.environment : skyEnvironment(r, moodTheme(THEMES.vodiy, { hour: 'gold', air: 'clear' })); s.environmentIntensity = c.env ?? 1
    const x0 = v.track.startX, y0 = v.track.heightAt(x0); const root = v.car.root; root.matrixAutoUpdate = true; root.rotation.set(0, 0, 0); root.position.set(-x0, -y0, 0)
    v.car.headLamp.emissiveIntensity = 3.2; v.car.tailLamp.emissiveIntensity = .4
    const w = new G(); w.add(root); w.position.set(c.x, 0, -c.z); w.rotation.y = c.yaw; s.add(w)
    v.key.color.set(c.warm ? 0xffa25c : 0xffd2ae); v.key.intensity = c.warm ? 3.4 : 2.3; v.key.castShadow = false; v.key.position.set(c.x - 14, 7, -c.z + 5); v.key.target.position.set(c.x, .5, -c.z); s.add(v.key, v.key.target)
    v.hemi.color.set(c.warm ? 0x7f86c8 : 0xc4cbf0); v.hemi.groundColor.set(0x3a2a2a); v.hemi.intensity = c.warm ? .8 : 1.7; s.add(v.hemi)
    v.lights.setSky(c.warm ? 0x32407e : 0x4a5fae, c.warm ? 0xff9c55 : 0xffc9a4, new Col(0x1a1518), c.sky ?? 1.5)
    // Chiroq chiziqlari mashina ustida: kapot va tomda uzun aks.
    v.lights.set(3, [c.x - 1.5, 5, -c.z + 1], [0, 0, 7], [0.5, 0, 0], .8); v.lights.set(4, [c.x, 6, -c.z], [0, 0, 7], [0.4, 0, 0], 0); v.lights.set(5, [c.x - 9, 2.4, -c.z + 3], [0, 0, 6], [0, .9, 0], 1.1); v.lights.set(6, [c.x, 1, 18], [0, 9, 0], [0.5, 0, 0], 0); v.lights.upload()
    const cam = new C(fov, W / H, .1, 200); cam.position.set(0, camH, 0); cam.rotation.set(pitch * Math.PI / 180, 0, 0); cam.layers.enableAll(); cam.updateMatrixWorld(true)
    r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = false; r.setRenderTarget(null); const out = []
    for (const flip of [1, -1]) { w.scale.y = flip; for (const bg of [0x000000, 0xffffff]) { s.background = new Col(bg); s.updateMatrixWorld(true); r.render(s, cam); r.render(s, cam); out.push(r.domElement.toDataURL('image/png').split(',')[1]) } }
    // Faralar ekranning qayerida: ikki tomoni alohida o'lchanadi.
    const V3 = v.car.root.position.constructor, lamps = []; w.scale.y = 1; s.updateMatrixWorld(true)
    for (const side of [1, -1]) { const sum = new V3(), q = new V3(), l = new V3(); let n = 0
      v.car.body.traverse((o) => { if (!o.isMesh || [o.material].flat()[0] !== v.car.headLamp) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) { l.fromBufferAttribute(a, i); if (l.z * side < .15) continue; sum.add(q.copy(l).applyMatrix4(o.matrixWorld)); n++ } })
      if (n) { sum.multiplyScalar(1 / n).project(cam); lamps.push([(sum.x + 1) / 2, (1 - sum.y) / 2]) } }
    return { out, half: v.car.half, lamps, tone: '#' + v.car.tone.getHexString() }
  }, { W, H, fov, pitch, camH, c })
  ;['qora', 'oq', 'aks_qora', 'aks_oq'].forEach((n, i) => writeFileSync(`/tmp/x/m_${c.key}${c.tag ?? ''}_${n}.png`, Buffer.from(out.out[i], 'base64'))); writeFileSync(`/tmp/x/m_${c.key}${c.tag ?? ''}.json`, JSON.stringify({ ...c, half: out.half, lamps: out.lamps })); console.log(c.key, out.half, out.tone, JSON.stringify(out.lamps.map((l) => l.map((x) => +x.toFixed(3))))); await p.close()
}
await b.close()

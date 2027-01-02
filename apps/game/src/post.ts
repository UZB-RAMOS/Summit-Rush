import * as THREE from 'three'
import type { MapId } from '@sr/content'

type RGB = [number, number, number]
/** Rang ohangi: `dark` — soya, `light` — yorug' joylar tusi; `contrast` va `rich` — 1 atrofida; `edge` — ekran cheti qorayishi; `glow` — nur taralishi. */

/** Chuqurlik rasmi trafaret bilan birga: ko'ldagi aks trafaret orqali chiziladi, bufer turi shunga mos bo'lishi shart. */
const stencilDepth = (w: number, h: number): THREE.DepthTexture => new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat)
export interface Grade { dark: RGB; light: RGB; contrast: number; rich: number; edge: number; glow: number }

const HALL: Grade = { dark: [0.98, 1, 1.04], light: [1.02, 1, 0.98], contrast: 1.05, rich: 1.05, edge: 0.16, glow: 0.5 }
const GRADES: Record<MapId, Grade> = {
  vodiy: { dark: [0.97, 1, 1.04], light: [1.025, 1.005, 0.985], contrast: 1.07, rich: 1.12, edge: 0.16, glow: 0.3 },
  qum: { dark: [0.96, 0.99, 1.06], light: [1.01, 1, 0.985], contrast: 1.07, rich: 1.02, edge: 0.18, glow: 0.3 },
  qor: { dark: [1, 1.01, 1.04], light: [1.01, 1.005, 1], contrast: 1.05, rich: 0.98, edge: 0.2, glow: 0.62 },
  botqoq: { dark: [0.96, 1.01, 1.06], light: [1.04, 1.01, 0.95], contrast: 1.05, rich: 1.12, edge: 0.22, glow: 0.7 },
  neft: { dark: [0.97, 1, 1.07], light: [1.05, 1, 0.94], contrast: 1.05, rich: 1.12, edge: 0.2, glow: 0.62 },
  tuz: { dark: [0.98, 0.99, 1.05], light: [1.03, 1, 0.97], contrast: 1.06, rich: 1.12, edge: 0.16, glow: 0.36 },
  samarqand: { dark: [0.97, 1, 1.05], light: [1.03, 1.005, 0.965], contrast: 1.07, rich: 1.12, edge: 0.16, glow: 0.3 },
  shahar: { dark: [1, 1, 1.08], light: [1.02, 0.995, 1.02], contrast: 1.03, rich: 1.14, edge: 0.18, glow: 0.62 },
}

const STEPS = 5
const FULL = 'varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'

/** Kichraytirish: birinchi qadamda faqat yorqin joylar qoladi. Juda yorqin yakka piksel miltillamasligi uchun o'rtacha yorug'lik bo'yicha tortiladi. */
const DOWN = `varying vec2 at; uniform sampler2D from; uniform vec2 px; uniform float first;
  vec3 pick(vec2 o){ vec3 c = min(texture2D(from, at + o * px).rgb, vec3(24.));
    if (first > .5) { float l = max(c.r, max(c.g, c.b)); float soft = clamp(l - .82, 0., .5); c *= max(l - 1.07, soft * soft * 1.) / max(l, 1e-4); c /= 1. + max(c.r, max(c.g, c.b)) * .5; }
    return max(c, 0.); }
  void main(){ gl_FragColor = vec4(pick(vec2(0.)) * .25 + (pick(vec2(-1., -1.)) + pick(vec2(1., -1.)) + pick(vec2(-1., 1.)) + pick(vec2(1., 1.))) * .1875, 1.); }`
/** Kattalashtirish: har pog'ona o'zidan kichigining nurini qo'shib oladi. */
const UP = `varying vec2 at; uniform sampler2D from; uniform vec2 px; uniform float gain;
  void main(){ vec3 c = texture2D(from, at).rgb * 4.;
    for (int i = 0; i < 4; i++) { vec2 s = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.); vec2 t = vec2(s.x + s.y, s.y - s.x);
      c += texture2D(from, at + s * px).rgb * 2. + texture2D(from, at + t * px).rgb; }
    gl_FragColor = vec4(c / 16. * gain, 1.); }`

/** Quyosh atrofidagi ochiq osmon: tog', daraxt va mashina o'rnida qorong'i. */
const OPEN = `varying vec2 at; uniform sampler2D from; uniform vec2 px, sun; uniform float wide;
  void main(){
    float a = texture2D(from, at + px * vec2(-1., -1.)).a + texture2D(from, at + px * vec2(1., -1.)).a + texture2D(from, at + px * vec2(-1., 1.)).a + texture2D(from, at + px * vec2(1., 1.)).a;
    vec2 d = (at - sun) * vec2(wide, 1.);
    gl_FragColor = vec4(clamp(1. - a * .25, 0., 1.) * (exp(-dot(d, d) * 9.) + .25 * exp(-dot(d, d) * 1.6)), 0., 0., 1.); }`
/** Nurni quyoshdan tashqariga cho'zadi: to'siq ortida soyali yo'lak qoladi. */
const RAYS = `varying vec2 at; uniform sampler2D from; uniform vec2 sun; uniform float reach;
  void main(){ vec2 go = (sun - at) * reach / 12.; float sum = 0., all = 0.;
    for (int i = 0; i < 12; i++) { float k = 1. - float(i) / 16.; sum += texture2D(from, at + go * float(i)).r * k; all += k; }
    gl_FragColor = vec4(sum / all, 0., 0., 1.); }`

/**
 * Tirqish soyasi (faqat «Qiyin» grafikada): mashina tagi, g'ildirak qanoti, daraxt ostidagi burchaklar tabiiy qorayadi.
 * Har piksel atrofidagi chuqurlik yarim sferada to'qqiz nuqtada tekshiriladi.
 */
const NOOK = `varying vec2 at; uniform sampler2D deep; uniform vec2 px, lens; uniform vec2 span;
  float far(vec2 uv){ float z = texture2D(deep, uv).r * 2. - 1.; return 2. * span.x * span.y / (span.y + span.x - z * (span.y - span.x)); }
  vec3 spot(vec2 uv){ float d = far(uv); return vec3((uv * 2. - 1.) * lens * d, -d); }
  void main(){
    vec3 p = spot(at);
    if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
    vec3 r = spot(at + vec2(px.x, 0.)) - p, l = p - spot(at - vec2(px.x, 0.)), u = spot(at + vec2(0., px.y)) - p, d = p - spot(at - vec2(0., px.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float reach = .55 + -p.z * .012, turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, sum = 0.;
    for (int i = 0; i < 9; i++) {
      float k = (float(i) + .5) / 9., a = turn + float(i) * 2.39996;
      vec3 v = spot(at + vec2(cos(a), sin(a)) * sqrt(k) * reach / (lens * -p.z * 2.)) - p;
      float len = length(v);
      sum += max(dot(n, v) / max(len, 1e-3) - .12, 0.) * (1. - smoothstep(reach * .7, reach * 1.7, len));
    }
    float ao = clamp(1. - sum / 9. * 2.1, 0., 1.);
    gl_FragColor = vec4(mix(ao, 1., smoothstep(55., 90., -p.z)), 0., 0., 1.); }`
/** Donador soyani silliqlaydi; chuqurligi boshqa joydan rang olinmaydi, shuning uchun qirralar toza qoladi. */
const CALM = `varying vec2 at; uniform sampler2D from, deep; uniform vec2 px; uniform vec2 span;
  float far(vec2 uv){ float z = texture2D(deep, uv).r * 2. - 1.; return 2. * span.x * span.y / (span.y + span.x - z * (span.y - span.x)); }
  void main(){ float here = far(at), sum = 0., all = 0.;
    for (int i = 0; i < 9; i++) { vec2 uv = at + vec2(float(i - i / 3 * 3) - 1., float(i / 3) - 1.) * px * 1.5; float w = max(0., 1. - abs(far(uv) - here) / (here * .02 + .06)) + 1e-4; sum += texture2D(from, uv).r * w; all += w; }
    gl_FragColor = vec4(sum / all, 0., 0., 1.); }`

const LAST = `varying vec2 at; uniform sampler2D frame, halo, rays, nooks; uniform float nook; uniform vec3 dark, light, beam; uniform vec4 tone; uniform float glow, wide, soft; uniform vec4 rush; uniform vec2 way, px;
  uniform sampler2D deep; uniform vec2 span, lens; uniform vec4 mist; uniform vec3 sunTint, sunAt; uniform float focus; uniform vec4 low; uniform float drift; uniform mat4 toWorld;
  uniform vec4 lensWet; uniform vec2 sunSpot; uniform float flare, heat;
  float far(vec2 uv){ float z = texture2D(deep, uv).r * 2. - 1.; return 2. * span.x * span.y / (span.y + span.x - z * (span.y - span.x)); }
  #include <common>
  #include <tonemapping_pars_fragment>
  float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  float top(vec3 c){ return max(c.r, max(c.g, c.b)); }
  vec3 near(vec2 uv){ vec3 c = texture2D(frame, uv).rgb; return c / (1. + top(c)); }
  float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
  // Qirra silliqlash: chiziq yo'nalishini qo'shni piksellardan topib, faqat shu yo'nalishda aralashtiradi.
  vec3 smoothed(){
    vec3 m = near(at);
    float a = lum(near(at + vec2(-.5, -.5) * px)), b = lum(near(at + vec2(.5, -.5) * px)), c = lum(near(at + vec2(-.5, .5) * px)), d = lum(near(at + vec2(.5, .5) * px)), e = lum(m);
    float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
    if (hi - lo > max(.02, hi * .1)) {
      vec2 go = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
      go = clamp(go / (min(abs(go.x), abs(go.y)) + max((a + b + c + d) * .03, .008)), -8., 8.) * px;
      vec3 one = .5 * (near(at + go * (1. / 3. - .5)) + near(at + go * (2. / 3. - .5)));
      vec3 two = one * .5 + .25 * (near(at - go * .5) + near(at + go * .5));
      float l = lum(two);
      m = l < lo || l > hi ? one : two;
    }
    return m / max(1. - top(m), .01);
  }
  vec3 spot(vec2 uv){ float d = far(uv); return vec3((uv * 2. - 1.) * lens * d, -d); }
  // Yo'ldagi aks: nur ekrandagi chuqurlik bo'ylab yuradi, nimaga tegsa, o'shaning rangi olinadi. Hech narsaga tegmasa — ufqning o'zi.
  vec4 mirrored(vec3 p, vec3 n, float j){
    vec3 go = reflect(normalize(p), n), q = p;
    float stride = .5 + -p.z * .02;
    vec2 uv = at;
    float gone = 0.; bool met = false;
    for (int i = 0; i < 18; i++) {
      q += go * stride * (i == 0 ? .5 + j * .5 : 1.);
      gone += stride; stride *= 1.25;
      if (q.z > -.2) return vec4(0.);
      vec2 next = q.xy / (-q.z * lens) * .5 + .5;
      if (next.x < 0. || next.x > 1. || next.y > 1. || next.y < 0.) break;
      uv = next;
      float d = far(uv), over = -q.z - d;
      if (over > 0. && over < stride * 1.6 + .4) { met = true; break; }
    }
    // Tekkan joy yarmiga bo'lib aniqlanadi: katta qadamda ham aks zinapoya bo'lmaydi.
    if (met) for (int i = 0; i < 4; i++) {
      stride *= .5;
      q += go * (-q.z > far(uv) ? -stride : stride) * .8;
      uv = q.xy / (-q.z * lens) * .5 + .5;
    }
    vec2 edge = smoothstep(vec2(0.), vec2(.12), uv) * smoothstep(vec2(0.), vec2(.12), 1. - uv);
    // Ishonchsiz joyda aks uzilib qolmaydi, asta so'nadi: nur jism ortiga o'tib ketgan yoki juda uzoqqa borgan bo'lsa.
    float deep_ = abs(-q.z - far(uv)), sure = met ? (1. - smoothstep(.6, 2.6, deep_ / (1. + -q.z * .03))) * (1. - .4 * smoothstep(24., 60., gone)) : 0.;
    // Hech narsaga tegmagan nur orqadagi uzoq manzarani ko'rsatadi: bino va osmon aksi orasida yirtiq chok qolmaydi.
    if (!met && far(uv) > -spot(at).z + 12.) sure = .6;
    if (sure < .01) return vec4(0.);
    // Yuza silliq emas: aks tik yo'nalishda yoyiladi.
    vec4 seen = vec4(0.);
    for (int i = -3; i <= 3; i++) for (int e = -1; e <= 1; e++) {
      vec4 s = texture2D(frame, uv + px * vec2(4. * float(e), 5. * float(i)));
      // Yo'lning o'zi aksda ko'rinmaydi.
      float solid = 1. - smoothstep(1.005, 1.03, s.a);
      seen += vec4(min(s.rgb, vec3(3.)), 1.) * solid;
    }
    return vec4(seen.rgb / max(seen.a, .01), edge.x * edge.y * sure * smoothstep(0., .8, seen.a / 21.));
  }
  float puff(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // Obyektivdagi bitta qator tomchi: xy — og'ish, z — qoplagan joyi. Turgan tomchi asta quriydi, og'iri sirg'alib iz qoldiradi.
  vec3 still_(vec2 uv, float cell, float power){
    vec2 g = uv * cell, id = floor(g), q = fract(g) - .5;
    float a = h1(id + cell), t = lensWet.y * (.1 + .16 * a) + a * 7., b = h1(id + floor(t) * 7.3 + 3.1), life = fract(t);
    if (b > power) return vec3(0.);
    q -= (vec2(h1(id + floor(t) + 1.7), h1(id + floor(t) + 9.2)) - .5) * .5;
    q.y *= .84;
    float r = .09 + .25 * fract(b * 37.) * fract(a * 13.), l = length(q), m = smoothstep(r, r * .62, l) * smoothstep(0., .04, life) * smoothstep(1., .55, life);
    return vec3(-q / r, 1.) * m;
  }
  vec3 running(vec2 uv, float power){
    vec2 g = vec2(uv.x * 9., uv.y * 1.7), id = vec2(floor(g.x), 0.);
    float a = h1(id + 17.), speed = .1 + .16 * a + lensWet.z * .3;
    g.y += lensWet.y * speed + a * 5.; id.y = floor(g.y);
    float b = h1(id + 5.5); if (b > power * .55) return vec3(0.);
    vec2 q = vec2(fract(g.x) - .5, fract(g.y));
    float wave = sin(uv.y * 23. + a * 40.) * .05 + sin(uv.y * 9. + a * 11.) * .07, x = q.x - wave, head = .24;
    vec2 p = vec2(x, (q.y - head) * 5.3);
    float r = .1 + .05 * a, m = smoothstep(r, r * .6, length(p));
    float trail = smoothstep(head, head + .03, q.y) * smoothstep(.98, .3, q.y), beads = smoothstep(.055, .02, length(vec2(x, (fract(uv.y * 30. + a) - .5) * .17))) * trail;
    return vec3(-p / r, 1.) * m + vec3(-x * 14., 0., .8) * beads;
  }
  void main(){
    vec3 drop = vec3(0.);
    vec2 see = at;
    if (lensWet.x > .004) {
      // Tomchilar asosan chetda: mashina va yo'l ochiq qoladi.
      vec2 uv = (at - .5) * vec2(wide, 1.);
      float power = lensWet.x * (.16 + .84 * smoothstep(.2, .62, length((at - vec2(.5, .45)) * vec2(1.1, 1.25))));
      drop = still_(uv, 7., power * .75) + still_(uv + 3.7, 15., power * .9) + running(uv, power);
      see = clamp(at + drop.xy * vec2(.095 / wide, .095), .002, .998);
    }
    if (heat > 0.) {
      float d = far(at);
      if (d < span.y * .95) see += vec2(puff(vec2(at.x * 40., at.y * 70. - drift * 2.6)) - .5, puff(vec2(at.x * 34. + 9., at.y * 60. - drift * 3.1)) - .5) * heat * smoothstep(22., 90., d);
    }
    bool bent = see != at;
    vec3 c = soft > .5 && !bent ? smoothed() : texture2D(frame, see).rgb;
    if (drop.z > .01) {
      // Tomchi kichik linza: ichida manzara teskari va sal xira, tepa qirrasi yaltiraydi.
      c = mix(c, (c + texture2D(frame, see + px * 5.).rgb + texture2D(frame, see - px * 5.).rgb) / 3., min(drop.z, 1.));
      c *= 1. + min(drop.z, 1.) * (.1 - .32 * smoothstep(.45, 1., length(drop.xy)) + .5 * smoothstep(.5, .9, dot(drop.xy, vec2(.45, -.8))));
    }
    if (nook > .5 && !bent) {
      // Tiniqlik: mayda tafsilot (barg, asfalt donasi, kuzov choki) sal o'tkirlashadi, qirralar atrofida oq hoshiya chiqmaydi.
      vec3 round_ = (texture2D(frame, at + vec2(px.x, 0.)).rgb + texture2D(frame, at - vec2(px.x, 0.)).rgb + texture2D(frame, at + vec2(0., px.y)).rgb + texture2D(frame, at - vec2(0., px.y)).rgb) * .25;
      c += clamp((c - round_) * .4, -c * .16, c * .16 + .004);
    }
    // Tirqish soyasi: o'zi nur sochadigan yorqin joylarga tushmaydi.
    if (nook > .5) c *= mix(texture2D(nooks, at).r, 1., smoothstep(.9, 2., top(c)));
    if (nook > .5) {
      float d = far(at), shiny = texture2D(frame, at).a - 1.;
      if (shiny > .03 && shiny < 1.05 && d < 90.) {
        vec3 p = spot(at), a = spot(at + vec2(px.x * 14., 0.)) - spot(at - vec2(px.x * 14., 0.)), b = spot(at + vec2(0., px.y * 8.)) - spot(at - vec2(0., px.y * 8.)), n = normalize(cross(a, b));
        // Keng qadam yuzani silliq o'lchaydi; mashina yoki tanga chetida esa tor qadamga qaytadi.
        if (abs(spot(at + vec2(px.x * 14., 0.)).z + spot(at - vec2(px.x * 14., 0.)).z - 2. * p.z) + abs(spot(at + vec2(0., px.y * 8.)).z + spot(at - vec2(0., px.y * 8.)).z - 2. * p.z) > .12 + d * .02) n = normalize(cross(spot(at + vec2(px.x * 3., 0.)) - p, spot(at + vec2(0., px.y * 3.)) - p));
        vec4 sum = mirrored(p, n, grain(gl_FragCoord.xy));
        sum.rgb *= sum.a;
        float fres = mix(.1, .42, smoothstep(.45, .9, shiny)) + .6 * pow(1. - clamp(dot(normalize(-p), n), 0., 1.), 3.);
        float k = fres * shiny * .85;
        c = c * (1. - sum.a * k * .6) + sum.rgb * k;
      }
      // Kameraga juda yaqin o't va shoxlar fokusdan tashqarida: nigoh mashinada qoladi.
      if (focus > 0.) {
        float off = smoothstep(.74, .4, d / focus);
        if (off > .01) {
          vec3 sum = c; float turn = grain(gl_FragCoord.xy) * 6.283;
          for (int i = 0; i < 12; i++) { float a = turn + float(i) * 2.39996; sum += min(texture2D(frame, at + vec2(cos(a) / wide, sin(a)) * sqrt((float(i) + .5) / 12.) * .011 * off).rgb, vec3(4.)); }
          c = sum / 13.;
        }
      }
      // Havo pardasi: uzoqdagi daraxt va qirlar ufq rangiga singadi, quyosh tomonda iliqroq.
      if (mist.w > 0. && d < span.y * .95) {
        vec3 to = normalize(vec3((at * 2. - 1.) * lens, -1.));
        float warm = pow(max(dot(to, sunAt), 0.), 3.);
        c = mix(c, mist.rgb + sunTint * (.02 + .3 * warm), (1. - exp(-pow(max(d - 24., 0.) / 130., 1.4))) * mist.w);
      }
      // Yer bag'rlab yotgan tuman: past joyda qalin, tepaga ko'tarilgan sari yo'qoladi, sekin suzadi.
      if (low.x > .001 && d < span.y * .95) {
        vec3 w = (toWorld * vec4(spot(at), 1.)).xyz;
        float lump = puff(w.xz * .06 + drift * vec2(.05, .02)) * .65 + puff(w.xz * .19 - drift * vec2(.03, .05)) * .35;
        float thick = low.x * exp(-max(w.y - low.y, 0.) / low.z) * smoothstep(9., 60., d) * smoothstep(.12, .8, lump);
        c = mix(c, mist.rgb * low.w + sunTint * .03, clamp(thick, 0., .85));
      }
    }
    // Tezlik: mashina atrofi tiniq qoladi, chetlar yo'nalish bo'ylab cho'ziladi.
    if (rush.w > .001) {
      vec2 off = at - rush.xy;
      float k = rush.w * smoothstep(rush.z, rush.z + .42, length(off * vec2(wide, 1.)));
      if (k > .001) {
        vec2 go = (dot(way, way) > 0. ? way : off) * k;
        float j = grain(gl_FragCoord.xy);
        vec3 sum = c;
        for (int i = 0; i < 7; i++) sum += min(texture2D(frame, at - go * ((float(i) + j) / 7.)).rgb, vec3(4.));
        c = sum / 8.;
      }
    }
    c += texture2D(halo, at).rgb * glow;
    // Havodagi quyosh nurlari.
    c += beam * texture2D(rays, at).r;
    // Obyektivdagi quyosh yaltirashi: quyosh ochiq turgandagina, xira halqalar va yotiq nur.
    if (flare > .001) {
      float seen = texture2D(rays, clamp(sunSpot, .01, .99)).r * flare;
      vec2 mid = vec2(.5) - sunSpot, k = vec2(wide, 1.);
      for (int i = 0; i < 4; i++) {
        float f = float(i), r = .018 + .03 * fract(f * .73 + .2), l = length((at - sunSpot - mid * (.7 + f * .42)) * k);
        vec3 tone = i == 0 ? vec3(1., .5, .2) : i == 1 ? vec3(.3, .8, .55) : i == 2 ? vec3(.9, .4, .5) : vec3(.35, .5, 1.);
        c += beam * tone * seen * (.045 * smoothstep(r, r * .8, l) + .05 * smoothstep(.006, 0., abs(l - r)));
      }
      vec2 q = (at - sunSpot) * k;
      c += beam * vec3(1., .72, .45) * seen * .5 * exp(-abs(q.y) * 160.) * exp(-abs(q.x) * 3.2);
    }
    c = max(NeutralToneMapping(max(c, 0.)), 0.);
    c = sRGBTransferOETF(vec4(c, 1.)).rgb;
    // Rang ohangi ekran rangida beriladi: soya sovuqroq, yorug' joy iliqroq, o'rtasi joyida.
    float l = dot(c, vec3(.2126, .7152, .0722));
    c *= mix(dark, light, smoothstep(.12, .78, l));
    c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, tone.y);
    vec3 s = c * c * (3. - 2. * c);
    c = mix(c, s, (tone.x - 1.) * 2.6);
    c += tone.w * c * (1. - c);
    vec2 v = (at - .5) * vec2(1.1, 1.);
    c *= 1. - tone.z * smoothstep(.18, .75, dot(v, v) * 1.7);
    gl_FragColor = vec4(c + (grain(gl_FragCoord.xy + 7.) - .5) / 255., 1.);
  }`

/**
 * Tayyor kadrga oxirgi ishlov: yorqin joylar atrofiga nur taraladi, tezlikda chetlar cho'ziladi, so'ng xaritaning rang ohangi beriladi.
 * O'yin yorug'ligi chegarasiz (HDR) rasmga chiziladi, ekran rangiga faqat shu yerda o'tadi. Past grafikada umuman ishlamaydi.
 */
export class Post {
  readonly frame: THREE.WebGLRenderTarget
  private readonly steps: THREE.WebGLRenderTarget[]
  private readonly scene = new THREE.Scene()
  private readonly eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly sheet: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly shafts: THREE.WebGLRenderTarget[]
  private readonly open: THREE.ShaderMaterial
  private readonly ray: THREE.ShaderMaterial
  private readonly beam = new THREE.Color(0)
  private readonly down: THREE.ShaderMaterial
  private readonly up: THREE.ShaderMaterial
  private readonly last: THREE.ShaderMaterial
  private readonly nooks: THREE.WebGLRenderTarget[]
  private readonly nook: THREE.ShaderMaterial
  private readonly calm: THREE.ShaderMaterial
  private readonly now: Grade = structuredClone(HALL)
  private speed = 0
  private lift = 0

  /** Kuchli videokartada qirralar chizish paytida silliqlanadi, qolganlarida — oxirgi ishlovda: bu bir necha barobar yengil. */
  fine = false
  /** Qurilma ulgurmayapti: qirra silliqlash ikki barobar yengil. */
  lean = false

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.frame = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, stencilBuffer: true })
    this.steps = Array.from({ length: STEPS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    this.shafts = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) =>
      new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, toneMapped: false })
    this.down = make(DOWN, { from: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
    this.up = make(UP, { from: { value: null }, px: { value: new THREE.Vector2() }, gain: { value: 1 } }, THREE.AdditiveBlending)
    const sun = { value: new THREE.Vector2() }
    const wide = { value: 1 }
    this.open = make(OPEN, { from: { value: this.frame.texture }, px: { value: new THREE.Vector2() }, sun, wide })
    this.ray = make(RAYS, { from: { value: null }, sun, reach: { value: 0 } })
    this.last = make(LAST, {
      rays: { value: this.shafts[0].texture }, beam: { value: this.beam },
      frame: { value: this.frame.texture }, halo: { value: this.steps[0].texture }, dark: { value: new THREE.Vector3(1, 1, 1) }, light: { value: new THREE.Vector3(1, 1, 1) },
      tone: { value: new THREE.Vector4(1, 1, 0, 0) }, glow: { value: 0 }, soft: { value: 0 }, px: { value: new THREE.Vector2() }, wide, rush: { value: new THREE.Vector4(0.5, 0.5, 0.2, 0) }, way: { value: new THREE.Vector2() },
      toneMappingExposure: { value: 1 },
    })
    this.nooks = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }))
    const [span, px] = [{ value: new THREE.Vector2() }, { value: new THREE.Vector2() }]
    this.nook = make(NOOK, { deep: { value: null }, px, lens: { value: new THREE.Vector2() }, span })
    this.calm = make(CALM, { from: { value: this.nooks[0].texture }, deep: { value: null }, px, span })
    Object.assign(this.last.uniforms, {
      nooks: { value: this.nooks[1].texture }, nook: { value: 0 }, deep: this.nook.uniforms.deep, span, lens: this.nook.uniforms.lens,
      mist: { value: new THREE.Vector4() }, sunTint: { value: new THREE.Color(0) }, sunAt: { value: new THREE.Vector3(0, 0, -1) }, focus: { value: 0 },
      low: { value: new THREE.Vector4(0, 0, 1, 1) }, drift: { value: 0 }, toWorld: { value: new THREE.Matrix4() },
      lensWet: { value: new THREE.Vector4() }, sunSpot: sun, flare: { value: 0 }, heat: { value: 0 },
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.sheet = new THREE.Mesh(g, this.last)
    this.sheet.frustumCulled = false
    this.scene.add(this.sheet)
  }

  /** Ekran o'lchami, piksel. */
  resize(w: number, h: number): void {
    const samples = !this.fine ? 0 : this.lean || w * h > 4.5e6 ? 2 : 4
    if (this.fine !== !!this.frame.depthTexture) {
      this.frame.dispose()
      this.frame.depthTexture?.dispose()
      this.frame.depthTexture = this.fine ? stencilDepth(w, h) : null
      this.nook.uniforms.deep.value = this.calm.uniforms.deep.value = this.frame.depthTexture
    }
    this.nook.uniforms.px.value.set(2.5 / w, 2.5 / h)
    this.nooks.forEach((t) => (this.fine ? t.setSize(Math.ceil(w / 2.5), Math.ceil(h / 2.5)) : t.setSize(4, 4)))
    if (this.frame.samples !== samples) { this.frame.dispose(); this.frame.samples = samples }
    this.frame.setSize(w, h)
    this.steps.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
    this.shafts.forEach((t) => t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)))
    this.open.uniforms.px.value.set(1 / w, 1 / h)
    this.last.uniforms.wide.value = w / h
    this.last.uniforms.soft.value = samples ? 0 : 1
    this.last.uniforms.px.value.set(1 / w, 1 / h)
  }

  /** map — null bo'lsa yopiq bino. `night` — 0 kunduz, 1 tun: qorong'ida nur kuchliroq taraladi. */
  look(map: MapId | null, night: number, dt: number): void {
    const to = map ? GRADES[map] : HALL
    const k = dt > 0 ? 1 - Math.exp(-3 * dt) : 1
    const n = this.now
    for (const i of [0, 1, 2]) { n.dark[i] += (to.dark[i] - n.dark[i]) * k; n.light[i] += (to.light[i] - n.light[i]) * k }
    n.contrast += (to.contrast - n.contrast) * k
    n.rich += (to.rich - n.rich) * k
    n.edge += (to.edge - n.edge) * k
    this.lift += ((map ? 0.16 * night : 0) - this.lift) * k
    n.glow += (to.glow * (map ? 0.75 + 0.45 * night : 1) - n.glow) * k
  }

  /** Quyosh yoki oyning ekrandagi joyi va nurining rangi; qora — nur yo'q. */
  sun(x: number, y: number, color: THREE.Color): void {
    this.open.uniforms.sun.value.set(x, y)
    this.beam.copy(color)
  }

  private readonly sunWay = new THREE.Vector3()
  /** Havo pardasi («Qiyin»): `power` — kuchi, `focus` — kameradan mashinagacha masofa, 0 — hamma narsa tiniq. */
  veil(power: number, color: THREE.Color, sun: THREE.Color, way: THREE.Vector3, focus: number): void {
    const u = this.last.uniforms
    u.mist.value.set(color.r, color.g, color.b, power)
    u.sunTint.value.copy(sun)
    this.sunWay.copy(way)
    u.focus.value = focus
  }
  /** Yer bag'rlagan tuman: quyuqligi, yo'l sathi, qalinligi (m), rangining yorug'ligi. */
  ground(power: number, y: number, tall: number, bright: number, time: number): void {
    this.last.uniforms.low.value.set(power, y, tall, bright)
    this.last.uniforms.drift.value = time
  }
  /** Obyektivdagi suv: yomg'irda tez to'planadi, keyin asta quriydi. `power` 0…1, `fast` — shamol haydashi, `hot` — jazirama titrashi (faqat «Qiyin»), `flare` — quyosh yaltirashi. */
  glass(power: number, fast: number, hot: number, flare: number, dt: number): void {
    const u = this.last.uniforms, w = u.lensWet.value as THREE.Vector4
    w.x += (power - w.x) * (dt > 0 ? 1 - Math.exp(-(power > w.x ? 0.9 : 0.35) * dt) : 1)
    if (w.x < 0.004) w.x = 0
    w.y += dt * (1 + fast)
    w.z = fast
    u.heat.value = this.fine ? hot : 0
    u.flare.value = this.fine ? flare : 0
  }
  /** Garajda havo pardasi va yaqin xiralik yo'q. */
  unveil(): void {
    this.last.uniforms.mist.value.w = this.last.uniforms.focus.value = this.last.uniforms.low.value.x = this.last.uniforms.lensWet.value.x = this.last.uniforms.heat.value = this.last.uniforms.flare.value = 0
  }

  /** Tezlik xiraligi: `power` 0…1, `x`, `y` — mashinaning ekrandagi joyi, `side` — yon kamera (hamma narsa bir tomonga cho'ziladi). */
  rush(power: number, x: number, y: number, side: boolean, dt: number): void {
    this.speed += (power - this.speed) * (dt > 0 ? 1 - Math.exp(-(power > this.speed ? 5 : 3) * dt) : 1)
    this.last.uniforms.rush.value.set(x, y, side ? 0.3 : 0.2, this.speed * (side ? 1 : 0.045))
    this.last.uniforms.way.value.set(side ? 0.016 : 0, 0)
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.sheet.material = m
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.scene, this.eye)
  }

  /** Chizilgan kadrni ekranga chiqaradi. */
  show(camera: THREE.PerspectiveCamera): void {
    const { renderer, steps, down, up, last, now } = this
    const [clear, shadows] = [renderer.autoClear, renderer.shadowMap.autoUpdate]
    renderer.autoClear = false
    renderer.shadowMap.autoUpdate = false
    steps.forEach((t, i) => {
      const from = i ? steps[i - 1] : this.frame
      down.uniforms.from.value = from.texture
      down.uniforms.px.value.set(1 / from.width, 1 / from.height)
      down.uniforms.first.value = i ? 0 : 1
      this.pass(down, t)
    })
    for (let i = STEPS - 1; i > 0; i--) {
      up.uniforms.from.value = steps[i].texture
      up.uniforms.px.value.set(1 / steps[i].width, 1 / steps[i].height)
      up.uniforms.gain.value = 0.92
      this.pass(up, steps[i - 1])
    }
    last.uniforms.nook.value = +this.fine
    if (this.fine) {
      this.nook.uniforms.span.value.set(camera.near, camera.far)
      this.nook.uniforms.lens.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5])
      last.uniforms.sunAt.value.copy(this.sunWay).transformDirection(camera.matrixWorldInverse)
      last.uniforms.toWorld.value.copy(camera.matrixWorld)
      this.pass(this.nook, this.nooks[0])
      this.pass(this.calm, this.nooks[1])
    }
    if (this.fine && Math.max(this.beam.r, this.beam.g, this.beam.b) > 0.004) {
      const [a, b] = this.shafts
      this.pass(this.open, a)
      this.ray.uniforms.from.value = a.texture
      this.ray.uniforms.reach.value = 0.1
      this.pass(this.ray, b)
      this.ray.uniforms.from.value = b.texture
      this.ray.uniforms.reach.value = 0.92
      this.pass(this.ray, a)
    } else this.beam.setScalar(0)
    const u = last.uniforms
    u.dark.value.set(...now.dark)
    u.light.value.set(...now.light)
    // «Oʻrtacha»da rang ohangi yengil, «Qiyin»da kinodagidek to'liq.
    const k = this.fine ? 1.25 : 0.45
    u.tone.value.set(1 + (now.contrast - 1) * k, 1 + (now.rich - 1) * k, now.edge * k, this.lift)
    u.glow.value = now.glow * (this.fine ? 1.35 : 0.55)
    u.toneMappingExposure.value = renderer.toneMappingExposure
    this.pass(last, null)
    renderer.autoClear = clear
    renderer.shadowMap.autoUpdate = shadows
  }

  dispose(): void {
    for (const t of [this.frame, ...this.steps, ...this.shafts, ...this.nooks]) t.dispose()
    this.frame.depthTexture?.dispose()
    for (const m of [this.down, this.up, this.last, this.open, this.ray, this.nook, this.calm]) m.dispose()
    this.sheet.geometry.dispose()
  }
}

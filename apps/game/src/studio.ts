import * as THREE from 'three'

/**
 * Avtomobil suratga olinadigan studiya: tepada uzun yumshoq panel, orqada ikkinchisi, atrofda xira devor.
 * Panellar chetlari yumshoq, shuning uchun lakda ular silliq bitta chiziq bo'lib ko'rinadi.
 */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const s = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p;
      float band(float v, float a, float b, float soft){ return smoothstep(a - soft, a + soft, v) * (1. - smoothstep(b - soft, b + soft, v)); }
      void main(){
        vec3 d = normalize(p);
        // Devor: ufqda yorug'roq, tepaga qarab qorong'ilashadi; pol ufqqa yaqin joyda sal yorug'.
        vec3 c = d.y > 0. ? mix(vec3(.17,.178,.19), vec3(.03,.032,.036), smoothstep(0., .5, d.y)) : mix(vec3(.075,.076,.08), vec3(.012), smoothstep(0., -.35, d.y));
        c *= mix(1., smoothstep(-.06, .02, d.y), .35);
        if (d.y > .02) {
          vec2 q = d.xz / d.y * 4.2;
          c += vec3(1., .985, .96) * 3.4 * band(q.x, -6.5, 6.5, 1.1) * band(q.y, 1.1, 3.1, .3);
          c += vec3(.86, .93, 1.) * 1.5 * band(q.x, -5.5, 5.5, 1.1) * band(q.y, -4.6, -2.4, .4);
        }
        // Ikki uchda tik panellar: old va orqa oyna, fara va panjarani yoritadi.
        float a = atan(d.z, d.x);
        c += vec3(.95, .97, 1.) * 1.1 * band(abs(a), .28, .62, .07) * band(d.y, .06, .5, .05);
        c += vec3(1., .93, .85) * .7 * band(abs(a), 2.45, 2.8, .08) * band(d.y, .06, .42, .05);
        gl_FragColor = vec4(c, 1.); }`,
  }))
  s.add(dome)
  const map = pmrem.fromScene(s, 0.008).texture
  dome.geometry.dispose()
  dome.material.dispose()
  pmrem.dispose()
  return map
}

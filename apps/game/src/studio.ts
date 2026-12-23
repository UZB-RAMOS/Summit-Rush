import * as THREE from 'three'

/** Qorong'i studiya aksi: faqat bir nechta xira katta panel. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const s = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p;
      float blob(vec3 c, float w){ return smoothstep(w, 1., dot(p, normalize(c))); }
      void main(){ vec3 c = mix(vec3(.012,.012,.014), vec3(.055,.056,.06), smoothstep(-.1,.9,p.y));
        c += vec3(.95,.97,1.) * blob(vec3(.1,1.,.35), .8) * .9 + vec3(.7,.75,.82) * blob(vec3(-1.,.35,-.5), .86) * .5 + vec3(.9,.8,.7) * blob(vec3(1.,.3,.6), .9) * .35;
        gl_FragColor = vec4(c * step(-.02, p.y) + vec3(.01) , 1.); }`,
  }))
  s.add(dome)
  const map = pmrem.fromScene(s, 0.03).texture
  dome.geometry.dispose()
  dome.material.dispose()
  pmrem.dispose()
  return map
}

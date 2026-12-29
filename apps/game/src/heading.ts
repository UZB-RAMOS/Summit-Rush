import type * as THREE from 'three'

/**
 * Mashina qismlari yo'l tekisligida (x, y) turadi; yonga siljish va burilish butun mashinaga birdaniga beriladi.
 * `turn` — tik o'q atrofida burilish, rad: x nuqtasi `at` ga ko'chadi.
 */
export const heading = (m: THREE.Matrix4, x: number, z: number, turn: number, at = x): THREE.Matrix4 =>
  m.makeRotationY(turn).setPosition(at - x * Math.cos(turn), 0, z + x * Math.sin(turn))

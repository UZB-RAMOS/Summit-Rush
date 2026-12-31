import * as THREE from 'three'

/**
 * Nur qo'shib chiziladigan narsalar. Kadrning alfa kanalida yuzaning yaltiroqligi turadi (post.ts dagi yo'l aksi shundan o'qiydi),
 * shuning uchun nur faqat rangga qo'shiladi: oddiy AdditiveBlending alfani ham oshirib, aksni o'sha joyda o'chirib qo'yardi.
 */
export const GLOW = {
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const

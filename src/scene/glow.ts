import * as THREE from 'three';

/** Up to six recent touches, each with a place it started from and an age in seconds of screen time. */
export const MAX = 6;

export interface GlowUniforms {
  uFrom: { value: THREE.Vector3[] };
  uAge: { value: number[] };
  uTau: { value: number };
  uSpeed: { value: number };
  uGlow: { value: THREE.Color };
  uGain: { value: number };
}

export const glowUniforms = (hex: number, speed: number): GlowUniforms => ({
  uFrom: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) },
  uAge: { value: new Array(MAX).fill(-1) },
  uTau: { value: 3 },
  uSpeed: { value: speed },
  uGlow: { value: new THREE.Color(hex) },
  uGain: { value: 1 },
});

/** The trace of each touch: it spreads out from the touched hair, then fades with the model's own time constant. */
export const GLOW_GLSL = /* glsl */ `
  uniform vec3 uFrom[${MAX}];
  uniform float uAge[${MAX}];
  uniform float uTau, uSpeed, uGain;
  uniform vec3 uGlow;
  vec2 traceAt(vec3 p) {
    float sum = 0.0, front = 0.0;
    for (int i = 0; i < ${MAX}; i++) {
      if (uAge[i] < 0.0) continue;
      float late = uAge[i] - distance(p, uFrom[i]) / uSpeed;
      sum += smoothstep(0.0, 0.16, late) * exp(-max(late, 0.0) / uTau);
      front += exp(-pow((late - 0.05) * 11.0, 2.0)) * step(uAge[i], 2.0);
    }
    return vec2(1.35 * sum / (1.0 + 0.35 * sum), front);
  }
`;

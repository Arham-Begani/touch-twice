import * as THREE from 'three';
import { GLOW_GLSL, glowUniforms, type GlowUniforms } from './glow';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/** A tapering tube that remembers how far along the cell each vertex is. */
function limb(points: THREE.Vector3[], r0: number, r1: number, along: [number, number], segs = 40) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, segs, 1, 10);
  const p = g.attributes.position, n = g.attributes.normal, path = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const s = Math.floor(i / 11) / segs, c = curve.getPointAt(Math.min(1, s)), r = THREE.MathUtils.lerp(r0, r1, s ** 0.7) * (1 + 0.07 * Math.sin(s * 40 + points[0].x * 9));
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r);
    path[i] = THREE.MathUtils.lerp(along[0], along[1], s);
  }
  g.setAttribute('aPath', new THREE.BufferAttribute(path, 1));
  return g;
}

function material(g: GlowUniforms, spike: { value: number }) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xd9795a, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, g, { uSpike: spike });
    s.vertexShader = 'attribute float aPath; varying float vPath; varying vec3 vPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPath = aPath; vPos = position;');
    s.fragmentShader = `varying float vPath; varying vec3 vPos; uniform float uSpike;\n${GLOW_GLSL}` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 tr = traceAt(vPos); tr.x = 1.35 * tr.x / (1.0 + 0.35 * tr.x);
      float body = smoothstep(0.75, 0.0, vPath);
      diffuseColor.rgb *= 1.0 - 0.85 * clamp((tr.x * 0.8 + tr.y) * body, 0.0, 1.0);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uGlow * uGain * (tr.x * 0.56 * body + tr.y * 0.5 * body);
      float d = vPath - uSpike;
      float pulse = exp(-d * d * (d > 0.0 ? 160.0 : 26.0)) * step(0.0, uSpike);
      totalEmissiveRadiance += mix(vec3(1.0, 0.86, 0.42), uGlow, 0.45) * pulse * 1.7;
      float rimLight = pow(1.0 - max(0.0, dot(normalize(vViewPosition), normal)), 2.6);
      totalEmissiveRadiance += vec3(0.62, 0.36, 0.85) * rimLight * 0.35;
    `);
  };
  return m;
}

export class Nerve {
  group = new THREE.Group();
  glow = glowUniforms(0xc4f24e, 4.6);
  /** Where the spike is along the cell: below 0 means none. */
  spike = { value: -1 };
  private meshes: THREE.Mesh[] = [];
  private knobs: THREE.Mesh[] = [];
  private flash = [0, 0, 0, 0];
  private at: THREE.Vector3[] = [];

  constructor() {
    const mat = material(this.glow, this.spike), rnd = seeded(41);
    const add = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, mat); this.meshes.push(m); this.group.add(m); };
    const soma = new THREE.IcosahedronGeometry(0.56, 24);
    const p = soma.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = v.clone().normalize(); v.multiplyScalar(1 + 0.09 * Math.sin(d.x * 5 + 1) + 0.07 * Math.sin(d.y * 7) + 0.06 * Math.cos(d.z * 6) + 0.12 * Math.max(0, d.x) ** 4); p.setXYZ(i, v.x, v.y, v.z); }
    soma.computeVertexNormals();
    soma.setAttribute('aPath', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    add(soma);
    const arms = [V(-0.9, 0.75, 0.3), V(-0.55, 0.95, -0.55), V(-1, -0.1, 0.55), V(-0.85, -0.7, 0.05), V(0.15, 1, 0.25), V(-0.2, -0.95, 0.5), V(-0.7, 0.2, -0.9)];
    arms.forEach((d, i) => {
      const dir = d.clone().normalize(), end = dir.clone().multiplyScalar(1.5 + 0.35 * rnd());
      const wob = () => V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.34);
      const mid = dir.clone().multiplyScalar(0.95).add(wob());
      add(limb([dir.clone().multiplyScalar(0.34), dir.clone().multiplyScalar(0.62), mid, end], 0.17, 0.052, [0, 0]));
      for (let k = 0; k < 3; k++) {
        const out = dir.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.7)).normalize(), tip = end.clone().addScaledVector(out, 0.55 + 0.45 * rnd());
        add(limb([end.clone().lerp(mid, 0.12), end.clone().addScaledVector(out, 0.24), tip.clone().add(wob().multiplyScalar(0.25))], 0.05, 0.016, [0, 0], 20));
        if (k === 0 && i < 4) this.at.push(tip);
      }
    });
    const axon = [V(0.42, -0.05, 0), V(0.9, -0.16, 0.06), V(1.7, -0.02, 0.16), V(2.7, -0.3, 0), V(3.7, -0.12, -0.3), V(4.9, -0.45, -0.2)];
    add(limb(axon, 0.17, 0.07, [0, 0.82], 90));
    for (let k = 0; k < 5; k++) {
      const a = axon[5], e = a.clone().add(V(0.7 + 0.35 * rnd(), (k - 2) * 0.32, (rnd() - 0.5) * 0.9));
      add(limb([a, a.clone().lerp(e, 0.5).add(V(0, 0.08, 0.05)), e], 0.066, 0.03, [0.82, 1], 20));
      const b = new THREE.SphereGeometry(0.085, 16, 12).translate(e.x, e.y, e.z); b.setAttribute('aPath', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count).fill(1), 1)); add(b);
    }
    const inMat = () => new THREE.MeshPhysicalMaterial({ color: 0x8fb7ff, roughness: 0.35, clearcoat: 0.6, emissive: 0x3f6fe0, emissiveIntensity: 0.25 });
    this.at.forEach((tip) => {
      const out = tip.clone().normalize(), m = inMat();
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 16), m); knob.position.copy(tip).addScaledVector(out, 0.17); knob.scale.set(1, 1, 0.8); this.knobs.push(knob); this.group.add(knob);
      const c = new THREE.CatmullRomCurve3([knob.position.clone(), knob.position.clone().addScaledVector(out, 0.7).add(V(0, 0.2, 0.1)), knob.position.clone().addScaledVector(out, 2.6).add(V(-0.8, 0.5, 0))]);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.036, 8), m); this.group.add(cord);
    });
  }

  get pickable() { return [...this.meshes, ...this.knobs]; }
  nearest(p: THREE.Vector3) { let b = 0, d = Infinity; this.at.forEach((q, i) => { const e = q.distanceTo(p); if (e < d) { d = e; b = i; } }); return b; }
  source(i: number) { return this.at[i % this.at.length]; }
  touch(i: number) { this.flash[i % 4] = 1; }

  update(dt: number) {
    this.flash = this.flash.map((f) => f * Math.exp(-dt * 4));
    this.knobs.forEach((k, i) => { (k.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.25 + 2.4 * this.flash[i]; k.scale.setScalar(1 + 0.35 * this.flash[i]); });
    if (this.spike.value >= 0) { this.spike.value += dt * 0.85; if (this.spike.value > 1.5) this.spike.value = -1; }
  }
}

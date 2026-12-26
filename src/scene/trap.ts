import * as THREE from 'three';
import { GLOW_GLSL, glowUniforms, type GlowUniforms } from './glow';

const L = 1.5;
const TEETH = 17;
export const HAIRS = [[-0.34, 0.4], [0.34, 0.4], [0.02, 0.66]] as const;
const UP = new THREE.Vector3(0, 1, 0);
const mix = THREE.MathUtils.lerp;

const width = (u: number) => 1.22 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.5)), 0.62);

/** A point on a lobe. u runs along the midrib, v from the midrib to the rim, c is 0 open to 1 shut. */
function lobe(side: number, u: number, v: number, c: number, out: THREE.Vector3) {
  const w = width(u);
  const a0 = mix(0.42, 0.86, Math.min(1, c * 1.15));
  const a1 = mix(1.22, -0.74, c);
  const k = a1 - a0 || 1e-4;
  const a = a0 + k * v;
  const y = (w * (Math.sin(a) - Math.sin(a0))) / k;
  const z = (w * (Math.cos(a0) - Math.cos(a))) / k;
  const ripple = 0.022 * Math.sin(u * 17 + side) * v ** 7 * (1 - c * 0.6);
  return out.set(L * u * (1 + 0.11 * v * (1 - c * 0.4)), 0.1 * u * u + y + ripple, side * (0.035 + z));
}

const LOBE_VERT = `
  attribute vec2 aUv; attribute vec3 aFlat; varying vec2 vLobe; varying vec3 vFlat;
`;

function lobeMaterial(g: GlowUniforms) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.35 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, g);
    s.vertexShader = LOBE_VERT + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLobe = aUv; vFlat = aFlat;');
    s.fragmentShader = `varying vec2 vLobe; varying vec3 vFlat;\n${GLOW_GLSL}
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      // Nearest cell: x is its own random number, y is how far this point is from the cell's wall.
      vec2 tissue(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)); vec2 o = g + 0.5 + 0.7 * (vec2(h21(i + g), h21(i + g + 19.0)) - 0.5) - f; float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 53.0); } else if (d < d2) d2 = d; }
        return vec2(id, sqrt(d2) - sqrt(d1)); }
      float gland(vec2 p){ vec2 i = floor(p), f = fract(p) - 0.5; vec2 o = (vec2(h21(i), h21(i + 7.0)) - 0.5) * 0.5; return smoothstep(0.24, 0.08, length(f - o)); }
    ` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float u = vLobe.x, v = vLobe.y;
        bool inner = !gl_FrontFacing;
        vec3 green = mix(vec3(0.17, 0.30, 0.045), vec3(0.36, 0.50, 0.08), v);
        vec3 flesh = mix(vec3(0.72, 0.045, 0.10), vec3(0.50, 0.008, 0.05), smoothstep(0.1, 0.75, v));
        flesh = mix(flesh, vec3(0.86, 0.27, 0.17), smoothstep(0.22, 0.0, v) * 0.7);
        float rim = smoothstep(0.80, 0.92, v + 0.02 * sin(u * 40.0));
        float vein = pow(abs(sin(u * 21.0 + v * 1.4)), 26.0) * smoothstep(0.05, 0.3, v);
        float dots = gland(vFlat.xy * 34.0) * (1.0 - rim);
        vec3 face = mix(flesh, green, rim);
        face = mix(face, face * 0.72, vein * 0.55);
        face = mix(face, vec3(0.45, 0.0, 0.06), dots * 0.6);
        vec3 back = mix(green, vec3(0.62, 0.30, 0.16), 0.22 + 0.2 * sin(u * 9.0) * v);
        back = mix(back, back * 0.8, vein);
        diffuseColor.rgb = inner ? face : back;
        vec2 tr = traceAt(vFlat);
        // Glowing tissue swaps its own colour for the glow, so lime stays lime over red.
        // Each cell goes dark at its own moment, so 60% remembered means about 60% of the cells are lit.
        vec2 cellAt = tissue(vFlat.xy * 16.0);
        float want = 0.04 + 0.94 * cellAt.x;
        float on = smoothstep(want - 0.05, want + 0.05, tr.x) * (0.62 + 0.38 * smoothstep(0.0, 0.16, cellAt.y));
        float lit = clamp(uGain * (inner ? 1.0 : 0.7) * (on * 0.95 + tr.y), 0.0, 1.0);
        diffuseColor.rgb *= 1.0 - 0.92 * lit;
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.16, dots * 0.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * uGain * (inner ? 1.0 : 0.6) * (on * (0.5 + 0.06 * vein + 0.1 * dots) * (1.0 + 0.25 * min(tr.x - 1.0, 1.0) * step(1.0, tr.x)) + tr.y * 0.5);
        vec3 toLight = normalize(vec3(0.4, 0.9, -0.3));
        totalEmissiveRadiance += diffuseColor.rgb * 0.13 * pow(max(0.0, dot(normalize(vViewPosition), normal)), 1.5);
      `);
  };
  return m;
}

function lobeGeometry(nu: number, nv: number, side: number) {
  const geo = new THREE.BufferGeometry();
  const n = (nu + 1) * (nv + 1);
  const uv = new Float32Array(n * 2), flat = new Float32Array(n * 3);
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const k = i * (nv + 1) + j, s = (i / nu) * 2 - 1, u = Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.35) * 0.999, v = j / nv;
    uv.set([u, v], k * 2);
    flat.set([L * u, side * width(u) * v, 0], k * 3);
    if (i < nu && j < nv) {
      const a = k, b = k + 1, c = k + nv + 1, d = c + 1;
      index.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aFlat', new THREE.BufferAttribute(flat, 3));
  geo.setIndex(index);
  return geo;
}

const toothGeometry = () => {
  const g = new THREE.ConeGeometry(0.034, 1, 7, 7).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.13 * p.getY(i) ** 2);
  g.computeVertexNormals();
  return g;
};

export class Trap {
  group = new THREE.Group();
  glow = glowUniforms(0xc4f24e, 3.4);
  close = 0;
  private lobes: { mesh: THREE.Mesh; side: number }[] = [];
  private teeth: THREE.InstancedMesh;
  private hairs: THREE.Mesh[] = [];
  private bend = new Array(6).fill(0);
  private last = -1;
  private stirred = false;

  constructor(detail = 1) {
    const mat = lobeMaterial(this.glow);
    for (const side of [1, -1]) {
      const mesh = new THREE.Mesh(lobeGeometry(Math.round(56 * detail), Math.round(26 * detail), side), mat);
      mesh.castShadow = mesh.receiveShadow = detail === 1;
      mesh.frustumCulled = false;
      this.lobes.push({ mesh, side });
      this.group.add(mesh);
    }
    const toothMat = new THREE.MeshPhysicalMaterial({ color: 0x86a02c, roughness: 0.5, clearcoat: 0.25, emissive: 0x4f6412, emissiveIntensity: 0.18 });
    this.teeth = new THREE.InstancedMesh(toothGeometry(), toothMat, TEETH * 2);
    this.teeth.castShadow = detail === 1;
    this.teeth.frustumCulled = false;
    this.group.add(this.teeth);
    const hairGeo = new THREE.ConeGeometry(0.014, 0.27, 7, 4).translate(0, 0.135, 0);
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b0710, roughness: 0.35 });
    if (detail === 1) for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(hairGeo, hairMat); h.castShadow = true; this.hairs.push(h); this.group.add(h); }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map((u) => new THREE.Vector3(L * u, 0.1 * u * u - 0.02, 0))), 30, 0.062, 8), new THREE.MeshPhysicalMaterial({ color: 0x86a03a, roughness: 0.5 }));
    this.group.add(rib);
    for (const e of [1, -1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), rib.material); cap.scale.set(1.3, 1, 1); cap.position.set(e * L * 0.985, 0.085, 0); this.group.add(cap); }
    this.pose(0);
  }

  get pickable() { return this.lobes.map((l) => l.mesh); }

  /** Where a hair's tip is, in the trap's own space. */
  tip(i: number, out = new THREE.Vector3()) { const h = this.hairs[i]; return out.set(0, 0.26, 0).applyQuaternion(h.quaternion).add(h.position); }

  nearestHair(p: THREE.Vector3) {
    let best = 0, d = Infinity;
    this.hairs.forEach((h, i) => { const q = h.position.distanceTo(p); if (q < d) { d = q; best = i; } });
    return best;
  }

  /** Flat-lobe address of a hair, used as the centre of its glow. */
  source(i: number) { const [u, v] = HAIRS[i % 3]; return new THREE.Vector3(L * u, (i < 3 ? 1 : -1) * width(u) * v, 0); }

  touch(i: number) { this.bend[i] = 1; }

  update(dt: number) {
    let moving = false;
    this.bend = this.bend.map((b) => { if (b > 0.002) moving = true; return b * Math.exp(-dt * 5); });
    if (this.close !== this.last) this.pose(this.close);
    if (moving || this.stirred) { this.poseHairs(this.close); this.stirred = moving; }
  }

  private pose(c: number) {
    this.last = c;
    const p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), m = new THREE.Matrix4(), rot = new THREE.Quaternion(), twist = new THREE.Quaternion();
    for (const { mesh, side } of this.lobes) {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute, uv = mesh.geometry.attributes.aUv;
      for (let i = 0; i < pos.count; i++) { lobe(side, uv.getX(i), uv.getY(i), c, p); pos.setXYZ(i, p.x, p.y, p.z); }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    }
    let n = 0;
    for (const side of [1, -1]) for (let i = 0; i < TEETH; i++) {
      const u = ((i + (side > 0 ? 0.5 : 0.05)) / TEETH) * 1.84 - 0.92;
      lobe(side, u, 1, c, p); lobe(side, u, 0.9, c, q);
      t.subVectors(p, q).normalize();
      t.y += mix(0.75, 0.45, c); t.z += side * mix(0, -0.18, c); t.x += u * 0.45; t.normalize();
      rot.setFromUnitVectors(UP, t);
      twist.setFromAxisAngle(UP, side > 0 ? Math.PI : 0);
      const len = (0.56 - 0.2 * Math.abs(u) + 0.05 * Math.sin(i * 5.3 + side)) * 1.02;
      m.compose(p, rot.multiply(twist), q.set(1, len, 1));
      this.teeth.setMatrixAt(n++, m);
    }
    this.teeth.instanceMatrix.needsUpdate = true;
    this.poseHairs(c);
  }

  /** Hairs bend far more often than the trap moves, so they are placed on their own. */
  private poseHairs(c: number) {
    const q = new THREE.Vector3(), t = new THREE.Vector3();
    this.hairs.forEach((h, i) => {
      const side = i < 3 ? 1 : -1, [u, v] = HAIRS[i % 3];
      lobe(side, u, v, c, h.position); lobe(side, u, v - 0.04, c, q);
      t.subVectors(h.position, q).normalize();
      // Turn the tangent a quarter turn, towards the inside of the trap.
      const normal = new THREE.Vector3(0, Math.abs(t.z), -side * t.y).normalize();
      normal.addScaledVector(t, this.bend[i] * 0.9).normalize();
      h.quaternion.setFromUnitVectors(UP, normal);
      h.visible = c < 0.45;
    });
  }
}

/** The winged leaf that carries a trap: a ribbon along a curve, wide in the middle and pinched at both ends. */
export function petiole(points: THREE.Vector3[], wide: number, color = 0x6f9436) {
  const curve = new THREE.CatmullRomCurve3(points), N = 36, M = 8;
  const pos: number[] = [], idx: number[] = [];
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const s = i / N, c = curve.getPoint(s); curve.getTangent(s, tan);
    side.crossVectors(tan, UP).normalize(); up.crossVectors(side, tan).normalize();
    const w = wide * (0.13 + Math.sin(Math.PI * Math.min(1, s * 1.04)) ** 0.8 * (0.45 + 0.75 * s) * (s > 0.9 ? Math.max(0.12, (1 - s) * 10) : 1));
    for (let j = 0; j <= M; j++) { const x = (j / M) * 2 - 1; const q = c.clone().addScaledVector(side, x * w).addScaledVector(up, Math.abs(x) * w * 0.34 + 0.02 * Math.sin(s * 30 + x * 3) * Math.abs(x)); pos.push(q.x, q.y, q.z); }
    if (i < N) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, clearcoat: 0.2 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Fly } from './fly';
import { MAX, type GlowUniforms } from './glow';
import { Nerve } from './nerve';
import { Trap, petiole } from './trap';

export type Creature = 'plant' | 'nerve';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

const SKY = { plant: [0x2f6b66, 0x0d2f33], nerve: [0x5a3a7e, 0x1c1238] } as const;
const HAZE = { plant: 0x1a4a4a, nerve: 0x35225a } as const;

function halo() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.3, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xd6f55c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
}

export class Stage {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  scene = new THREE.Scene();
  trap = new Trap();
  nerve = new Nerve();
  fly = new Fly();
  creature: Creature = 'plant';
  /** Orbit the visitor has dragged to, plus a slow idle sway. */
  yaw = 0; pitch = 0; zoom = 1; sway = true;
  /** Share of the width covered by a side panel. */
  covered = 0;
  private coveredNow = 0;
  private lift = 0; private liftNow = 0;
  private world = 0; private worldNow = 0;
  private plant = new THREE.Group();
  private halo = halo();
  private skyUniforms = { a: { value: new THREE.Color(SKY.plant[0]) }, b: { value: new THREE.Color(SKY.plant[1]) } };
  private t = 0;
  private shut = 0; private shutTarget = 0;
  private flySeat = -1;
  /** A raindrop, for the times the visitor is only weather. */
  private drop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0.03, metalness: 0.15, transparent: true, opacity: 0.55, clearcoat: 1 }));
  private splash = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(this.drop.geometry, this.drop.material); m.scale.setScalar(0.22 + 0.07 * (i % 3)); m.visible = false; return m; });
  private rain = { hair: 0, t: -1 };
  private ages: { plant: number[]; nerve: number[] } = { plant: [], nerve: [] };
  private key: THREE.DirectionalLight;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.3;
    this.scene.fog = new THREE.Fog(HAZE.plant, 9, 19);

    this.scene.add(new THREE.HemisphereLight(0xcfeee0, 0x2a2414, 0.55));
    this.key = new THREE.DirectionalLight(0xfff0d2, 3.1); this.key.position.set(3.5, 6.5, 3.2);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.03; this.key.shadow.radius = 5;
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 });
    const rim = new THREE.DirectionalLight(0x9fd8ff, 1.7); rim.position.set(-4, 3, -5);
    this.scene.add(this.key, rim);

    const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 a,b; varying vec3 p; void main(){ float d = distance(p, normalize(vec3(-.75,.12,-.55))); gl_FragColor = vec4(mix(a,b,smoothstep(.0,1.15,d)),1.);\n#include <colorspace_fragment>\n }' }));
    this.scene.add(sky);

    this.buildBog();
    this.scene.add(this.plant);
    this.nerve.group.position.set(-0.75, 0.15, 0);
    this.scene.add(this.nerve.group);
    this.halo.scale.setScalar(6.5);
    this.scene.add(this.halo);
    this.plant.add(this.fly.group);
    this.fly.group.position.set(1.4, 3.4, -3); this.plant.add(this.drop, ...this.splash); this.drop.visible = false; this.flyOff();
    this.settle();
  }

  private buildBog() {
    const rnd = seeded(7);
    this.trap.group.position.set(0, 0.35, 0);
    this.trap.group.rotation.set(0, 0, 0.1);
    this.plant.add(this.trap.group);
    this.plant.add(petiole([V(-3.9, -1.35, -0.5), V(-3.0, -0.75, -0.38), V(-2.1, 0.02, -0.15), V(-1.45, 0.3, 0)], 0.42));
    const others = [
      { p: V(-4.6, 0.7, -2.7), r: V(0.2, 1.1, 0.28), s: 0.72, c: 0.1 }, { p: V(-7.6, 0.9, -1.9), r: V(0, 0.5, 0.2), s: 0.6, c: 1 },
      { p: V(-6.4, 0.4, 0.4), r: V(0, 0.4, 0.35), s: 0.62, c: 0 }, { p: V(-1.6, 0.25, -4.2), r: V(0.1, 1.7, 0.2), s: 0.66, c: 0.05 },
    ];
    for (const o of others) {
      const t = new Trap(0.5); t.close = o.c; t.update(0); t.group.position.copy(o.p); t.group.rotation.set(o.r.x, o.r.y, o.r.z); t.group.scale.setScalar(o.s); this.plant.add(t.group);
      const base = V(-1.45, 0.24, 0).multiplyScalar(o.s).applyEuler(new THREE.Euler(o.r.x, o.r.y, o.r.z)).add(o.p);
      const root = V(-4, -1.35, -0.4);
      this.plant.add(petiole([root, root.clone().lerp(base, 0.4).add(V(0, 0.35, 0)), base.clone().lerp(root, 0.2).add(V(0, 0.12, 0)), base], 0.3, 0x64882f));
    }
    // Sphagnum moss: little stars packed over a low mound.
    const star = new THREE.BufferGeometry(), pts: number[] = [], idx: number[] = [];
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, el = 0.22 + 1.2 * (k / 9), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.17), n = pts.length / 3;
      const mid = d.clone().multiplyScalar(0.45), tip = d.clone().multiplyScalar(1).add(V(0, 0.08, 0));
      pts.push(0, 0, 0, mid.x + s.x, mid.y, mid.z + s.z, mid.x - s.x, mid.y, mid.z - s.z, tip.x, tip.y, tip.z); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    star.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); star.setIndex(idx); star.computeVertexNormals();
    const COUNT = 9500, moss = new THREE.InstancedMesh(star, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), COUNT);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), pal = [0x4d6a2c, 0x64803a, 0x3a5628, 0x7a3a30, 0x5e2a2c, 0x7d7a3c];
    const mound = (x: number, z: number) => -1.62 + 0.34 * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.6) + 0.13 * Math.sin(x * 2.3 + z * 1.7);
    // Nearest the camera first, so stars hidden behind others are never shaded.
    const spots = Array.from({ length: COUNT }, () => { const r = 10.5 * Math.sqrt(rnd()), a = rnd() * 6.283; return { x: r * Math.cos(a) - 0.8, z: r * Math.sin(a) }; }).sort((p, q) => Math.hypot(p.x - 6.5, p.z - 2.2) - Math.hypot(q.x - 6.5, q.z - 2.2));
    for (let i = 0; i < COUNT; i++) {
      const { x, z } = spots[i], s = 0.085 + 0.085 * rnd();
      q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.8, rnd() * 6.3, (rnd() - 0.5) * 0.8));
      m.compose(V(x, mound(x, z), z), q, V(s, s * (0.8 + 0.5 * rnd()), s)); moss.setMatrixAt(i, m);
      const patch = Math.sin(x * 0.9 + 2) + Math.cos(z * 1.1); c.setHex(pal[patch > 0.9 ? 3 + Math.floor(rnd() * 2) : Math.floor(rnd() * 3 + (rnd() > 0.93 ? 3 : 0))]).multiplyScalar(0.4 + 0.46 * rnd()); moss.setColorAt(i, c);
    }
    moss.receiveShadow = true; this.plant.add(moss);
    const soil = new THREE.Mesh(new THREE.PlaneGeometry(26, 26, 60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1d2b16 }));
    const sp = soil.geometry.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, mound(sp.getX(i), sp.getZ(i)) - 0.02); soil.geometry.computeVertexNormals(); soil.receiveShadow = true; this.plant.add(soil);
  }

  get glowing(): GlowUniforms { return this.creature === 'plant' ? this.trap.glow : this.nerve.glow; }

  setCreature(c: Creature) { this.creature = c; this.world = c === 'plant' ? 0 : 1; }

  /** Start the glow for a touch at one of the hairs or inputs. */
  touch(i: number) {
    const g = this.glowing, ages = this.ages[this.creature];
    const body = this.creature === 'plant' ? this.trap : this.nerve;
    body.touch(i);
    g.uFrom.value.unshift(body.source(i).clone()); g.uFrom.value.length = MAX;
    ages.unshift(0); ages.length = Math.min(ages.length, MAX);
    if (this.creature === 'plant' && this.rain.t < 0) { this.flySeat = i; this.fly.goTo(this.seat(i), false); }
  }
  /** Let a raindrop fall on a hair. It lands 0.4 seconds later. */
  rainOn(hair: number) { this.rain = { hair, t: 0 }; }
  private seat(i: number) { const p = this.trap.tip(i); p.y += 0.12; return this.trap.group.localToWorld(p); }

  /** Send the fly to a hair before it lands. */
  flyTo(i: number) { this.fly.goTo(this.seat(i), false); }
  flyOff(p = V(-0.4, 2.0, -2.5)) { this.flySeat = -1; this.fly.goTo(p, true); }

  react() { if (this.creature === 'plant') this.shutTarget = 1; else this.nerve.spike.value = 0; }
  reset(c: Creature = this.creature) {
    this.ages[c] = [];
    if (c === 'plant') { this.shutTarget = 0; this.flyOff(); } else this.nerve.spike.value = -1;
  }
  get isShut() { return this.shutTarget === 1; }

  /** Which hair or input is under the pointer, if any. */
  pick(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const body = this.creature === 'plant' ? this.trap : this.nerve;
    const hit = ray.intersectObjects(body.pickable, false)[0];
    if (!hit) return null;
    const p = body.group.worldToLocal(hit.point.clone());
    return this.creature === 'plant' ? this.trap.nearestHair(p) : this.nerve.nearest(p);
  }

  /** Screen position of a hair or input, for hints and tests. */
  where(i: number) {
    const p = this.creature === 'plant' ? this.trap.group.localToWorld(this.trap.tip(i)) : this.nerve.group.localToWorld(this.nerve.source(i).clone());
    p.project(this.camera); const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  /** Prepare every material in both worlds up front, so the first switch between them does not stall. */
  async warmUp() {
    const seen = [this.plant, this.nerve.group, this.drop, ...this.splash];
    const was = seen.map((o) => o.visible);
    const show = () => seen.forEach((o) => (o.visible = true)), restore = () => seen.forEach((o, i) => (o.visible = was[i]));
    show(); const ready = this.renderer.compileAsync(this.scene, this.camera); restore(); await ready;
    show(); this.renderer.render(this.scene, this.camera); restore(); this.renderer.render(this.scene, this.camera);
  }

  /** Drop the shadows, the costliest thing on screen. */
  simplify() { if (this.key.castShadow) { this.key.castShadow = false; } }

  resize(w: number, h: number, ratio: number) {
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** Jump past every easing, for the first frame and for screenshots. */
  settle() { this.worldNow = this.world; this.coveredNow = this.covered; this.liftNow = this.lift; this.update(0, 3, 0); }
  setLift(v: number) { this.lift = v; }

  /** dt is screen seconds; tau is the memory's time constant in screen seconds; level drives the halo. */
  update(dt: number, tau: number, level: number, draw = true) {
    this.t += dt;
    const ease = (k: number) => 1 - Math.exp(-dt * k);
    this.worldNow += (this.world - this.worldNow) * ease(5);
    this.coveredNow += (this.covered - this.coveredNow) * ease(6);
    this.liftNow += (this.lift - this.liftNow) * ease(6);
    // The snap: quick, with a small bounce as the rims meet.
    const v = this.shutTarget - this.shut;
    this.shut += v * (this.shutTarget ? ease(17) : ease(2.2));
    this.trap.close = this.shut; this.trap.glow.uGain.value = 0.9 - 0.55 * this.shut;
    this.trap.update(dt); this.nerve.update(dt); this.fly.update(dt);
    if (this.flySeat >= 0) { this.fly.goTo(this.seat(this.flySeat), false); if (this.shut > 0.3) this.fly.goTo(this.trap.group.localToWorld(V(0.1, 0.55, 0)), false); }

    this.fly.group.scale.setScalar(1.12 - 0.44 * Math.min(1, this.shut)); // folds its legs in, so none poke through the lobes

    if (this.rain.t >= 0) {
      const t = (this.rain.t += dt), land = this.seat(this.rain.hair);
      this.drop.visible = t < 0.75;
      this.drop.position.copy(land); this.drop.position.y += Math.max(0, 2.7 * (1 - (t / 0.4) ** 1.35)) - 0.1;
      const flat = Math.max(0, (t - 0.4) / 0.35); this.drop.scale.set(1 + flat * 1.8, Math.max(0.05, 1.25 - flat * 1.2), 1 + flat * 1.8);
      const s = t - 0.4; this.splash.forEach((m, i) => { m.visible = s > 0 && s < 0.55; const a = i * 0.785 + 0.3, v = 1.15 + 0.4 * (i % 3); m.position.set(land.x + Math.cos(a) * v * s, land.y - 0.05 + (2.1 + 0.5 * (i % 2)) * s - 6.4 * s * s, land.z + Math.sin(a) * v * s); });
      if (t > 2) this.rain.t = -1;
    } else this.drop.visible = false;

    for (const c of ['plant', 'nerve'] as const) {
      const g = c === 'plant' ? this.trap.glow : this.nerve.glow;
      this.ages[c] = this.ages[c].map((a) => a + dt);
      for (let i = 0; i < MAX; i++) g.uAge.value[i] = this.ages[c][i] ?? -1;
      g.uTau.value = tau;
    }
    const w = this.worldNow, mixHex = (a: number, b: number) => new THREE.Color(a).lerp(new THREE.Color(b), w);
    this.skyUniforms.a.value.copy(mixHex(SKY.plant[0], SKY.nerve[0])); this.skyUniforms.b.value.copy(mixHex(SKY.plant[1], SKY.nerve[1]));
    (this.scene.fog as THREE.Fog).color.copy(mixHex(HAZE.plant, HAZE.nerve));
    this.plant.visible = w < 0.985; this.nerve.group.visible = w > 0.015;
    this.plant.position.x = -9 * w * w; this.nerve.group.position.x = -0.75 + 11 * (1 - w) ** 2;
    this.nerve.group.rotation.set(0.1 * Math.sin(this.t * 0.4), 0.12 * Math.sin(this.t * 0.3), 0);
    (this.halo.material as THREE.SpriteMaterial).opacity = Math.min(0.55, 0.3 * level) * (1 - 0.4 * w);
    this.halo.position.set(w > 0.5 ? -0.75 : -0.6, 0.6, w > 0.5 ? -0.6 : -1.2);

    const s = this.sway ? 1 : 0;
    const yaw = THREE.MathUtils.lerp(1.24, 0.32, w) + this.yaw + 0.05 * s * Math.sin(this.t * 0.23), pitch = THREE.MathUtils.lerp(0.5, 0.2, w) + this.pitch + 0.02 * s * Math.sin(this.t * 0.31);
    const portrait = this.camera.aspect < 0.9, far = (portrait ? THREE.MathUtils.lerp(12.5, 15, w) : THREE.MathUtils.lerp(7.9, 12.3, w)) / this.zoom;
    const aim = V(THREE.MathUtils.lerp(-0.1, 0.42, w), THREE.MathUtils.lerp(0.7, 0.1, w), 0);
    this.camera.position.set(aim.x + far * Math.sin(yaw) * Math.cos(pitch), aim.y + far * Math.sin(pitch), aim.z + far * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(aim);
    const W = 1000, H = W / this.camera.aspect;
    this.camera.setViewOffset(W, H, (this.coveredNow * W) / 2, this.liftNow * H, W, H);
    if (draw) this.renderer.render(this.scene, this.camera);
  }
}

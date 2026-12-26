import * as THREE from 'three';

/** A small house fly built from a dozen simple shapes. */
export class Fly {
  group = new THREE.Group();
  private wings: THREE.Mesh[] = [];
  private target = new THREE.Vector3();
  private t = 0;
  flying = true;

  constructor() {
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x1d2a33, roughness: 0.32, metalness: 0.3, clearcoat: 0.8, iridescence: 1, iridescenceIOR: 1.6 });
    const eye = new THREE.MeshPhysicalMaterial({ color: 0x8e1c1f, roughness: 0.25, clearcoat: 1 });
    const ball = new THREE.SphereGeometry(1, 20, 14);
    const add = (mat: THREE.Material, s: number[], p: number[], parent: THREE.Object3D = this.group) => { const m = new THREE.Mesh(ball, mat); m.scale.set(s[0], s[1], s[2]); m.position.set(p[0], p[1], p[2]); m.castShadow = true; parent.add(m); return m; };
    add(dark, [0.15, 0.1, 0.1], [-0.13, 0.0, 0]);
    add(dark, [0.1, 0.095, 0.09], [0.04, 0.03, 0]);
    add(dark, [0.055, 0.06, 0.07], [0.15, 0.03, 0]);
    add(eye, [0.045, 0.052, 0.04], [0.17, 0.045, 0.045]);
    add(eye, [0.045, 0.052, 0.04], [0.17, 0.045, -0.045]);
    const w = new THREE.Shape(); w.moveTo(0, 0); w.bezierCurveTo(-0.1, 0.1, -0.33, 0.13, -0.36, 0.03); w.bezierCurveTo(-0.36, -0.04, -0.15, -0.05, 0, 0);
    const wingMat = new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.42, roughness: 0.15, side: THREE.DoubleSide, iridescence: 1, depthWrite: false });
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(w, 10), wingMat); m.position.set(0.03, 0.11, s * 0.035); m.rotation.set(Math.PI / 2, 0, 0); m.scale.y = s; this.wings.push(m); this.group.add(m); }
    const legMat = new THREE.MeshStandardMaterial({ color: 0x14191c, roughness: 0.6 });
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const x = 0.09 - i * 0.075;
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, s * 0.05), new THREE.Vector3(x + (1 - i) * 0.05, 0.05, s * 0.15), new THREE.Vector3(x + (1 - i) * 0.09, -0.13, s * 0.21)]);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.0085, 5), legMat));
    }
    this.group.scale.setScalar(1.12);
  }

  goTo(p: THREE.Vector3, flying: boolean) { this.target.copy(p); this.flying = flying; }

  update(dt: number, quick = 9) {
    this.t += dt;
    const g = this.group, goal = this.target.clone();
    if (this.flying) goal.add(new THREE.Vector3(Math.sin(this.t * 1.3) * 0.2, Math.sin(this.t * 2.1) * 0.1, Math.cos(this.t * 1.7) * 0.2));
    const step = goal.sub(g.position).multiplyScalar(1 - Math.exp(-dt * quick));
    g.position.add(step);
    if (step.length() > 0.004) { const yaw = Math.atan2(-step.z, step.x); g.rotation.y += Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * Math.min(1, dt * 7); }
    const moving = this.flying || step.length() > 0.01;
    this.wings.forEach((w, i) => { w.rotation.x = Math.PI / 2 + (moving ? Math.sin(this.t * 95) * 0.75 : 0.1) * (i ? 1 : -1); w.rotation.z = (moving ? 0.9 : 0.25) * (i ? 1 : -1) * -1; });
    g.position.y += moving ? 0 : 0;
  }
}

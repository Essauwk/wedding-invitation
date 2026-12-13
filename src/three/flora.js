import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const GOLDEN = 2.399963;

function bentPetal(w, h, sx, sy, tipCurl, flare) {
  const g = new THREE.PlaneGeometry(1, 1, sx, sy);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const prof = 0.5 + 0.5 * Math.sin(Math.PI * (0.1 + 0.8 * Math.pow(v, 0.85)));
    const u2 = u * 2;
    p.setXYZ(i, u * w * prof, v * h - u2 * u2 * h * 0.2 * Math.pow(v, 1.4), -(v * v) * tipCurl - u2 * u2 * flare * v);
  }
  g.computeVertexNormals();
  return g;
}

function paint(g, k, layers, warm = 0) {
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const ao = 0.52 + 0.48 * (k / (layers - 1));
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / 0.95));
    const s = (0.5 + 0.5 * Math.min(1, t * 1.4)) * ao;
    col[i * 3] = Math.min(1, s * (1 + warm * 0.02));
    col[i * 3 + 1] = Math.min(1, s * 0.965);
    col[i * 3 + 2] = Math.min(1, s * 0.9);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** A procedurally-built open rose (spiral of curled petals) on the +Y axis, ~1 unit wide. */
export function makeRose(detail = 'hi') {
  const hi = detail === 'hi';
  const layers = hi
    ? [{ n: 3, r: 0.035, h: 0.42, t: 0.06, w: 0.34, c: 0.2 }, { n: 4, r: 0.09, h: 0.55, t: 0.2, w: 0.46, c: 0.18 }, { n: 5, r: 0.17, h: 0.68, t: 0.45, w: 0.58, c: 0.14 }, { n: 6, r: 0.27, h: 0.8, t: 0.78, w: 0.68, c: 0.1 }, { n: 7, r: 0.38, h: 0.9, t: 1.12, w: 0.78, c: 0.05 }]
    : [{ n: 4, r: 0.08, h: 0.5, t: 0.2, w: 0.5, c: 0.15 }, { n: 5, r: 0.22, h: 0.75, t: 0.62, w: 0.7, c: 0.1 }, { n: 6, r: 0.38, h: 0.9, t: 1.1, w: 0.85, c: 0.05 }];
  const parts = [];
  layers.forEach((L, k) => {
    for (let j = 0; j < L.n; j++) {
      const g = bentPetal(L.w, L.h, hi ? 3 : 2, hi ? 4 : 2, L.c, 0.08);
      paint(g, k, layers.length, k * 0.5);
      const tilt = L.t + (((j * 7 + k * 3) % 5) - 2) * 0.03;
      g.rotateX(tilt);
      g.translate(0, 0, L.r);
      g.rotateY(j * (TAU / L.n) + k * GOLDEN);
      parts.push(g);
    }
  });
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}

export function makeLeaf() {
  const g = new THREE.PlaneGeometry(1, 1, 3, 7);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const prof = Math.pow(Math.sin(Math.PI * Math.min(0.98, v * 0.98 + 0.02)), 0.75);
    const x = u * 0.5 * prof, y = v;
    p.setXYZ(i, x, y, Math.abs(x) * 0.9 + v * v * 0.22);
    const vein = 1 - Math.min(1, Math.abs(u) * 2.4);
    const s = 0.55 + 0.35 * v + 0.25 * vein;
    col[i * 3] = s * 0.78; col[i * 3 + 1] = s; col[i * 3 + 2] = s * 0.7;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Collects roses / foliage / filler blossoms and emits a handful of InstancedMeshes
 * (4 draw calls for an entire floral installation).
 */
export class Flora {
  constructor(rnd, density = 1) {
    this.rnd = rnd; this.density = density;
    this.hiL = []; this.loL = []; this.leafL = []; this.breathL = [];
  }
  _push(arr, pos, dir, scale, roll, tint) {
    _q.setFromUnitVectors(UP, dir.clone().normalize());
    const rq = new THREE.Quaternion().setFromAxisAngle(UP, roll);
    _q.multiply(rq);
    _s.setScalar(scale);
    arr.push({ m: new THREE.Matrix4().compose(pos, _q.clone(), _s.clone()), c: tint });
  }
  rose(pos, dir, scale, tier = 'lo') {
    const r = this.rnd;
    const tint = new THREE.Color().setHSL(0.1 + r() * 0.02, 0.35 + r() * 0.25, 0.86 + r() * 0.1);
    this._push(tier === 'hi' ? this.hiL : this.loL, pos, dir, scale, r() * TAU, tint);
  }
  leaf(pos, dir, len) {
    const r = this.rnd;
    const tint = new THREE.Color().setHSL(0.27 + r() * 0.06, 0.35, 0.16 + r() * 0.08);
    _q.setFromUnitVectors(UP, dir.clone().normalize());
    _q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, r() * TAU));
    this.leafL.push({ m: new THREE.Matrix4().compose(pos, _q.clone(), new THREE.Vector3(len * 0.38, len, len * 0.38)), c: tint });
  }
  breath(pos, size) {
    const tint = new THREE.Color().setHSL(0.11, 0.3, 0.88 + this.rnd() * 0.1);
    this.breathL.push({ m: new THREE.Matrix4().compose(pos, new THREE.Quaternion(), new THREE.Vector3(size, size, size)), c: tint });
  }

  /** Dense cluster of blooms and greenery around a centre, spreading in a direction. */
  cluster(center, dir, radius, count, scale = [0.35, 0.7], hiRatio = 0.3) {
    const r = this.rnd; const n = Math.max(1, Math.round(count * this.density));
    for (let i = 0; i < n; i++) {
      const o = new THREE.Vector3((r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2).normalize().multiplyScalar(radius * Math.cbrt(r()));
      const p = center.clone().add(o);
      const d = dir.clone().add(o.clone().normalize().multiplyScalar(0.7)).add(new THREE.Vector3((r() - 0.5) * 0.4, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4));
      const s = scale[0] + r() * (scale[1] - scale[0]);
      this.rose(p, d, s, r() < hiRatio ? 'hi' : 'lo');
      if (r() < 0.8) this.leaf(p.clone().addScaledVector(d.clone().normalize(), -s * 0.1), d.clone().add(new THREE.Vector3((r() - 0.5) * 1.6, (r() - 0.5) * 1.2, (r() - 0.5) * 1.6)), s * (1.5 + r()));
      if (r() < 0.5) this.leaf(p.clone(), d.clone().add(new THREE.Vector3((r() - 0.5) * 2, (r() - 0.5), (r() - 0.5) * 2)), s * (1.2 + r()));
      if (r() < 0.7) for (let k = 0; k < 4; k++) this.breath(p.clone().add(new THREE.Vector3((r() - 0.5) * s * 2.6, (r() - 0.5) * s * 2.6, (r() - 0.5) * s * 2.6)), 0.018 + r() * 0.025);
    }
  }

  /** Garland along a THREE.Curve — used for arches and columns. */
  garland(curve, count, spread, scale, facing, hiRatio = 0.2) {
    const r = this.rnd; const n = Math.max(2, Math.round(count * this.density));
    for (let i = 0; i < n; i++) {
      const t = (i + r() * 0.8) / n;
      const base = curve.getPoint(Math.min(1, t));
      const tan = curve.getTangent(Math.min(1, t));
      const out = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 0, 1)).normalize();
      const jitter = new THREE.Vector3((r() - 0.5), (r() - 0.5), (r() - 0.5) * 1.4).multiplyScalar(spread);
      const p = base.add(jitter);
      const dir = facing.clone().add(out.multiplyScalar((r() - 0.5) * 1.2)).add(new THREE.Vector3((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, 0));
      const s = scale[0] + Math.pow(r(), 1.4) * (scale[1] - scale[0]);
      if (r() < 0.62) this.rose(p, dir, s, r() < hiRatio ? 'hi' : 'lo');
      else for (let k = 0; k < 5; k++) this.breath(p.clone().add(new THREE.Vector3((r() - 0.5) * s * 2.5, (r() - 0.5) * s * 2.5, (r() - 0.5) * s * 2)), 0.02 + r() * 0.03);
      const lc = 1 + (r() < 0.6 ? 1 : 0) + (r() < 0.3 ? 1 : 0);
      for (let k = 0; k < lc; k++) this.leaf(p.clone(), dir.clone().add(new THREE.Vector3((r() - 0.5) * 2.2, (r() - 0.5) * 2.2, (r() - 0.5) * 1.4)), s * (1.3 + r() * 0.9));
    }
  }

  build() {
    const group = new THREE.Group();
    const mk = (list, geo, mat) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false;
      group.add(im);
    };
    const roseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, emissive: 0x2b1c0e, emissiveIntensity: 0.55 });
    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide, emissive: 0x08100a, emissiveIntensity: 0.6 });
    const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: 0x4a3a22, emissiveIntensity: 0.6 });
    mk(this.hiL, makeRose('hi'), roseMat);
    mk(this.loL, makeRose('lo'), roseMat);
    mk(this.leafL, makeLeaf(), leafMat);
    mk(this.breathL, new THREE.IcosahedronGeometry(1, 0), bMat);
    return group;
  }
}


import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { softSprite, radialDecal } from './textures.js';

const PI = Math.PI;

export const COL_H = 5.8, COL_S = 5.2;

/**
 * Modern luxury architectural square pier (replaces cathedral-style Roman fluted columns).
 * Clean chamfered marble monolith with subtle brushed-brass reveal trims.
 */
export function columnParts() {
  const stone = [], gold = [];
  const t = (g, y) => { g.translate(0, y, 0); return g; };
  // Plinth base
  stone.push(t(new THREE.BoxGeometry(1.18, 0.28, 1.18), 0.14));
  gold.push(t(new THREE.BoxGeometry(1.22, 0.035, 1.22), 0.3));
  // Clean modern monolithic shaft
  stone.push(t(new THREE.BoxGeometry(0.82, 5.1, 0.82), 2.88));
  // Thin vertical brass inlay strips on the four corners
  for (const [x, z] of [[0.415, 0.415], [-0.415, 0.415], [0.415, -0.415], [-0.415, -0.415]]) {
    gold.push(new THREE.BoxGeometry(0.025, 5.05, 0.025).translate(x, 2.88, z));
  }
  // Minimal architectural capital
  gold.push(t(new THREE.BoxGeometry(0.92, 0.04, 0.92), 5.45));
  stone.push(t(new THREE.BoxGeometry(1.12, 0.24, 1.12), 5.6));
  gold.push(t(new THREE.BoxGeometry(1.18, 0.04, 1.18), 5.75));
  const m = (a) => {
    const g = mergeGeometries(a.map((x) => (x.index ? x.toNonIndexed() : x)));
    a.forEach((x) => x.dispose());
    return g;
  };
  return { stone: m(stone), gold: m(gold) };
}

/** Wide, graceful open-air wedding pavilion arch (modern luxury hotel terrace style). */
export function archParts() {
  const Ro = COL_S + 0.36, Ri = COL_S - 0.36, d = 0.56;
  const sh = new THREE.Shape();
  sh.moveTo(Ro, 0); sh.absarc(0, 0, Ro, 0, PI, false);
  sh.lineTo(-Ri, 0); sh.absarc(0, 0, Ri, PI, 0, true);
  sh.closePath();
  const ring = new THREE.ExtrudeGeometry(sh, {
    depth: d, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 48,
  });
  ring.translate(0, 0, -d / 2);
  const gold = [];
  for (const z of [d / 2 + 0.03, -d / 2 - 0.03]) {
    gold.push(new THREE.TorusGeometry(Ri + 0.02, 0.042, 8, 72, PI).translate(0, 0, z));
    gold.push(new THREE.TorusGeometry(Ro - 0.02, 0.028, 8, 72, PI).translate(0, 0, z));
  }
  const g = mergeGeometries(gold.map((x) => x.toNonIndexed()));
  gold.forEach((x) => x.dispose());
  return { ring, gold: g };
}

export function instanced(geo, mat, matrices) {
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  return im;
}

export const mat4 = (x, y, z, s = 1, ry = 0, sy = s) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
    new THREE.Vector3(s, sy, s),
  );

/**
 * Festive warm fairy-light & minimalist lantern glow system
 * (replaces long church-like rows of altar candles).
 */
export class FairyLights {
  constructor() {
    this.points = [];
    this.pools = [];
  }
  /** Draped catenary string of warm fairy lights across the open-air terrace. */
  strand(p0, p1, sag = 0.8, count = 16) {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = new THREE.Vector3().lerpVectors(p0, p1, t);
      p.y -= Math.sin(t * PI) * sag;
      this.points.push(p);
    }
  }
  addLanternGlow(x, y, z) {
    this.points.push(new THREE.Vector3(x, y, z));
    this.pools.push(new THREE.Vector3(x, 0.012, z));
  }
  build() {
    const g = new THREE.Group();
    const n = this.points.length;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    this.points.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      seed[i] = Math.random() * 100;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.flameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 520 },
        uMap: { value: softSprite('rgba(255,246,220,1)', 'rgba(255,204,122,.55)') },
        uFade: { value: 1 },
      },
      vertexShader: `
        attribute float aSeed; uniform float uTime; uniform float uScale; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float f = 0.82 + 0.18 * sin(uTime * 2.4 + aSeed);
          gl_PointSize = clamp(0.42 * f * uScale / -mv.z, 2.0, 52.0);
          vA = smoothstep(130.0, 18.0, -mv.z) * f;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uFade; varying float vA;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(t.rgb * 1.15, t.a * vA * uFade);
        }
      `,
    });
    const pts = new THREE.Points(geo, this.flameMat);
    pts.frustumCulled = false;
    g.add(pts);

    if (this.pools.length) {
      const pg = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
      const pm = new THREE.MeshBasicMaterial({
        map: radialDecal(),
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const im = new THREE.InstancedMesh(pg, pm, this.pools.length);
      const m = new THREE.Matrix4();
      this.pools.forEach((p, i) => {
        m.compose(p, new THREE.Quaternion(), new THREE.Vector3(3.0, 1, 3.0));
        im.setMatrixAt(i, m);
      });
      im.frustumCulled = false;
      im.renderOrder = 2;
      g.add(im);
    }
    return g;
  }
}

/** Subtle overhead warm light shaft for celebratory evening atmosphere. */
export function lightBeam({ height = 13, radius = 3.6, color = 0xffcf88, intensity = 0.16 }) {
  const geo = new THREE.CylinderGeometry(0.18, radius, height, 36, 1, true).translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uI: { value: intensity }, uTime: { value: 0 } },
    vertexShader:
      'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uI; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float a = f * (0.25 + 0.75 * (1.0 - vUv.y)) * uI * (0.93 + 0.07*sin(uTime*0.7 + vUv.x*10.0));
        gl_FragColor = vec4(uColor, a * smoothstep(0.0, 0.08, vUv.y)); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

/** Grand multi-tiered luxury wedding ballroom chandelier (brass halos + crystal/warm bulbs). */
export function buildChandelier(radius, goldMat) {
  const g = new THREE.Group();
  const tiers = [
    { r: radius, y: 0, n: 14 },
    { r: radius * 0.72, y: -0.42, n: 10 },
    { r: radius * 0.42, y: -0.8, n: 6 },
  ];
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const bulbGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const dropGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.32, 4);
  tiers.forEach((tier) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(tier.r, 0.036, 10, 56).rotateX(PI / 2), goldMat);
    ring.position.y = tier.y;
    g.add(ring);
    for (let i = 0; i < tier.n; i++) {
      const a = (i / tier.n) * PI * 2;
      const x = Math.cos(a) * tier.r;
      const z = Math.sin(a) * tier.r;
      const b = new THREE.Mesh(bulbGeo, bulbMat);
      b.position.set(x, tier.y - 0.14, z);
      const d = new THREE.Mesh(dropGeo, goldMat);
      d.position.set(x, tier.y - 0.06, z);
      g.add(b, d);
    }
  });
  return g;
}

/**
 * Round luxury wedding banquet table with draped silk cloth, gold rim,
 * tall brass floral centerpiece stand, and surrounding chairs (instanced-friendly parts).
 */
export function banquetTableParts() {
  const cloth = [];
  const gold = [];
  // Draped round tablecloth (table height ~ 0.92m, radius 1.15m)
  cloth.push(new THREE.CylinderGeometry(1.12, 1.24, 0.92, 24).translate(0, 0.46, 0));
  // Gold charger ring / table trim + tall centerpiece stand
  gold.push(new THREE.TorusGeometry(1.12, 0.02, 6, 32).rotateX(PI / 2).translate(0, 0.92, 0));
  gold.push(new THREE.CylinderGeometry(0.035, 0.14, 0.95, 10).translate(0, 1.4, 0));
  gold.push(new THREE.TorusGeometry(0.28, 0.022, 6, 20).rotateX(PI / 2).translate(0, 1.88, 0));
  // 6 sleek Chiavari-style wedding chairs tucked around the table
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.25;
    const cx = Math.cos(a) * 1.48;
    const cz = Math.sin(a) * 1.48;
    // Seat cushion
    cloth.push(new THREE.BoxGeometry(0.42, 0.08, 0.42).rotateY(-a).translate(cx, 0.48, cz));
    // Gold chair back & legs
    const bx = Math.cos(a) * 1.67;
    const bz = Math.sin(a) * 1.67;
    gold.push(new THREE.BoxGeometry(0.05, 0.98, 0.4).rotateY(-a).translate(bx, 0.5, bz));
    gold.push(new THREE.BoxGeometry(0.38, 0.05, 0.38).rotateY(-a).translate(cx, 0.43, cz));
  }
  const m = (arr) => {
    const g = mergeGeometries(arr.map((x) => (x.index ? x.toNonIndexed() : x)));
    arr.forEach((x) => x.dispose());
    return g;
  };
  return { cloth: m(cloth), gold: m(gold) };
}

/** Elevated circular wedding ballroom stage / kosha steps. */
export function stageParts() {
  const stone = [];
  const gold = [];
  stone.push(new THREE.CylinderGeometry(4.8, 5.1, 0.22, 56).translate(0, 0.11, 0));
  stone.push(new THREE.CylinderGeometry(4.1, 4.35, 0.24, 56).translate(0, 0.34, 0));
  gold.push(new THREE.TorusGeometry(4.82, 0.032, 8, 64).rotateX(PI / 2).translate(0, 0.22, 0));
  gold.push(new THREE.TorusGeometry(4.12, 0.032, 8, 64).rotateX(PI / 2).translate(0, 0.46, 0));
  const m = (arr) => {
    const g = mergeGeometries(arr.map((x) => (x.index ? x.toNonIndexed() : x)));
    arr.forEach((x) => x.dispose());
    return g;
  };
  return { stone: m(stone), gold: m(gold) };
}

export function lanternParts() {
  const gold = [], glass = [];
  gold.push(new THREE.BoxGeometry(0.4, 0.05, 0.4).translate(0, 0.025, 0));
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    gold.push(new THREE.CylinderGeometry(0.012, 0.012, 0.64, 6).translate(x * 0.16, 0.37, z * 0.16));
  }
  gold.push(new THREE.BoxGeometry(0.4, 0.035, 0.4).translate(0, 0.7, 0));
  gold.push(new THREE.TorusGeometry(0.06, 0.011, 6, 16).translate(0, 0.77, 0));
  glass.push(new THREE.BoxGeometry(0.32, 0.62, 0.32).translate(0, 0.36, 0));
  const m = (a) => mergeGeometries(a.map((x) => (x.index ? x.toNonIndexed() : x)));
  return { gold: m(gold), glass: m(glass) };
}

export function pictureFrame(w, h, goldMat, imageTex) {
  const g = new THREE.Group();
  const t = 0.26, d = 0.22;
  const parts = [];
  const add = (gw, gh, x, y, z = 0, gd = d) => {
    const b = new THREE.BoxGeometry(gw, gh, gd);
    b.translate(x, y, z);
    parts.push(b);
  };
  add(w + t * 2, t, 0, h / 2 + t / 2);
  add(w + t * 2, t, 0, -h / 2 - t / 2);
  add(t, h, -w / 2 - t / 2, 0);
  add(t, h, w / 2 + t / 2, 0);
  const frame = new THREE.Mesh(mergeGeometries(parts.map((p) => p.toNonIndexed())), goldMat);
  parts.forEach((p) => p.dispose());
  g.add(frame);

  const img = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: imageTex, roughness: 0.75, emissiveMap: imageTex, emissive: 0xffffff, emissiveIntensity: 0.32 }),
  );
  img.position.z = -0.02;
  g.add(img);

  const cover = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), new THREE.MeshBasicMaterial({ color: 0x0b0907 }));
  cover.position.set(0, h / 2, 0);
  cover.geometry.translate(0, -h / 2, 0);
  cover.position.z = 0.02;
  g.add(cover);
  g.userData = { img, cover, frame };
  return g;
}

/** Modern minimalist gallery wall monolith (instead of cathedral alcove niches). */
export function nicheParts(w, h) {
  const outerW = w + 1.1;
  const d = 0.55;
  const ring = new THREE.BoxGeometry(outerW, h, d).translate(0, h / 2, -d / 2 - 0.08);
  const backG = new THREE.PlaneGeometry(w + 0.3, h - 0.8).translate(0, h / 2, -0.06);
  const trim = new THREE.BoxGeometry(outerW + 0.08, 0.05, d + 0.06).translate(0, h + 0.025, -d / 2 - 0.08);
  return { ring, backG, trim };
}

import * as THREE from 'three';

/* ───────── tileable value-noise → procedural marble ───────── */
const mod = (n, m) => ((n % m) + m) % m;
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(mod(xi, P), mod(yi, P), s), b = hash(mod(xi + 1, P), mod(yi, P), s);
  const c = hash(mod(xi, P), mod(yi + 1, P), s), d = hash(mod(xi + 1, P), mod(yi + 1, P), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, P, s, oct = 5) {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { sum += amp * vnoise(x * f, y * f, P * f, s + i * 7); f *= 2; amp *= 0.5; }
  return sum;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function marbleTexture({ size = 512, dark = true, seed = 3, tile = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const P = 4;
  const base1 = dark ? [11, 9, 8] : [233, 224, 206];
  const base2 = dark ? [26, 21, 16] : [212, 200, 178];
  const vein = dark ? [182, 138, 69] : [128, 108, 78];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px / size) * P, y = (py / size) * P;
      const wx = fbm(x + 5.2, y + 1.3, P, seed, 4), wy = fbm(x + 9.1, y + 3.7, P, seed + 11, 4);
      const n = fbm(x + 2.6 * wx, y + 2.6 * wy, P, seed + 23, 5);
      const cloud = fbm(x * 0.7, y * 0.7, P, seed + 5, 4);
      const v1 = 1 - sstep(0, dark ? 0.018 : 0.03, Math.abs(n - 0.5));
      const v2 = 1 - sstep(0, 0.07, Math.abs(fbm(x + 1.7 * wy, y + 1.7 * wx, P, seed + 41, 4) - 0.5));
      const k = sstep(0.25, 0.75, cloud);
      const i = (py * size + px) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let col = mix(base1[ch], base2[ch], k);
        col = mix(col, vein[ch], Math.min(1, v1 * (dark ? 0.7 : 0.55) + v2 * (dark ? 0.1 : 0.14)));
        img.data[i + ch] = col;
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (tile) {
    // fine gold grout line around the tile
    ctx.strokeStyle = 'rgba(182,138,69,.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 4.5, size - 9, size - 9);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function softSprite(inner = 'rgba(255,236,190,1)', mid = 'rgba(240,190,110,.55)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function radialDecal() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,200,120,1)'); g.addColorStop(0.35, 'rgba(255,170,80,.35)'); g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function petalSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.translate(64, 64);
  const g = ctx.createRadialGradient(0, 18, 4, 0, 0, 60);
  g.addColorStop(0, '#fff7e6'); g.addColorStop(1, '#e9d6b4');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 56); ctx.bezierCurveTo(-52, 30, -46, -40, 0, -58); ctx.bezierCurveTo(46, -40, 52, 30, 0, 56); ctx.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Elegant replaceable photo placeholder (drawn at runtime, never a fake photograph). */
export function placeholderTexture(label, w = 800, h = 1000) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#1d1812'); g.addColorStop(0.55, '#14100c'); g.addColorStop(1, '#0c0a08');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(216,183,122,.55)'; ctx.lineWidth = 2;
  const ax = w * 0.18, aw = w * 0.64, top = h * 0.12;
  ctx.beginPath(); ctx.moveTo(ax, h * 0.9); ctx.lineTo(ax, top + aw / 2); ctx.arc(w / 2, top + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, h * 0.9); ctx.stroke();
  ctx.strokeStyle = 'rgba(216,183,122,.25)'; ctx.lineWidth = 1;
  const ix = ax + 22, iw = aw - 44;
  ctx.beginPath(); ctx.moveTo(ix, h * 0.9); ctx.lineTo(ix, top + 22 + iw / 2); ctx.arc(w / 2, top + 22 + iw / 2, iw / 2, Math.PI, 0); ctx.lineTo(ix + iw, h * 0.9); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#D8B77A';
  ctx.font = `${Math.round(w * 0.2)}px Allura, cursive`; ctx.fillText('A & L', w / 2, h * 0.5);
  ctx.fillStyle = 'rgba(245,235,221,.55)'; ctx.font = `${Math.round(w * 0.026)}px "Cormorant Garamond", serif`;
  ctx.fillText(label.toUpperCase().split('').join(String.fromCharCode(8202, 8202)), w / 2, h * 0.58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function loadCover(url, aspect) {
  return new Promise((resolve) => {
    new THREE.TextureLoader().load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const ia = t.image.width / t.image.height;
      if (ia > aspect) { t.repeat.set(aspect / ia, 1); t.offset.set((1 - aspect / ia) / 2, 0); }
      else { t.repeat.set(1, ia / aspect); t.offset.set(0, (1 - ia / aspect) / 2); }
      resolve(t);
    }, undefined, () => resolve(null));
  });
}

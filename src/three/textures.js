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

/**
 * Bespoke gold-foil fine-art exhibition plates for the 3 Our Story frames
 * (replaces generic "replace photo" placeholders with museum-grade editorial art):
 *   0 = Celestial Star Map for Dec 25, 2026
 *   1 = Twin Interlocking Rings & Botanical Gold Engraving
 *   2 = Royal Roman Numeral & Calligraphic Monogram Crest
 */
/** High-res 3D-extruded metallic gold Arabic calligraphy for the Hero Arch ("أحمد و لبنى"). */
export function arabicHeroTexture(light = false) {
  const w = 1600, h = 1100;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const gold = ctx.createLinearGradient(0, 120, 0, 960);
  if (light) {
    gold.addColorStop(0, '#8f5d14');
    gold.addColorStop(0.35, '#5e3908');
    gold.addColorStop(0.68, '#875712');
    gold.addColorStop(1, '#472905');
  } else {
    gold.addColorStop(0, '#fff5d6');
    gold.addColorStop(0.32, '#eccb82');
    gold.addColorStop(0.65, '#c29240');
    gold.addColorStop(1, '#f5d996');
  }
  const extrudeCol = light ? '#2c1803' : '#5e3d12';
  const rimCol = light ? 'rgba(255,248,236,0.55)' : 'rgba(255,246,216,0.45)';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const draw3DWord = (text, x, y, font) => {
    ctx.font = font;
    // Soft ambient shadow behind extrusion for crystal-clear legibility against bright sky
    ctx.save();
    ctx.shadowColor = light ? 'rgba(255,250,240,0.95)' : 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = light ? 26 : 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = extrudeCol;
    ctx.fillText(text, x, y + 12);
    ctx.restore();

    // True stacked 3D extrusion depth layers
    ctx.fillStyle = extrudeCol;
    for (let d = 11; d >= 1; d--) {
      ctx.fillText(text, x + d * 0.45, y + d * 1.05);
    }
    // Front metallic gold face + subtle top highlight stroke
    ctx.fillStyle = gold;
    ctx.fillText(text, x, y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = rimCol;
    ctx.strokeText(text, x, y);
  };

  draw3DWord('أحمد', w / 2, 270, '700 290px "Diwani Letter", "Aref Ruqaa", serif');

  // Ornamental gold rules flanking "و"
  ctx.fillStyle = gold;
  ctx.fillRect(w / 2 - 360, 545, 225, 5);
  ctx.fillRect(w / 2 + 135, 545, 225, 5);
  draw3DWord('و', w / 2, 540, '700 165px "Diwani Letter", "Aref Ruqaa", serif');

  draw3DWord('لبنى', w / 2, 810, '700 290px "Diwani Letter", "Aref Ruqaa", serif');

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function storyArtTexture(index = 0, light = false, lang = 'ar', w = 800, h = 1000) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const ar = lang === 'ar';

  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 30, w * 0.5, h * 0.5, h * 0.72);
  if (light) {
    bg.addColorStop(0, '#fdfaf4');
    bg.addColorStop(0.55, '#f4ebdc');
    bg.addColorStop(1, '#e8dac2');
  } else {
    bg.addColorStop(0, '#1e1812');
    bg.addColorStop(0.55, '#120f0b');
    bg.addColorStop(1, '#090806');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const goldGrad = ctx.createLinearGradient(0, 0, w, h);
  if (light) {
    goldGrad.addColorStop(0, '#b38436');
    goldGrad.addColorStop(0.5, '#8c6220');
    goldGrad.addColorStop(1, '#a97b30');
  } else {
    goldGrad.addColorStop(0, '#f8e9c4');
    goldGrad.addColorStop(0.45, '#d8b77a');
    goldGrad.addColorStop(1, '#a67b36');
  }
  const inkMain = light ? '#1f160d' : '#f5ebdd';
  const inkMuted = light ? 'rgba(42,30,16,0.78)' : 'rgba(245,235,221,0.74)';
  const lineSoft = light ? 'rgba(140,98,32,0.34)' : 'rgba(216,183,122,0.32)';

  ctx.strokeStyle = light ? 'rgba(140,98,32,0.58)' : 'rgba(216,183,122,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.strokeStyle = lineSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(58, 58, w - 116, h - 116);

  const cx = w / 2;
  const cy = h * 0.44;

  if (index === 0) {
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(130, h * 0.82); ctx.lineTo(130, 320);
    ctx.arc(cx, 320, 270, Math.PI, 0);
    ctx.lineTo(w - 130, h * 0.82);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = lineSoft;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(150, h * 0.80); ctx.lineTo(150, 325);
    ctx.arc(cx, 325, 250, Math.PI, 0);
    ctx.lineTo(w - 150, h * 0.80);
    ctx.closePath();
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, 155);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = goldGrad;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = goldGrad;
    ctx.font = ar ? '600 22px "Cairo", sans-serif' : '400 22px "Bodoni Moda", Georgia, serif';
    ctx.fillText(ar ? 'الفصل 01' : 'CHAPTER 01', cx, 265);

    ctx.fillStyle = inkMain;
    ctx.font = ar ? '700 88px "Diwani Letter", "Aref Ruqaa", serif' : '400 104px Allura, cursive';
    ctx.fillText(ar ? 'بداية جديدة' : 'A New Chapter', cx, 415);

    ctx.fillStyle = goldGrad;
    ctx.fillRect(cx - 80, 468, 160, 1.5);

    ctx.fillStyle = inkMuted;
    ctx.font = ar ? '500 28px "Cairo", sans-serif' : 'italic 400 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(ar ? 'نحتفل بزفاف' : 'Celebrating the Union of', cx, 555);

    ctx.fillStyle = goldGrad;
    ctx.font = ar ? '700 88px "Diwani Letter", "Aref Ruqaa", serif' : '400 88px Allura, cursive';
    ctx.fillText(ar ? 'أحمد و لبنى' : 'Ahmed & Lobna', cx, 668);

    ctx.fillStyle = inkMuted;
    ctx.font = ar ? '600 24px "Cairo", sans-serif' : '400 24px "Bodoni Moda", Georgia, serif';
    ctx.fillText(ar ? '25 ديسمبر 2026' : 'DECEMBER 25, 2026', cx, 755);
  } else if (index === 1) {
    ctx.strokeStyle = lineSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(150, h * 0.72); ctx.lineTo(150, 320);
    ctx.arc(cx, 320, 250, Math.PI, 0);
    ctx.lineTo(w - 150, h * 0.72);
    ctx.stroke();

    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx - 58, cy, 108, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 58, cy, 108, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = lineSoft;
    ctx.beginPath(); ctx.arc(cx - 58, cy, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 58, cy, 96, 0, Math.PI * 2); ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy - 118);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = goldGrad;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();

    for (const dir of [-1, 1]) {
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy + 25, 195, dir === -1 ? Math.PI * 0.65 : Math.PI * 0.05, dir === -1 ? Math.PI * 0.95 : Math.PI * 0.35);
      ctx.stroke();
      for (let k = 0; k < 7; k++) {
        const a = (dir === -1 ? 0.68 + k * 0.045 : 0.32 - k * 0.045) * Math.PI;
        const lx = cx + Math.cos(a) * 195;
        const ly = cy + 25 + Math.sin(a) * 195;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a + (dir === -1 ? 0.45 : -0.45));
        ctx.strokeStyle = goldGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = goldGrad;
    ctx.font = ar ? '700 76px "Diwani Letter", "Aref Ruqaa", serif' : '400 78px Allura, cursive';
    ctx.fillText(ar ? 'قلبان ووعد واحد' : 'Two Hearts, One Promise', cx, h * 0.79);
    ctx.fillStyle = inkMuted;
    ctx.font = ar ? '600 24px "Cairo", sans-serif' : '400 22px "Bodoni Moda", Georgia, serif';
    ctx.fillText(ar ? 'أحمد و لبنى' : 'A H M E D   &   L O B N A', cx, h * 0.855);
  } else {
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(cx, cy, 188, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = lineSoft;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, 170, 0, Math.PI * 2); ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = lineSoft;
    ctx.strokeRect(-142, -142, 284, 284);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = goldGrad;
    ctx.font = ar ? '700 108px "Diwani Letter", "Aref Ruqaa", serif' : '400 185px Allura, cursive';
    ctx.fillText(ar ? 'أحمد و لبنى' : 'A & L', cx, cy + 6);
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = inkMain;
    ctx.font = '400 34px "Bodoni Moda", Georgia, serif';
    ctx.fillText('25 · 12 · 2026', cx, h * 0.745);

    ctx.fillStyle = goldGrad;
    ctx.fillRect(cx - 75, h * 0.775, 150, 1.5);

    ctx.fillStyle = inkMuted;
    ctx.font = ar ? '500 26px "Cairo", sans-serif' : 'italic 400 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(ar ? 'الأبدية تبدأ في توليب' : 'Forever Begins at Tollip', cx, h * 0.84);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Fallback placeholder helper kept for backward compatibility if custom URL fails. */
export function placeholderTexture(label, w = 800, h = 1000) {
  return storyArtTexture(0, false, 'ar', w, h);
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

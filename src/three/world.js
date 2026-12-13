import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildEnvMap, buildSky } from './env.js';
import { marbleTexture, storyArtTexture, arabicHeroTexture, loadCover } from './textures.js';
import { loadGlyphFonts, textGeometry } from './glyphs.js';
import { Flora } from './flora.js';
import {
  COL_H, COL_S, columnParts, archParts, instanced, mat4,
  FairyLights, lanternParts, lightBeam, buildChandelier,
  banquetTableParts, stageParts, pictureFrame,
} from './architecture.js';
import { mulberry32 } from '../modules/utils.js';
import { CONFIG } from '../config.js';

const PI = Math.PI;

/**
 * Continuous 3D open-air luxury wedding terrace along -Z (modern 5-star hotel pavilion,
 * airy open sky, fairy-light canopies, floral arches, and sculptural installations).
 */
export async function createWorld({ canvas, isMobile, reduced, onProgress }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.75 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080706);
  scene.fog = new THREE.FogExp2(0x090706, 0.017);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 320);
  camera.position.set(0, 2.65, 15.5);

  onProgress?.(0.15);

  const envMap = buildEnvMap(renderer);
  scene.environment = envMap;
  scene.environmentIntensity = 0.9;

  const sky = buildSky(isMobile);
  scene.add(sky);

  // Shared materials (crisp 512 textures on both mobile & desktop)
  const darkMarbleTex = marbleTexture({ size: 512, dark: true, seed: 7, tile: true });
  darkMarbleTex.repeat.set(18, 90);
  const lightMarbleTex = marbleTexture({ size: 512, dark: false, seed: 7, tile: true });
  lightMarbleTex.repeat.set(18, 90);
  const stoneTex = marbleTexture({ size: 256, dark: true, seed: 19, tile: false });
  stoneTex.repeat.set(1, 2);
  const lightStoneTex = marbleTexture({ size: 256, dark: false, seed: 19, tile: false });
  lightStoneTex.repeat.set(1, 2);

  const goldAntique = new THREE.MeshStandardMaterial({
    color: 0xc89f56,
    metalness: 0.94,
    roughness: 0.24,
    envMapIntensity: 1.5,
  });
  const goldBright = new THREE.MeshStandardMaterial({
    color: 0xe6c88a,
    emissive: 0x32220b,
    emissiveIntensity: 0.35,
    metalness: 0.94,
    roughness: 0.18,
    envMapIntensity: 1.85,
  });
  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x26201a,
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.6,
  });
  const darkPanel = new THREE.MeshStandardMaterial({
    color: 0x0e0c0a,
    roughness: 0.55,
    metalness: 0.2,
  });
  const tableClothMat = new THREE.MeshStandardMaterial({
    color: 0xede3d2,
    roughness: 0.78,
    metalness: 0.04,
    emissive: 0x1c140a,
    emissiveIntensity: 0.25,
  });

  onProgress?.(0.3);

  // ───────── Open-Air Reflective Marble Terrace Floor ─────────
  const floorW = 46, floorL = 190, floorCenterZ = -62;
  let floorMat = null;
  if (!isMobile && !reduced) {
    const mirror = new Reflector(new THREE.PlaneGeometry(floorW, floorL), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x241d15,
    });
    mirror.rotation.x = -PI / 2;
    mirror.position.set(0, -0.015, floorCenterZ);
    scene.add(mirror);

    floorMat = new THREE.MeshPhysicalMaterial({
      map: darkMarbleTex,
      color: 0x13100c,
      roughness: 0.2,
      metalness: 0.14,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      transparent: true,
      opacity: 0.82,
      envMapIntensity: 1.15,
    });
    const marbleOverlay = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorL), floorMat);
    marbleOverlay.rotation.x = -PI / 2;
    marbleOverlay.position.set(0, 0, floorCenterZ);
    scene.add(marbleOverlay);
  } else {
    floorMat = new THREE.MeshStandardMaterial({
      map: darkMarbleTex,
      color: 0x1a1510,
      roughness: 0.22,
      metalness: 0.22,
      envMapIntensity: 1.3,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorL), floorMat);
    floor.rotation.x = -PI / 2;
    floor.position.set(0, 0, floorCenterZ);
    scene.add(floor);
  }

  // ───────── Luxury Wedding Ballroom Architecture (No long walls/corridors!) ─────────
  const col = columnParts();
  const arch = archParts();
  const colMats = [];
  const archMats = [];

  // Only the Hero Floral Entrance Arch (z = 0) & Final Kosha Celebration Arch (z = -126)
  colMats.push(mat4(-COL_S, 0, 0), mat4(COL_S, 0, 0));
  colMats.push(mat4(-COL_S, 0, -126), mat4(COL_S, 0, -126));

  scene.add(instanced(col.stone, darkStone, colMats));
  scene.add(instanced(col.gold, goldAntique, colMats));

  archMats.push(mat4(0, COL_H, 0), mat4(0, COL_H, -126));
  scene.add(instanced(arch.ring, darkStone, archMats));
  scene.add(instanced(arch.gold, goldBright, archMats));

  // Round Wedding Banquet Tables with Chiavari chairs & tall floral centerpiece stands
  const tableParts = banquetTableParts();
  const tablePositions = [
    // Reception ballroom flanking Countdown
    [-6.6, -15], [6.6, -15],
    [-8.6, -24], [8.6, -24],
    [-6.8, -34], [6.8, -34],
    // Cocktail & lounge tables flanking Our Story photo gallery
    [7.4, -49], [-7.4, -60], [7.4, -71],
    // Ballroom tables flanking the Wedding Day circular stage
    [-8.6, -84], [8.6, -84],
    [-7.8, -94], [7.8, -94],
    // Tables near Venue & Final celebration pavilion
    [-7.4, -112], [7.4, -112],
  ];
  const tableMats = tablePositions.map(([x, z], i) => mat4(x, 0, z, 1.0, i * 0.6));
  scene.add(instanced(tableParts.cloth, tableClothMat, tableMats));
  scene.add(instanced(tableParts.gold, goldAntique, tableMats));

  // Elevated Circular Ballroom Stage / Kosha steps under the "25 DECEMBER 2026" sculpture
  const stg = stageParts();
  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, 0, -88);
  stageGroup.add(new THREE.Mesh(stg.stone, darkStone), new THREE.Mesh(stg.gold, goldBright));
  scene.add(stageGroup);

  // Grand multi-tiered crystal & brass ballroom chandeliers overhead
  for (const [z, r] of [[5.5, 2.3], [-16, 2.5], [-28, 2.6], [-56, 2.4], [-88, 2.9], [-118, 2.5]]) {
    const ch = buildChandelier(r, goldBright);
    ch.position.set(0, 7.8, z);
    scene.add(ch);
  }

  onProgress?.(0.45);

  // ───────── Lush White Floral Arrangements ─────────
  const rnd = mulberry32(25122026);
  const flora = new Flora(rnd, isMobile ? 0.36 : 0.85);

  const archCurve = (z, r = COL_S - 0.12, t0 = 0.04, t1 = 0.96) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = PI * (t0 + (t1 - t0) * (i / 14));
      pts.push(new THREE.Vector3(Math.cos(a) * r, COL_H + Math.sin(a) * r, z));
    }
    return new THREE.CatmullRomCurve3(pts);
  };

  // Hero foreground terrace floral bouquets (left & right framing)
  flora.cluster(new THREE.Vector3(-5.8, 1.0, 10.5), new THREE.Vector3(0.5, 0.3, 0.8), 1.4, 18, [0.4, 0.78], 0.5);
  flora.cluster(new THREE.Vector3(5.8, 1.0, 10.5), new THREE.Vector3(-0.5, 0.3, 0.8), 1.4, 18, [0.4, 0.78], 0.5);

  // Hero Pavilion Arch garland + side base arrangements
  flora.garland(archCurve(0.36, COL_S - 0.05, 0.03, 0.97), 70, 0.62, [0.34, 0.68], new THREE.Vector3(0, 0, 1), 0.3);
  flora.garland(
    new THREE.CatmullRomCurve3([new THREE.Vector3(-COL_S + 0.15, 0.7, 0.38), new THREE.Vector3(-COL_S + 0.1, 3.2, 0.4), new THREE.Vector3(-COL_S + 0.05, COL_H, 0.38)]),
    24, 0.48, [0.32, 0.6], new THREE.Vector3(0.3, 0.1, 1), 0.25,
  );
  flora.garland(
    new THREE.CatmullRomCurve3([new THREE.Vector3(COL_S - 0.15, 0.7, 0.38), new THREE.Vector3(COL_S - 0.1, 3.2, 0.4), new THREE.Vector3(COL_S - 0.05, COL_H, 0.38)]),
    24, 0.48, [0.32, 0.6], new THREE.Vector3(-0.3, 0.1, 1), 0.25,
  );
  flora.cluster(new THREE.Vector3(-4.5, 0.75, 0.9), new THREE.Vector3(0.3, 0.4, 0.85), 1.15, 14, [0.32, 0.6], 0.3);
  flora.cluster(new THREE.Vector3(4.5, 0.75, 0.9), new THREE.Vector3(-0.3, 0.4, 0.85), 1.15, 14, [0.32, 0.6], 0.3);

  // Story gallery side accents
  flora.cluster(new THREE.Vector3(-4.7, 0.75, -49.4), new THREE.Vector3(0.5, 0.4, 0.8), 0.9, 10, [0.28, 0.5], 0.2);
  flora.cluster(new THREE.Vector3(4.7, 0.75, -60.4), new THREE.Vector3(-0.5, 0.4, 0.8), 0.9, 10, [0.28, 0.5], 0.2);
  flora.cluster(new THREE.Vector3(-4.4, 0.75, -71.4), new THREE.Vector3(0.5, 0.4, 0.8), 0.9, 10, [0.28, 0.5], 0.2);

  // Floral centerpiece bouquets on top of every banquet table stand!
  tablePositions.forEach(([tx, tz]) => {
    flora.cluster(new THREE.Vector3(tx, 2.02, tz), new THREE.Vector3(0, 1, 0), 0.58, 7, [0.24, 0.42], 0.2);
  });

  // Semi-circle of white roses framing the circular Wedding Day stage / kosha
  for (let i = 0; i < 5; i++) {
    const a = -PI * 0.82 + (i / 4) * PI * 0.64;
    flora.cluster(
      new THREE.Vector3(Math.cos(a) * 4.4, 0.75, -88 + Math.sin(a) * 4.4),
      new THREE.Vector3(-Math.cos(a) * 0.4, 0.6, 0.6),
      0.85, 8, [0.28, 0.48], 0.25,
    );
  }

  // Final Celebration Floral Arch
  flora.garland(archCurve(-125.6, COL_S - 0.06, 0.04, 0.96), 64, 0.62, [0.34, 0.68], new THREE.Vector3(0, 0, 1), 0.3);
  flora.cluster(new THREE.Vector3(-4.4, 0.85, -124.5), new THREE.Vector3(0.4, 0.4, 0.8), 1.25, 15, [0.34, 0.65], 0.3);
  flora.cluster(new THREE.Vector3(4.4, 0.85, -124.5), new THREE.Vector3(-0.4, 0.4, 0.8), 1.25, 15, [0.34, 0.65], 0.3);

  scene.add(flora.build());

  onProgress?.(0.6);

  // ───────── Festive Open-Air Fairy-Light Canopy & Modern Brass Lanterns ─────────
  const lights = new FairyLights();
  // Criss-crossing warm celebratory fairy-light canopies across the open-air terrace
  for (const z of [10, 4.5, -7, -14, -22, -28, -35, -88, -120]) {
    lights.strand(new THREE.Vector3(-7.5, 5.7, z), new THREE.Vector3(7.5, 5.7, z), 0.9, isMobile ? 14 : 24);
  }
  lights.strand(new THREE.Vector3(-7.5, 5.7, 10), new THREE.Vector3(7.5, 5.7, 4.5), 1.0, isMobile ? 12 : 20);
  lights.strand(new THREE.Vector3(7.5, 5.7, 10), new THREE.Vector3(-7.5, 5.7, 4.5), 1.0, isMobile ? 12 : 20);

  // Volumetric warm evening light beams (visible in Dark Mode for magical festive atmosphere)
  const beams = [];
  for (const [z, r, inten] of [[0.5, 4.6, 0.16], [-28, 4.4, 0.14], [-88, 4.8, 0.16], [-125, 5.0, 0.18]]) {
    const b = lightBeam({ height: 15, radius: r, intensity: inten });
    b.position.set(0, 13.5, z);
    b.rotation.x = 0.08;
    scene.add(b);
    beams.push(b);
  }

  // Warm glow on every banquet table centerpiece
  tablePositions.forEach(([tx, tz]) => {
    lights.addLanternGlow(tx, 1.35, tz);
  });

  const lanternMats = [];
  const lParts = lanternParts();
  for (const [x, z] of [
    [-4.6, 8.8], [4.6, 8.8],
    [-4.2, 2.2], [4.2, 2.2],
    [-5.0, -24.5], [5.0, -24.5],
    [-5.0, -31.5], [5.0, -31.5],
    [-5.2, -85], [5.2, -85],
    [-4.3, -123.5], [4.3, -123.5],
  ]) {
    lanternMats.push(mat4(x, 0, z, 1.05));
    lights.addLanternGlow(x, 0.36, z);
  }
  scene.add(instanced(lParts.gold, goldAntique, lanternMats));
  scene.add(
    instanced(
      lParts.glass,
      new THREE.MeshBasicMaterial({ color: 0xffd796, transparent: true, opacity: 0.28, depthWrite: false }),
      lanternMats,
    ),
  );
  scene.add(lights.build());

  // ───────── Warm Festive Scene Lighting ─────────
  const hemi = new THREE.HemisphereLight(0xffe9c7, 0x261a10, 1.05);
  scene.add(hemi);

  const heroKey = new THREE.PointLight(0xffd699, 72, 34, 1.4);
  heroKey.position.set(0, 5.8, 5.2);
  scene.add(heroKey);

  const heroLow = new THREE.PointLight(0xffe0ad, 42, 22, 1.4);
  heroLow.position.set(0, 2.5, 3.4);
  scene.add(heroLow);

  const heroRim = new THREE.PointLight(0xffc073, 52, 28, 1.4);
  heroRim.position.set(0, 5.8, -4.5);
  scene.add(heroRim);

  const travelLight = new THREE.PointLight(0xffd89e, 62, 36, 1.4);
  travelLight.position.set(2.5, 6.2, 6);
  scene.add(travelLight);

  const accentLight = new THREE.PointLight(0xf0b86b, 42, 30, 1.4);
  accentLight.position.set(-3.5, 4.2, -28);
  scene.add(accentLight);

  onProgress?.(0.72);

  // ───────── True 3D Extruded Typography ─────────
  const fonts = await loadGlyphFonts();

  const heroTextGroup = new THREE.Group();
  heroTextGroup.position.set(0, 3.8, -1.6);
  const make3DLine = (font, str, scale, y, depth, mat, tracking = 0) => {
    const { geometry } = textGeometry(font, str, { depth, bevel: depth * 0.18, segs: 8, centerY: true, tracking });
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.scale.setScalar(scale);
    mesh.position.y = y;
    return mesh;
  };
  const heroGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe6c88a,
    emissive: 0x32220b,
    emissiveIntensity: 0.35,
    metalness: 0.94,
    roughness: 0.18,
    envMapIntensity: 1.85,
  });
  const heroEnGroup = new THREE.Group();
  const ahmedMesh = make3DLine(fonts.script, CONFIG.groom, 1.85, 1.12, 0.055, heroGoldMat);
  const ampMesh = make3DLine(fonts.script, '&', 1.05, 0.05, 0.04, heroGoldMat);
  const lobnaMesh = make3DLine(fonts.script, CONFIG.bride, 1.85, -1.05, 0.055, heroGoldMat);
  const ruleGeo = new THREE.BoxGeometry(1.1, 0.016, 0.016);
  const ruleL = new THREE.Mesh(ruleGeo, heroGoldMat); ruleL.position.set(-1.15, 0.05, 0);
  const ruleR = new THREE.Mesh(ruleGeo, heroGoldMat); ruleR.position.set(1.15, 0.05, 0);
  heroEnGroup.add(ahmedMesh, ampMesh, lobnaMesh, ruleL, ruleR);

  // High-res gold calligraphic Arabic nameplate ("أحمد و لبنى") for Arabic mode
  let arHeroDark = arabicHeroTexture(false);
  let arHeroLight = arabicHeroTexture(true);
  const heroArMat = new THREE.MeshBasicMaterial({ map: arHeroDark, transparent: true, depthWrite: false });
  const heroArMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 4.65), heroArMat);
  heroArMesh.visible = false;

  heroTextGroup.add(heroEnGroup, heroArMesh);
  scene.add(heroTextGroup);

  // ───────── Scene 03: 3D Countdown Monoliths (z = -28) ─────────
  const countdownGroup = new THREE.Group();
  countdownGroup.position.set(0, 2.3, -28);
  const cdUnits = ['days', 'hours', 'minutes', 'seconds'];
  const cdLabelsEn = ['DAYS', 'HOURS', 'MINUTES', 'SECONDS'];
  const cdLabelsAr = ['أيام', 'ساعات', 'دقائق', 'ثواني'];
  const cdCanvases = {};
  const cdMeshes = [];
  let currentTheme = 'dark';
  let currentLang = 'ar';

  const drawCountdownFace = (ctx, val, idx) => {
    const w = 384, h = 512;
    const light = currentTheme === 'light';
    const ar = currentLang === 'ar';
    const label = ar ? cdLabelsAr[idx] : cdLabelsEn[idx];
    const g = ctx.createLinearGradient(0, 0, w, h);
    if (light) {
      g.addColorStop(0, '#fbf6ed'); g.addColorStop(0.5, '#f2e8d7'); g.addColorStop(1, '#e8d8be');
    } else {
      g.addColorStop(0, '#17130e'); g.addColorStop(0.5, '#0e0b08'); g.addColorStop(1, '#15110c');
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = light ? 'rgba(154,112,46,.55)' : 'rgba(216,183,122,.45)'; ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = light ? 'rgba(154,112,46,.22)' : 'rgba(216,183,122,.18)'; ctx.lineWidth = 1;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = light ? 'rgba(154,112,46,.28)' : 'rgba(216,183,122,.22)';
    ctx.beginPath(); ctx.moveTo(46, 330); ctx.lineTo(w - 46, 330); ctx.stroke();
    const ng = ctx.createLinearGradient(0, 120, 0, 300);
    if (light) {
      ng.addColorStop(0, '#2a1f12'); ng.addColorStop(0.5, '#6b4c1e'); ng.addColorStop(1, '#261c10');
    } else {
      ng.addColorStop(0, '#f7e6bf'); ng.addColorStop(0.5, '#d8b77a'); ng.addColorStop(1, '#9d7536');
    }
    ctx.fillStyle = ng; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '400 154px "Bodoni Moda", Georgia, serif';
    ctx.fillText(val, w / 2, 224);
    ctx.fillStyle = light ? '#7e5c27' : '#c8a464';
    ctx.font = ar ? '600 28px "Cairo", sans-serif' : '500 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(ar ? label : label.split('').join(' '), w / 2, 392);
  };

  cdUnits.forEach((u, i) => {
    const c = document.createElement('canvas'); c.width = 384; c.height = 512;
    const ctx = c.getContext('2d');
    drawCountdownFace(ctx, '00', i);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    cdCanvases[u] = { ctx, tex, idx: i, last: '' };

    const slab = new THREE.Group();
    const x = (i - 1.5) * 1.92;
    slab.position.set(x, 0, Math.abs(i - 1.5) * 0.22);
    slab.rotation.y = (1.5 - i) * 0.08;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 2.08, 0.14),
      [goldAntique, goldAntique, goldAntique, goldAntique,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.15, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.28 }),
        darkPanel],
    );
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), goldAntique);
    stand.position.y = -1.7;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.5), darkStone);
    foot.position.y = -2.26;
    slab.add(body, stand, foot);
    countdownGroup.add(slab);
    cdMeshes.push(slab);
  });
  scene.add(countdownGroup);

  // ───────── Scene 04: Our Story Luxury Freestanding Brass Photo Easels (z = -50, -61, -72) ─────────
  const storyFrames = [];
  const storyLayout = [
    { x: -2.4, z: -50, ry: 0.22, label: 'Chapter I · Replace in config' },
    { x: 2.4, z: -61, ry: -0.22, label: 'Chapter II · Replace in config' },
    { x: -2.1, z: -72, ry: 0.18, label: 'Chapter III · Replace in config' },
  ];

  const legGeo = new THREE.CylinderGeometry(0.032, 0.038, 4.4, 8);
  const barGeo = new THREE.BoxGeometry(2.85, 0.07, 0.12);

  for (let i = 0; i < storyLayout.length; i++) {
    const cfg = storyLayout[i];
    const g = new THREE.Group();
    g.position.set(cfg.x, 0, cfg.z);
    g.rotation.y = cfg.ry;

    // Sleek brass gallery easel tripod (looks like a real luxury wedding photo stand)
    const legL = new THREE.Mesh(legGeo, goldAntique);
    legL.position.set(-1.12, 2.15, -0.15); legL.rotation.z = -0.08;
    const legR = new THREE.Mesh(legGeo, goldAntique);
    legR.position.set(1.12, 2.15, -0.15); legR.rotation.z = 0.08;
    const legB = new THREE.Mesh(legGeo, goldAntique);
    legB.position.set(0, 2.1, -0.95); legB.rotation.x = 0.36;
    const ledge = new THREE.Mesh(barGeo, goldBright);
    ledge.position.set(0, 0.88, 0.05);
    g.add(legL, legR, legB, ledge);

    const initialTex = storyArtTexture(i, false, currentLang, 800, 1000);
    let customTex = null;
    if (CONFIG.images.story[i]) {
      customTex = await loadCover(CONFIG.images.story[i], 0.8);
    }
    const pf = pictureFrame(2.45, 3.15, goldAntique, customTex || initialTex);
    pf.position.set(0, 2.55, 0.05);
    g.add(pf);
    scene.add(g);
    storyFrames.push({ index: i, group: g, frame: pf, img: pf.userData.img, cover: pf.userData.cover, curTex: initialTex, customTex });
  }

  // ───────── Scene 05: The Wedding Day Sculptural Date (z = -88) ─────────
  const dateGroup = new THREE.Group();
  dateGroup.position.set(0, 3.05, -88);
  const num25 = make3DLine(fonts.display, '25', 3.4, 0.55, 0.14, goldBright, 0.04);
  const decMesh = make3DLine(fonts.display, 'DECEMBER', 0.52, -1.35, 0.03, goldAntique, 0.28);
  const yrMesh = make3DLine(fonts.display, '2026', 0.42, -2.05, 0.028, goldAntique, 0.35);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.24, 48), darkStone);
  plinth.position.y = -2.95;
  const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.032, 8, 64).rotateX(PI / 2), goldBright);
  plinthRing.position.y = -2.83;

  dateGroup.add(num25, decMesh, yrMesh, plinth, plinthRing);
  scene.add(dateGroup);

  onProgress?.(1);

  function updateCountdown(days, hours, minutes, seconds) {
    const map = { days, hours, minutes, seconds };
    for (const u of cdUnits) {
      const d = cdCanvases[u];
      if (d.last !== map[u]) {
        d.last = map[u];
        drawCountdownFace(d.ctx, map[u], d.idx);
        d.tex.needsUpdate = true;
      }
    }
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 58 : 42;
    camera.updateProjectionMatrix();
    if (lights.flameMat) lights.flameMat.uniforms.uScale.value = h * 0.65;
  }
  resize();
  window.addEventListener('resize', resize);

  function refreshDynamicTextures() {
    const light = currentTheme === 'light';
    const ar = currentLang === 'ar';
    heroEnGroup.visible = !ar;
    heroArMesh.visible = ar;
    // Rebuild Arabic 3D nameplate texture freshly so loaded Arabic font glyphs are always guaranteed
    if (ar) {
      arHeroDark?.dispose?.();
      arHeroLight?.dispose?.();
      arHeroDark = arabicHeroTexture(false);
      arHeroLight = arabicHeroTexture(true);
    }
    heroArMat.map = light ? arHeroLight : arHeroDark;
    heroArMat.needsUpdate = true;

    for (const u of cdUnits) {
      const d = cdCanvases[u];
      drawCountdownFace(d.ctx, d.last || '00', d.idx);
      d.tex.needsUpdate = true;
    }

    storyFrames.forEach((sf) => {
      if (!sf.customTex) {
        sf.curTex?.dispose?.();
        sf.curTex = storyArtTexture(sf.index, light, currentLang, 800, 1000);
        sf.img.material.map = sf.curTex;
        sf.img.material.emissiveMap = sf.curTex;
        sf.img.material.needsUpdate = true;
      }
      sf.cover.material.color.setHex(light ? 0xf2e8d7 : 0x0b0907);
    });
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ar';
    refreshDynamicTextures();
  }

  function setTheme(mode) {
    currentTheme = mode;
    const light = mode === 'light';
    scene.background.setHex(light ? 0xdbe7f2 : 0x070c17);
    scene.fog.color.setHex(light ? 0xdde8f2 : 0x0a101e);
    scene.fog.density = light ? 0.0085 : 0.013;
    sky.material.uniforms.uLight.value = light ? 1 : 0;

    if (floorMat) {
      floorMat.map = light ? lightMarbleTex : darkMarbleTex;
      floorMat.color.setHex(light ? 0xf5ede0 : 0x13100c);
      floorMat.opacity = light ? 0.88 : 0.82;
      floorMat.needsUpdate = true;
    }
    darkStone.map = light ? lightStoneTex : stoneTex;
    darkStone.color.setHex(light ? 0xebe2d3 : 0x26201a);
    darkStone.needsUpdate = true;
    darkPanel.color.setHex(light ? 0xd9cdb8 : 0x0e0c0a);

    goldBright.color.setHex(light ? 0x7a5219 : 0xe6c88a);
    goldBright.metalness = light ? 0.72 : 0.94;
    goldBright.roughness = light ? 0.28 : 0.18;
    goldBright.emissive.setHex(light ? 0x261504 : 0x32220b);
    goldBright.emissiveIntensity = light ? 0.28 : 0.35;

    // Dedicated high-contrast royal bronze-gold for the 3D hero names in Light Mode
    // so "Ahmed & Lobna" stands out sharply against the bright blue sky & clouds!
    heroGoldMat.color.setHex(light ? 0x523107 : 0xebd092);
    heroGoldMat.metalness = light ? 0.52 : 0.94;
    heroGoldMat.roughness = light ? 0.32 : 0.18;
    heroGoldMat.emissive.setHex(light ? 0x241202 : 0x38250b);
    heroGoldMat.emissiveIntensity = light ? 0.45 : 0.38;
    heroGoldMat.envMapIntensity = light ? 0.85 : 1.85;
    goldAntique.color.setHex(light ? 0x865d20 : 0xc89f56);
    goldAntique.metalness = light ? 0.76 : 0.94;

    hemi.intensity = light ? 1.55 : 1.05;
    hemi.groundColor.setHex(light ? 0xdacbb4 : 0x261a10);
    renderer.toneMappingExposure = light ? 1.04 : 1.16;
    beams.forEach((b) => (b.visible = !light));
    if (lights.flameMat) lights.flameMat.uniforms.uFade.value = light ? 0.55 : 1.15;

    refreshDynamicTextures();
  }

  function render(t, storyP, dayP, camPos, camLook) {
    sky.material.uniforms.uTime.value = t;
    if (lights.flameMat) lights.flameMat.uniforms.uTime.value = t;
    beams.forEach((b) => (b.material.uniforms.uTime.value = t));

    travelLight.position.set(camPos.x + Math.sin(t * 0.4) * 2.0 + 2.0, 5.6, camPos.z - 5.5);
    accentLight.position.set(camPos.x - 3.0, 3.8 + Math.cos(t * 0.35) * 0.5, camPos.z - 12.0);

    heroTextGroup.position.y = 3.8 + Math.sin(t * 0.65) * 0.035;
    dateGroup.rotation.y = Math.sin(t * 0.35) * 0.05 + (dayP - 0.5) * 0.4;

    cdMeshes.forEach((m, i) => {
      m.position.y = Math.sin(t * 0.85 + i * 0.85) * 0.035;
    });

    storyFrames.forEach((sf, i) => {
      const start = i * 0.28;
      const local = THREE.MathUtils.clamp((storyP - start) / 0.26, 0, 1);
      const eased = 1 - Math.pow(1 - local, 3);
      sf.cover.scale.y = Math.max(0.0001, 1 - eased);
      sf.cover.visible = eased < 0.995;
      sf.frame.rotation.y = Math.sin(t * 0.38 + i) * 0.025 + (local - 0.5) * 0.07;
    });

    camera.position.copy(camPos);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    updateCountdown,
    setTheme,
    setLang,
    render,
    dispose() {
      window.removeEventListener('resize', resize);
      envMap.dispose();
      renderer.dispose();
    },
  };
}

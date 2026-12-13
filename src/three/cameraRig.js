import * as THREE from 'three';

/**
 * Section-locked continuous 3D camera choreography.
 * Instead of guessing normalized scroll ratios against uneven DOM heights,
 * each chapter's actual DOM bounding box drives its exact 3D architectural space,
 * with smooth Hermite interpolation between zones so movement is 100% continuous.
 */
export function createCameraRig() {
  // Ordered zones matching the 6 <section class="chapter"> elements in index.html
  const zones = [
    {
      id: 'hero',
      p0: new THREE.Vector3(0, 2.7, 15.5),
      p1: new THREE.Vector3(0, 2.8, 4.5),
      l0: new THREE.Vector3(0, 3.4, -2.0),
      l1: new THREE.Vector3(0, 3.3, -6.0),
    },
    {
      id: 'countdown',
      p0: new THREE.Vector3(0, 2.45, -18.8),
      p1: new THREE.Vector3(0.45, 2.45, -20.2),
      l0: new THREE.Vector3(0, 2.35, -28.0),
      l1: new THREE.Vector3(0, 2.35, -28.0),
    },
    {
      id: 'story',
      // 3 sub-frames woven smoothly through the gallery corridor
      multi: [
        { p: new THREE.Vector3(1.1, 2.65, -43.2), l: new THREE.Vector3(-2.1, 2.55, -50.0) },
        { p: new THREE.Vector3(-1.1, 2.65, -54.2), l: new THREE.Vector3(2.1, 2.55, -61.0) },
        { p: new THREE.Vector3(1.0, 2.65, -65.2), l: new THREE.Vector3(-1.8, 2.55, -72.0) },
      ],
    },
    {
      id: 'day',
      p0: new THREE.Vector3(2.8, 3.05, -79.2),
      p1: new THREE.Vector3(-2.8, 2.95, -79.6),
      l0: new THREE.Vector3(0, 2.85, -88.0),
      l1: new THREE.Vector3(0, 2.85, -88.0),
    },
    {
      id: 'venue',
      p0: new THREE.Vector3(0, 2.75, -97.0),
      p1: new THREE.Vector3(0, 2.75, -101.0),
      l0: new THREE.Vector3(0, 2.6, -114.0),
      l1: new THREE.Vector3(0, 2.6, -114.0),
    },
    {
      id: 'final',
      p0: new THREE.Vector3(0, 2.85, -113.0),
      p1: new THREE.Vector3(0, 3.1, -108.5), // emotional cinematic pullback framing the illuminated floral arch
      l0: new THREE.Vector3(0, 3.6, -124.0),
      l1: new THREE.Vector3(0, 3.8, -125.0),
    },
  ];

  const curPos = zones[0].p0.clone();
  const curLook = zones[0].l0.clone();
  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const tmpL = new THREE.Vector3();

  let mx = 0, my = 0, smx = 0, smy = 0;
  const onPointer = (e) => {
    mx = (e.clientX / window.innerWidth - 0.5) * 2;
    my = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  function sampleZone(z, t, outP, outL) {
    const s = THREE.MathUtils.clamp(t, 0, 1);
    if (z.multi) {
      const segs = z.multi.length - 1;
      const scaled = s * segs;
      const i = Math.min(segs - 1, Math.floor(scaled));
      const f = scaled - i;
      const e = f * f * (3 - 2 * f);
      outP.lerpVectors(z.multi[i].p, z.multi[i + 1].p, e);
      outL.lerpVectors(z.multi[i].l, z.multi[i + 1].l, e);
    } else {
      outP.lerpVectors(z.p0, z.p1, s);
      outL.lerpVectors(z.l0, z.l1, s);
    }
  }

  let sections = [];
  function cacheSections() {
    sections = zones
      .map((z) => {
        const el = document.getElementById(z.id);
        return el ? { z, top: el.offsetTop, height: el.offsetHeight } : null;
      })
      .filter(Boolean);
  }
  cacheSections();
  window.addEventListener('resize', cacheSections, { passive: true });
  window.addEventListener('load', cacheSections, { once: true });

  let lastTime = performance.now();

  function update(isMobile, reduced) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
    lastTime = now;
    if (!sections.length) cacheSections();
    const y = window.scrollY;
    const vh = window.innerHeight;

    let storyProgress = 0;
    let dayProgress = 0;

    let activeIdx = 0;
    let localT = 0;
    for (let i = 0; i < sections.length; i++) {
      const { top, height, z } = sections[i];
      const span = Math.max(1, height - vh);
      if (y >= top && y <= top + height) {
        activeIdx = i;
        localT = THREE.MathUtils.clamp((y - top) / span, 0, 1);
        if (z.id === 'story') storyProgress = localT;
        if (z.id === 'day') dayProgress = localT;
        break;
      } else if (y > top + height) {
        activeIdx = i;
        localT = 1;
        if (z.id === 'story') storyProgress = 1;
        if (z.id === 'day') dayProgress = 1;
      }
    }

    const cur = sections[activeIdx];
    const next = sections[activeIdx + 1];

    const stickyEnd = cur.top + Math.max(0, cur.height - vh);
    if (next && y > stickyEnd) {
      const blend = THREE.MathUtils.clamp((y - stickyEnd) / vh, 0, 1);
      const ease = blend * blend * (3 - 2 * blend);
      sampleZone(cur.z, 1, targetPos, targetLook);
      sampleZone(next.z, 0, tmpP, tmpL);
      targetPos.lerp(tmpP, ease);
      targetLook.lerp(tmpL, ease);
    } else {
      sampleZone(cur.z, localT, targetPos, targetLook);
    }

    if (!isMobile && !reduced) {
      smx += (mx - smx) * 0.04;
      smy += (my - smy) * 0.04;
      targetPos.x += smx * 0.42;
      targetPos.y -= smy * 0.2;
    }

    // Tighter, zero-lag responsive damping on mobile touch scroll
    const speed = isMobile ? 14.0 : 8.0;
    const damp = reduced ? 1 : 1 - Math.exp(-speed * dt);
    curPos.lerp(targetPos, damp);
    curLook.lerp(targetLook, damp);
    return { pos: curPos, look: curLook, storyProgress, dayProgress };
  }

  return {
    update,
    refresh: cacheSections,
    dispose() {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', cacheSections);
    },
  };
}

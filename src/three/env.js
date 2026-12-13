import * as THREE from 'three';

/** Hand-lit studio environment map for realistic metallic gold reflections. */
export function buildEnvMap(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(40, 24, 40),
    new THREE.MeshBasicMaterial({ color: 0x0d1018, side: THREE.BackSide }),
  );
  s.add(room);
  const warm = (k) => new THREE.Color(1.0, 0.82, 0.54).multiplyScalar(k);
  const panel = (w, h, x, y, z, k, ry = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: warm(k), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    s.add(m);
    return m;
  };
  panel(14, 1.4, 0, 11.5, 2, 8.5);
  panel(2.4, 12, -15, 3, 0, 4.8, Math.PI / 2);
  panel(2.4, 12, 15, 3, 0, 4.0, -Math.PI / 2);
  panel(10, 3, 0, 2, -19, 3.0);
  panel(6, 6, 6, 9, 14, 2.2, Math.PI);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  s.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  return tex;
}

/**
 * Physically-inspired realistic procedural sky dome:
 * - Dark Mode: natural clear midnight-blue night sky, soft full moon with realistic halo,
 *   delicate moonlit wisps of cloud, and crisp pinpoint twinkling stars.
 * - Light Mode: realistic clear blue sky with sunlit fluffy multi-octave cumulus clouds
 *   (directional sunlight shading + soft blue-grey undersides + natural horizon scatter).
 */
export function buildSky(isMobile = false) {
  const octaves = isMobile ? 3 : 5;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uLight: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform float uLight;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < ${octaves}; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.49;
        }
        return v;
      }

      float h3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Curved atmospheric cloud plane projection
        vec2 uv = d.xz / (h + 0.16) * 0.85;
        vec2 drift = vec2(uTime * 0.009, -uTime * 0.004);

        // Multi-scale realistic cloud density + directional sunlight self-shadowing
        float base = fbm(uv + drift);
        float detail = fbm(uv * 2.4 - drift * 0.6 + base * 0.75);
        float density = smoothstep(0.46, 0.80, base * 0.68 + detail * 0.42);
        // Sample slightly toward the sun to compute realistic cloud volume shading
        vec2 sunStep = vec2(0.06, -0.09);
        float baseSun = fbm(uv + drift + sunStep);
        float densitySun = smoothstep(0.46, 0.80, baseSun * 0.68 + detail * 0.42);
        float cloudLit = clamp(0.62 + (density - densitySun) * 2.2, 0.15, 1.0);
        float horizonFade = smoothstep(0.015, 0.19, h) * smoothstep(0.98, 0.25, h);
        float cloud = density * horizonFade;

        // ══════════════ DARK MODE: Natural Clear Starry Night Sky + Full Moon ══════════════
        vec3 moonDir = normalize(vec3(0.28, 0.26, -0.92));
        float moonDot = max(dot(d, moonDir), 0.0);
        float moonDisc = smoothstep(0.9991, 0.9995, moonDot);
        float moonGlow = pow(moonDot, 22.0) * 0.38 + pow(moonDot, 4.0) * 0.14;

        vec3 nightHor = vec3(0.055, 0.088, 0.155);
        vec3 nightMid = vec3(0.022, 0.040, 0.085);
        vec3 nightZen = vec3(0.007, 0.014, 0.036);
        vec3 skyD = mix(nightHor, nightMid, smoothstep(0.0, 0.26, h));
        skyD = mix(skyD, nightZen, smoothstep(0.20, 0.88, h));

        // Soft silvery moonlight scatter & disc
        skyD += vec3(0.55, 0.68, 0.88) * moonGlow;
        skyD = mix(skyD, vec3(0.96, 0.97, 1.0), moonDisc);

        // Delicate natural moonlit night clouds
        vec3 nightCloudCol = mix(vec3(0.045, 0.065, 0.11), vec3(0.22, 0.28, 0.38), cloudLit * (0.45 + moonGlow * 1.4));
        skyD = mix(skyD, nightCloudCol, cloud * 0.42);

        // Crisp natural circular pinpoint stars (no blocky grid squares!)
        float starMask = smoothstep(0.05, 0.28, h) * (1.0 - cloud * 0.85) * (1.0 - moonDisc);
        vec2 starUV = vec2(atan(d.x, d.z) * 18.0, asin(clamp(d.y, -1.0, 1.0)) * 36.0);
        float stars = 0.0;
        // Layer 1: fine distant stars
        vec2 id1 = floor(starUV * 3.4);
        vec2 f1 = fract(starUV * 3.4) - 0.5;
        float rnd1 = hash21(id1);
        if (rnd1 > 0.86) {
          vec2 off = vec2(hash21(id1 + 13.7), hash21(id1 + 29.3)) - 0.5;
          float dist = length(f1 - off * 0.65);
          float tw = 0.65 + 0.35 * sin(uTime * 1.5 + rnd1 * 80.0);
          stars += smoothstep(0.085, 0.0, dist) * tw * 0.85;
        }
        // Layer 2: slightly brighter pinpoint stars
        vec2 id2 = floor(starUV * 1.7);
        vec2 f2 = fract(starUV * 1.7) - 0.5;
        float rnd2 = hash21(id2 + 71.1);
        if (rnd2 > 0.92) {
          vec2 off = vec2(hash21(id2 + 41.2), hash21(id2 + 57.8)) - 0.5;
          float dist = length(f2 - off * 0.6);
          float tw = 0.72 + 0.28 * sin(uTime * 1.1 + rnd2 * 60.0);
          stars += smoothstep(0.065, 0.0, dist) * tw * 1.1;
        }
        vec3 starTint = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.95, 0.88), fract(rnd1 * 19.7));
        skyD += stars * starTint * starMask;

        // ══════════════ LIGHT MODE: Realistic Clear Blue Sky + Sunlit Cumulus Clouds ══════════════
        vec3 sunDir = normalize(vec3(0.22, 0.24, -0.94));
        float sunDot = max(dot(d, sunDir), 0.0);
        float sunHalo = pow(sunDot, 12.0) * 0.32 + pow(sunDot, 140.0) * 0.75;

        vec3 dayHor = vec3(0.86, 0.91, 0.96);
        vec3 dayMid = vec3(0.47, 0.69, 0.90);
        vec3 dayZen = vec3(0.21, 0.46, 0.78);
        vec3 skyL = mix(dayHor, dayMid, smoothstep(0.0, 0.30, h));
        skyL = mix(skyL, dayZen, smoothstep(0.24, 0.92, h));
        // Subtle warm golden-afternoon sunlight near the sun
        skyL += vec3(1.0, 0.93, 0.80) * sunHalo;

        // Realistic 3D-shaded white cumulus clouds (soft blue-grey undersides, crisp white sunlit tops)
        vec3 cloudShadowL = vec3(0.68, 0.75, 0.84);
        vec3 cloudSunL = vec3(1.0, 0.99, 0.97);
        vec3 dayCloudCol = mix(cloudShadowL, cloudSunL, clamp(cloudLit + sunHalo * 0.25, 0.0, 1.0));
        skyL = mix(skyL, dayCloudCol, cloud * 0.90);

        gl_FragColor = vec4(mix(skyD, skyL, uLight), 1.0);
      }
    `,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 22), mat);
  m.scale.setScalar(250);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

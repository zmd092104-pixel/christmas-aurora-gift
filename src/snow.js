import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Video 2 Multi-Depth Snowflake Particle System (Linear HDR Calibrated)
 *  - Tier 0 (Bokeh Foreground): large soft out-of-focus snow bokeh orbs
 *  - Tier 1 (Crystalline Midground): crisp 6-pointed dendritic ice snowflakes tumbling in 3D wind
 *  - Tier 2 (Sparkling Snowfield Dust): abundant fine twinkling winter snow grains across sky & horizon
 */
export function createSnowflakeSystem() {
  const rand = mulberry32(778899);
  const group = new THREE.Group();

  const BOKEH_COUNT = 200;
  const CRYSTAL_COUNT = 1050;
  const DUST_COUNT = 3400;
  const TOTAL = BOKEH_COUNT + CRYSTAL_COUNT + DUST_COUNT;

  const positions = new Float32Array(TOTAL * 3);
  const params = new Float32Array(TOTAL * 4);
  const drift = new Float32Array(TOTAL * 3);

  let idx = 0;
  const addFlake = (x, y, z, size, speed, phase, tier, swirlAmp, spinSpeed, brightness) => {
    const i3 = idx * 3;
    const i4 = idx * 4;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    params[i4] = size;
    params[i4 + 1] = speed;
    params[i4 + 2] = phase;
    params[i4 + 3] = tier;
    drift[i3] = swirlAmp;
    drift[i3 + 1] = spinSpeed;
    drift[i3 + 2] = brightness;
    idx++;
  };

  // Tier 0: Large soft foreground bokeh snowflakes
  for (let i = 0; i < BOKEH_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 4.6 + rand() * 14.0;
    addFlake(
      Math.cos(a) * r,
      rand() * 16.0 - 0.5,
      Math.sin(a) * r,
      3.2 + rand() * 4.0,
      0.55 + rand() * 0.65,
      rand() * Math.PI * 2,
      0.0,
      0.75 + rand() * 0.95,
      (rand() - 0.5) * 0.45,
      0.14 + rand() * 0.16
    );
  }

  // Tier 1: Crisp 6-pointed crystalline snowflakes
  for (let i = 0; i < CRYSTAL_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1.8 + Math.pow(rand(), 0.72) * 18.0;
    addFlake(
      Math.cos(a) * r,
      rand() * 17.5 - 0.5,
      Math.sin(a) * r,
      1.6 + rand() * 2.0,
      0.65 + rand() * 0.85,
      rand() * Math.PI * 2,
      1.0,
      0.55 + rand() * 0.85,
      (rand() - 0.5) * 1.4,
      0.34 + rand() * 0.28
    );
  }

  // Tier 2: Dense sparkling ambient & background snow dust
  for (let i = 0; i < DUST_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1.2 + Math.pow(rand(), 0.68) * 26.0;
    addFlake(
      Math.cos(a) * r,
      rand() * 19.0 - 0.5,
      Math.sin(a) * r,
      0.55 + rand() * 1.0,
      0.42 + rand() * 0.82,
      rand() * Math.PI * 2,
      2.0,
      0.38 + rand() * 0.72,
      (rand() - 0.5) * 0.8,
      0.24 + rand() * 0.34
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 32);

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uIntensity: { value: 1.0 },
    uWind: { value: 0.32 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uIntensity;
      uniform float uWind;

      attribute vec4 aParams;
      attribute vec3 aDrift;

      varying float vTier;
      varying float vRot;
      varying float vAlpha;
      varying float vTint;

      void main() {
        float heightSpan = 18.0;
        float y = mod(position.y - uTime * aParams.y + heightSpan * 100.0, heightSpan) - 0.4;

        float yFade = smoothstep(-0.35, 1.35, y) * smoothstep(heightSpan - 0.4, heightSpan - 3.2, y);

        float t = uTime * 0.48 + aParams.z;
        float swirlX = sin(t + y * 0.28) * aDrift.x + cos(t * 0.62 + position.z * 0.15) * aDrift.x * 0.45;
        float swirlZ = cos(t * 0.85 + y * 0.24) * aDrift.x + sin(t * 0.5 + position.x * 0.15) * aDrift.x * 0.45;
        float windDrift = mod(position.x + uTime * uWind + 26.0, 52.0) - 26.0;

        vec3 pos = vec3(windDrift + swirlX, y, position.z + swirlZ);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(0.8, -mvPos.z);

        float nearFade = smoothstep(1.6, 4.2, dist);
        float farFade = smoothstep(38.0, 14.0, dist);
        float dofBoost = aParams.w < 0.5 ? (1.0 + smoothstep(11.0, 3.8, dist) * 1.05) : 1.0;

        float twinkle = 0.70 + 0.30 * sin(uTime * (2.0 + aParams.y * 2.2) + aParams.z * 3.0);

        vTier = aParams.w;
        vRot = uTime * aDrift.y + aParams.z;
        vAlpha = yFade * nearFade * farFade * aDrift.z * twinkle * uIntensity;
        vTint = fract(aParams.z * 13.37);

        float maxPt = aParams.w < 0.5 ? 46.0 : (aParams.w < 1.5 ? 20.0 : 9.0);
        gl_PointSize = clamp(aParams.x * dofBoost * (38.0 / dist) * uPixelRatio, 1.1, maxPt);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTier;
      varying float vRot;
      varying float vAlpha;
      varying float vTint;

      void main() {
        if (vAlpha <= 0.003) discard;
        vec2 uv = (gl_PointCoord - 0.5) * 2.0; // -1..1
        float r = length(uv);
        if (r > 1.0) discard;

        // Smooth radial edge fade eliminates any possibility of square bounding-box halos
        float radialFade = smoothstep(1.0, 0.72, r);
        vec3 snowLinear = mix(vec3(0.62, 0.80, 1.0), vec3(0.95, 0.98, 1.0), vTint);
        float shape = 0.0;

        if (vTier < 0.5) {
          // Tier 0: Soft Video-2 foreground bokeh orb
          float softDisc = smoothstep(0.95, 0.25, r);
          float innerGlow = exp(-r * r * 3.8) * 0.45;
          float bokehRim = exp(-pow((r - 0.58) * 5.2, 2.0)) * 0.25;
          shape = (softDisc * 0.38 + innerGlow + bokehRim) * radialFade;
        } else if (vTier < 1.5) {
          // Tier 1: Crisp 6-pointed dendritic snowflake crystal
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 p = mat2(c, -s, s, c) * uv;

          float ang = atan(p.y, p.x);
          float sector = 3.14159265 / 3.0;
          ang = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
          vec2 q = vec2(cos(ang), sin(ang)) * r;

          float arm = smoothstep(0.085, 0.018, abs(q.y)) * smoothstep(0.90, 0.68, q.x);

          vec2 b1 = q - vec2(0.54, 0.0);
          float d1 = abs(b1.y * 0.866 - b1.x * 0.5);
          float len1 = b1.x * 0.866 + b1.y * 0.5;
          float barb1 = smoothstep(0.068, 0.015, d1) * step(0.0, len1) * smoothstep(0.30, 0.18, len1);

          vec2 b2 = q - vec2(0.28, 0.0);
          float d2 = abs(b2.y * 0.866 - b2.x * 0.5);
          float len2 = b2.x * 0.866 + b2.y * 0.5;
          float barb2 = smoothstep(0.062, 0.015, d2) * step(0.0, len2) * smoothstep(0.20, 0.12, len2);

          float core = exp(-r * r * 16.0) * 0.85;
          float mist = exp(-r * r * 5.0) * 0.18;
          shape = clamp(max(arm, max(barb1, barb2)) * 0.92 + core + mist, 0.0, 1.0) * radialFade;
        } else {
          // Tier 2: Crisp twinkling winter snow specks
          float core = exp(-r * r * 12.0);
          float halo = exp(-r * r * 4.5) * 0.22;
          shape = (core + halo) * radialFade;
        }

        float energy = shape * vAlpha;
        if (energy < 0.003) discard;
        gl_FragColor = vec4(snowLinear * energy, 1.0);
      }
    `,
  });

  const snowPoints = new THREE.Points(geo, mat);
  snowPoints.frustumCulled = false;
  snowPoints.renderOrder = 15;
  group.add(snowPoints);

  return { group, uniforms };
}

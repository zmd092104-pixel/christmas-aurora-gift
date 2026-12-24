import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { createHeroParticles, createGoldenSpiralRibbon, createApexStar } from './particles.js';
import { createSnowflakeSystem } from './snow.js';

const CYCLE_DURATION = 24.5;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createAuroraSky() {
  const geo = new THREE.SphereGeometry(68, 48, 32);
  const uniforms = {
    uTime: { value: 0 },
    uHeartMood: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHeartMood;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = d.y;
        float azim = atan(d.z, d.x);

        // Author palette in sRGB matching Video 1's deep arctic midnight & seamless misty horizon!
        vec3 zenithSrgb = vec3(0.012, 0.026, 0.072);
        vec3 midSkySrgb = vec3(0.032, 0.072, 0.175);
        vec3 horizonSrgb = vec3(0.056, 0.118, 0.238);
        vec3 floorSrgb = vec3(0.016, 0.040, 0.095);

        vec3 colSrgb = mix(horizonSrgb, midSkySrgb, smoothstep(0.0, 0.26, max(elev, 0.0)));
        colSrgb = mix(colSrgb, zenithSrgb, smoothstep(0.18, 0.65, max(elev, 0.0)));

        // Flowing Aurora Borealis curtains (vivid amethyst violet & glacial teal matching Video 1)
        if (elev > 0.005) {
          float wave1 = sin(azim * 3.0 + fbm(vec2(azim * 1.6, uTime * 0.06)) * 4.5 + uTime * 0.14);
          float band1 = exp(-pow((elev - (0.18 + 0.055 * wave1)) / 0.095, 2.0));
          float curtains1 = 0.50 + 0.50 * fbm(vec2(azim * 11.0 + uTime * 0.08, elev * 2.2));

          float wave2 = cos(azim * 2.2 - fbm(vec2(azim * 1.3 + 4.0, uTime * 0.05)) * 3.8 - uTime * 0.11);
          float band2 = exp(-pow((elev - (0.28 + 0.065 * wave2)) / 0.11, 2.0));
          float curtains2 = 0.48 + 0.52 * fbm(vec2(azim * 9.0 - uTime * 0.06, elev * 1.8));

          vec3 auroraViolet = mix(vec3(0.42, 0.18, 0.62), vec3(0.56, 0.22, 0.54), uHeartMood);
          vec3 auroraCyan = vec3(0.10, 0.44, 0.64);
          vec3 auroraBlue = vec3(0.15, 0.28, 0.66);

          float a1 = band1 * curtains1 * smoothstep(0.02, 0.12, elev);
          float a2 = band2 * curtains2 * smoothstep(0.05, 0.16, elev);

          colSrgb += auroraCyan * a1 * 0.30;
          colSrgb += auroraViolet * a2 * 0.32;
          colSrgb += auroraBlue * (a1 + a2) * 0.12;
        }

        // Soft glowing mist hugging the horizon
        float mist = exp(-pow((elev - 0.015) / 0.048, 2.0));
        colSrgb += vec3(0.055, 0.125, 0.235) * mist * 0.48;

        // Subtle misty distant mountain silhouette along horizon
        float ridge = 0.016
          + 0.016 * fbm(vec2(azim * 4.2 + 1.5, 0.5))
          + 0.007 * sin(azim * 9.0 + 1.2);
        float mtnMask = smoothstep(ridge + 0.010, ridge - 0.006, elev) * smoothstep(-0.045, 0.004, elev);
        vec3 mtnCol = vec3(0.028, 0.062, 0.135);
        colSrgb = mix(colSrgb, mtnCol, mtnMask * 0.72);

        // Velvety seamless transition below horizon into arctic midnight reflective ice (ZERO hard black band!)
        colSrgb = mix(colSrgb, floorSrgb, smoothstep(0.020, -0.14, elev));

        // Convert sRGB -> Linear HDR space so OutputPass decodes exact rich deep arctic navy!
        vec3 colLinear = pow(max(colSrgb, vec3(0.0)), vec3(2.2));
        gl_FragColor = vec4(colLinear, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

function createSkyStars() {
  const count = 1400;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);

  let s = 445566;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(0.08 + rand() * 0.92);
    const r = 56 + rand() * 6;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi);
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    seed[i * 2] = 0.65 + rand() * 1.35;
    seed[i * 2 + 1] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute vec2 aSeed;
      varying float vAlpha;

      void main() {
        vAlpha = 0.16 + 0.42 * pow(0.5 + 0.5 * sin(uTime * (1.2 + aSeed.x) + aSeed.y), 2.5);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSeed.x * 1.5 * uPixelRatio, 1.0, 3.8);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        float edge = smoothstep(0.25, 0.08, d2);
        float g = exp(-d2 * 30.0) * edge;
        gl_FragColor = vec4(vec3(0.65, 0.80, 1.0) * g * vAlpha, 1.0);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  return { points, uniforms };
}

function createStarryGround() {
  const group = new THREE.Group();

  // 1. Seamless dark reflective ice plane with central glowing sapphire pool & subtle gold tree reflection
  const planeGeo = new THREE.CircleGeometry(66, 72);
  planeGeo.rotateX(-Math.PI / 2);

  const floorUniforms = {
    uTime: { value: 0 },
    uPoolStrength: { value: 0.35 },
    uPoolColor: { value: new THREE.Color(0.05, 0.28, 0.72) },
    uGoldReflect: { value: 0.0 },
  };

  const floorMat = new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPoolStrength;
      uniform vec3 uPoolColor;
      uniform float uGoldReflect;
      varying vec3 vWorld;

      void main() {
        float r = length(vWorld.xz);
        float outerFade = smoothstep(32.0, 6.0, r);

        // Purely additive luminous sapphire pool & ripples (zero black horizon seam!)
        float poolCore = exp(-r * r * 0.14) * uPoolStrength;
        float poolWide = exp(-r * r * 0.028) * uPoolStrength * 0.40;
        float ripples = (0.5 + 0.5 * sin(r * 2.6 - uTime * 0.65)) * exp(-r * 0.18) * 0.14 * uPoolStrength;

        // Subtle golden circular floor reflection beneath the Christmas tree ribbon (matching v1_tree.png!)
        float goldRing = exp(-pow((r - 2.45) / 0.48, 2.0)) * uGoldReflect * (0.65 + 0.35 * sin(atan(vWorld.z, vWorld.x) * 2.0 + uTime));

        vec3 col = (uPoolColor * (poolCore + poolWide + ripples) * 0.38
          + vec3(0.95, 0.48, 0.08) * goldRing * 0.28) * outerFade;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const floorMesh = new THREE.Mesh(planeGeo, floorMat);
  floorMesh.position.y = 0.0;
  floorMesh.renderOrder = -2;
  group.add(floorMesh);

  // 2. 7,500 sparkling starry floor & luminous sapphire pool stardust particles
  const count = 7500;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);

  let s = 889911;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const isPool = i < 2200;
    const isRippleRing = i >= 2200 && i < 4500;
    let r, a;
    if (isPool) {
      r = Math.pow(rand(), 0.72) * 5.0;
      a = rand() * Math.PI * 2;
    } else if (isRippleRing) {
      const ringIdx = 1 + Math.floor(rand() * 7);
      r = ringIdx * 1.48 + (rand() - 0.5) * 0.42;
      a = rand() * Math.PI * 2;
    } else {
      r = 1.6 + Math.pow(rand(), 0.65) * 28.0;
      a = rand() * Math.PI * 2;
    }

    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.03 + rand() * (isPool ? 0.16 : 0.07);
    pos[i * 3 + 2] = Math.sin(a) * r;

    const cPick = rand();
    // Linear RGB for deep icy sapphire & delicate gold specks
    if (isPool) {
      col[i * 3] = Math.pow(0.32 + 0.55 * cPick, 2.2);
      col[i * 3 + 1] = Math.pow(0.72 + 0.25 * cPick, 2.2);
      col[i * 3 + 2] = 1.0;
    } else if (cPick > 0.88) {
      col[i * 3] = 1.0;
      col[i * 3 + 1] = Math.pow(0.84, 2.2);
      col[i * 3 + 2] = Math.pow(0.52, 2.2);
    } else {
      col[i * 3] = Math.pow(0.45 + 0.45 * cPick, 2.2);
      col[i * 3 + 1] = Math.pow(0.72 + 0.24 * cPick, 2.2);
      col[i * 3 + 2] = 1.0;
    }

    seed[i * 3] = (isPool ? 0.80 : 0.55) + rand() * 0.90;
    seed[i * 3 + 1] = rand() * Math.PI * 2;
    seed[i * 3 + 2] = isPool ? 0.36 : (isRippleRing ? 0.26 : 0.20);
  }

  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ptGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  ptGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

  const ptUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uPoolBoost: { value: 0.4 },
  };

  const ptMat = new THREE.ShaderMaterial({
    uniforms: ptUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uPoolBoost;
      attribute vec3 aColor;
      attribute vec3 aSeed;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float ang = uTime * 0.032 * (aSeed.z > 0.30 ? 1.5 : 0.7);
        float c = cos(ang);
        float s = sin(ang);
        p.xz = mat2(c, -s, s, c) * p.xz;

        float twinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.8 + aSeed.x * 1.6) + aSeed.y), 2.4);
        vColor = aColor;
        float poolMul = aSeed.z > 0.30 ? (0.45 + 0.85 * uPoolBoost) : (0.55 + 0.30 * uPoolBoost);
        vAlpha = twinkle * aSeed.z * poolMul;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aSeed.x * (22.0 / max(2.0, -mv.z)) * uPixelRatio, 1.0, 6.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        float edge = smoothstep(0.25, 0.10, d2);
        float g = (exp(-d2 * 34.0) + exp(-d2 * 12.0) * 0.24) * edge;
        gl_FragColor = vec4(vColor * g * vAlpha, 1.0);
      }
    `,
  });

  const ptMesh = new THREE.Points(ptGeo, ptMat);
  ptMesh.renderOrder = -1;
  group.add(ptMesh);

  return { group, floorUniforms, ptUniforms };
}

/**
 * Diagonal icy-white shooting star streaking across the aurora sky (Video 1 at ~00:09)
 */
function createShootingStar() {
  const segCount = 44;
  const positions = new Float32Array(segCount * 3);
  const progress = new Float32Array(segCount);
  for (let i = 0; i < segCount; i++) {
    progress[i] = i / (segCount - 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aProg', new THREE.BufferAttribute(progress, 1));

  const uniforms = {
    uOpacity: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uPixelRatio;
      attribute float aProg;
      varying float vProg;
      varying float vOpacity;

      void main() {
        vProg = aProg;
        vOpacity = uOpacity;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float headBoost = smoothstep(0.88, 1.0, aProg) * 4.0;
        gl_PointSize = clamp((1.5 + 3.6 * aProg + headBoost) * uPixelRatio, 1.1, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vProg;
      varying float vOpacity;
      void main() {
        if (vOpacity <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        float edge = smoothstep(0.25, 0.09, d2);
        float core = exp(-d2 * 30.0) * edge;
        vec3 col = mix(vec3(0.22, 0.58, 1.0), vec3(1.1, 1.08, 1.15), pow(vProg, 2.0));
        float energy = core * pow(vProg, 1.8) * vOpacity;
        gl_FragColor = vec4(col * energy, 1.0);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const state = {
    active: false,
    t: 0,
    duration: 1.45,
    start: new THREE.Vector3(-18, 13.5, -18),
    end: new THREE.Vector3(-6.2, 7.6, -15),
  };

  function trigger(variant = 0) {
    state.active = true;
    state.t = 0;
    if (variant % 2 === 0) {
      state.start.set(-16.0, 11.8, -16);
      state.end.set(-5.8, 6.8, -14);
      state.duration = 1.45;
    } else {
      state.start.set(15.5, 12.6, -18);
      state.end.set(5.5, 7.6, -15);
      state.duration = 1.55;
    }
  }

  function update(dt) {
    if (!state.active) {
      uniforms.uOpacity.value = 0;
      return;
    }
    state.t += dt;
    const p = state.t / state.duration;
    if (p >= 1.0) {
      state.active = false;
      uniforms.uOpacity.value = 0;
      return;
    }
    const posArr = geo.attributes.position.array;
    const tailLen = 0.28;
    for (let i = 0; i < segCount; i++) {
      const f = i / (segCount - 1);
      const u = Math.max(0, p - (1.0 - f) * tailLen);
      posArr[i * 3] = THREE.MathUtils.lerp(state.start.x, state.end.x, u);
      posArr[i * 3 + 1] = THREE.MathUtils.lerp(state.start.y, state.end.y, u);
      posArr[i * 3 + 2] = THREE.MathUtils.lerp(state.start.z, state.end.z, u);
    }
    geo.attributes.position.needsUpdate = true;
    uniforms.uOpacity.value = Math.sin(p * Math.PI);
  }

  return { points, trigger, update };
}

export class ChristmasAuroraScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.locked = true;
    this.paused = false;
    this.clockTime = 0;
    this.storyTime = 0;
    this.revealProgress = 0;
    this.snowLevel = 2;
    this.userInteracting = false;
    this.lastInteractTime = -100;
    this.lastAct = 'locked';
    this.triggeredBurstCue = false;
    this.triggeredStarCue = false;
    this.triggeredHeartCue = false;
    this.triggeredMeteor = false;
    this.ambientMeteorTimer = 6.0;

    this.initRenderer();
    this.initWorld();
    this.initEvents();

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.animate);
  }

  initRenderer() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020612);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 160);
    this.camera.position.set(0, 4.2, this.computeResponsiveDist(11.0));

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.container.appendChild(this.renderer.domElement);

    // Selective HDR Bloom: ONLY high-energy gold ribbons, star flares, and diamond sparkles bloom!
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.42, // refined cinema glow without ever washing out colors
      0.48, // silky bloom radius
      0.72  // high threshold so only luminous highlights bloom
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 24.0;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.set(0, 3.1, 0);
    this.controls.enabled = false;
  }

  computeResponsiveDist(baseDist) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    if (aspect < 0.95) {
      return baseDist * Math.min(1.68, 1.05 / Math.max(0.52, aspect));
    }
    return baseDist;
  }

  initWorld() {
    this.auroraSky = createAuroraSky();
    this.scene.add(this.auroraSky.mesh);

    this.skyStars = createSkyStars();
    this.scene.add(this.skyStars.points);

    this.ground = createStarryGround();
    this.scene.add(this.ground.group);

    this.hero = createHeroParticles();
    this.scene.add(this.hero.points);

    this.ribbon = createGoldenSpiralRibbon();
    this.scene.add(this.ribbon.group);

    this.apexStar = createApexStar();
    this.scene.add(this.apexStar.mesh);

    this.shootingStar = createShootingStar();
    this.scene.add(this.shootingStar.points);

    this.snow = createSnowflakeSystem();
    this.scene.add(this.snow.group);
  }

  initEvents() {
    this.onResize = () => {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      const pr = Math.min(window.devicePixelRatio || 1, 2);

      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();

      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(width, height);
      this.composer.setSize(width, height);
      this.bloomPass.setSize(width, height);

      this.hero.uniforms.uPixelRatio.value = pr;
      this.ribbon.sparkUniforms.uPixelRatio.value = pr;
      this.snow.uniforms.uPixelRatio.value = pr;
      this.skyStars.uniforms.uPixelRatio.value = pr;
      this.ground.ptUniforms.uPixelRatio.value = pr;
      this.shootingStar.points.material.uniforms.uPixelRatio.value = pr;
    };
    window.addEventListener('resize', this.onResize);

    this.controls.addEventListener('start', () => {
      this.userInteracting = true;
      this.lastInteractTime = this.clockTime;
    });
    this.controls.addEventListener('end', () => {
      this.userInteracting = false;
      this.lastInteractTime = this.clockTime;
    });

    let downX = 0;
    let downY = 0;
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (this.locked) return;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved < 8 && this.storyTime > 0.8 && this.storyTime < 3.9) {
        this.storyTime = 4.0;
      }
    });
  }

  unlock() {
    this.locked = false;
    this.paused = false;
    this.storyTime = 0;
    this.revealProgress = 0;
    this.resetCycleFlags();
    this.controls.enabled = true;
    this.lastInteractTime = -100;
  }

  lock() {
    this.locked = true;
    this.controls.enabled = false;
    this.revealProgress = 0;
    this.storyTime = 0;
    this.resetCycleFlags();
    this.lastAct = 'locked';
    if (this.callbacks.onActChange) this.callbacks.onActChange('locked', 'none');
  }

  resetCycleFlags() {
    this.triggeredBurstCue = false;
    this.triggeredStarCue = false;
    this.triggeredHeartCue = false;
    this.triggeredMeteor = false;
  }

  replay() {
    if (this.locked) return;
    this.storyTime = 0;
    this.paused = false;
    this.resetCycleFlags();
    this.lastInteractTime = -100;
  }

  jumpToAct(act) {
    if (this.locked) return;
    this.resetCycleFlags();
    this.lastInteractTime = -100;
    if (act === 'gift') {
      this.storyTime = 1.0;
    } else if (act === 'tree') {
      this.storyTime = 10.6;
      this.triggeredBurstCue = true;
      this.triggeredStarCue = true;
      this.shootingStar.trigger(0);
      this.triggeredMeteor = true;
    } else if (act === 'heart') {
      this.storyTime = 18.2;
      this.triggeredBurstCue = true;
      this.triggeredStarCue = true;
      this.triggeredMeteor = true;
    }
    this.paused = false;
  }

  togglePause() {
    if (this.locked) return false;
    this.paused = !this.paused;
    return this.paused;
  }

  cycleSnow() {
    this.snowLevel = this.snowLevel === 2 ? 1 : this.snowLevel === 1 ? 0 : 2;
    return this.snowLevel;
  }

  evaluateChoreography(t, dt) {
    const u = this.hero.uniforms;

    if (this.locked) {
      u.uReveal.value = 0.0;
      u.uWeights.value.set(1, 0, 0);
      u.uLidBurst.value = 0;
      u.uScatter.value = 0;
      u.uWarmFlash.value = 0;
      this.ribbon.ribbonUniforms.uOpacity.value = 0;
      this.apexStar.uniforms.uIntensity.value = 0;
      this.ground.floorUniforms.uPoolStrength.value = 0.35;
      this.ground.floorUniforms.uGoldReflect.value = 0;
      this.ground.ptUniforms.uPoolBoost.value = 0.35;
      this.auroraSky.uniforms.uHeartMood.value = 0;

      const targetSnow = this.snowLevel === 0 ? 0 : 0.95;
      this.snow.uniforms.uIntensity.value += (targetSnow - this.snow.uniforms.uIntensity.value) * Math.min(1, dt * 4);

      const dist = this.computeResponsiveDist(12.2);
      this.camera.position.set(Math.sin(this.clockTime * 0.09) * 1.4, 4.4, dist);
      this.camera.lookAt(0, 3.4, 0);
      return;
    }

    this.revealProgress = Math.min(1.0, this.revealProgress + dt * 1.25);
    u.uReveal.value = smoothstep(0, 1, this.revealProgress);

    const targetSnow = this.snowLevel === 2 ? 1.15 : this.snowLevel === 1 ? 0.55 : 0.0;
    this.snow.uniforms.uIntensity.value += (targetSnow - this.snow.uniforms.uIntensity.value) * Math.min(1, dt * 4);

    const toTree = smoothstep(5.4, 6.7, t);
    const toHeart = smoothstep(15.7, 17.1, t);
    const backToGift = smoothstep(23.2, 24.5, t);

    let wGift = (1.0 - toTree) + backToGift;
    let wTree = toTree * (1.0 - toHeart);
    let wHeart = toHeart * (1.0 - backToGift);
    const wSum = Math.max(0.0001, wGift + wTree + wHeart);
    wGift /= wSum;
    wTree /= wSum;
    wHeart /= wSum;

    u.uWeights.value.set(wGift, wTree, wHeart);

    const lidBurst = smoothstep(4.0, 5.15, t) * (1.0 - smoothstep(5.6, 6.6, t));
    u.uLidBurst.value = lidBurst;

    const warmFlash = Math.sin(smoothstep(4.0, 5.3, t) * Math.PI) * (t < 5.5 ? 1.0 : 0.0);
    u.uWarmFlash.value = warmFlash;

    const scatter1 = Math.sin(smoothstep(4.65, 7.45, t) * Math.PI);
    const scatter2 = Math.sin(smoothstep(15.0, 17.85, t) * Math.PI);
    const scatter3 = Math.sin(smoothstep(22.9, 24.5, t) * Math.PI);
    const scatter = Math.max(scatter1, Math.max(scatter2, scatter3));
    u.uScatter.value = scatter;

    u.uSwirl.value =
      smoothstep(4.65, 7.45, t) * 4.4 +
      smoothstep(15.0, 17.85, t) * 4.2 +
      smoothstep(22.9, 24.5, t) * 3.8;

    u.uGiftRot.value = 0.52 + Math.sin(t * 0.55) * 0.24 + t * 0.12;
    u.uTreeRot.value = (t - 7.0) * 0.22;
    u.uHeartRot.value = Math.sin((t - 17.5) * 0.55) * 0.30;

    const beatCycle = ((t * 1.15) % 1.0);
    const beat = Math.exp(-Math.pow((beatCycle - 0.15) * 14.0, 2)) + 0.65 * Math.exp(-Math.pow((beatCycle - 0.32) * 16.0, 2));
    u.uHeartBeat.value = beat * wHeart;

    // Golden Spiral Ribbon wrapping the Christmas Tree
    const ribbonProg = smoothstep(7.05, 9.65, t);
    const ribbonFadeIn = smoothstep(6.95, 7.45, t);
    const ribbonFadeOut = 1.0 - smoothstep(14.85, 15.65, t);
    const ribbonOp = ribbonFadeIn * ribbonFadeOut;
    this.ribbon.ribbonUniforms.uTime.value = this.clockTime;
    this.ribbon.ribbonUniforms.uProgress.value = ribbonProg;
    this.ribbon.ribbonUniforms.uOpacity.value = ribbonOp;
    this.ribbon.group.rotation.y = u.uTreeRot.value;

    // 5-Pointed Apex Star igniting as ribbon hits the tip
    const starIn = smoothstep(9.40, 10.05, t);
    const starOut = 1.0 - smoothstep(14.85, 15.55, t);
    const starFlash = Math.exp(-Math.pow((t - 9.85) * 3.6, 2)) * 0.42;
    this.apexStar.uniforms.uTime.value = this.clockTime;
    this.apexStar.uniforms.uIntensity.value = (starIn * starOut) * (1.0 + starFlash);

    // Subtle cinema bloom modulation
    this.bloomPass.strength = 0.42 + warmFlash * 0.26 + starFlash * 0.24 + wTree * 0.08;

    // Vivid sapphire-cyan floor pool under Heart & Burst, warm gold ring reflection under Tree
    this.auroraSky.uniforms.uHeartMood.value = wHeart;
    const poolStr = 0.45 + scatter * 0.42 + wHeart * 0.68 + warmFlash * 0.28;
    this.ground.floorUniforms.uPoolStrength.value = poolStr;
    this.ground.floorUniforms.uGoldReflect.value = ribbonOp * smoothstep(7.4, 8.2, t);
    this.ground.ptUniforms.uPoolBoost.value = 0.45 + scatter * 0.45 + wHeart * 0.65;
    this.ground.floorUniforms.uPoolColor.value.setRGB(
      0.04 + 0.02 * wHeart + 0.16 * warmFlash,
      0.24 + 0.18 * wHeart + 0.08 * warmFlash,
      0.72 + 0.26 * wHeart
    );

    if (t >= 4.05 && !this.triggeredBurstCue) {
      this.triggeredBurstCue = true;
      if (this.callbacks.onCue) this.callbacks.onCue('burst');
    }
    if (t >= 9.48 && !this.triggeredStarCue) {
      this.triggeredStarCue = true;
      if (this.callbacks.onCue) this.callbacks.onCue('star');
    }
    if (t >= 9.95 && !this.triggeredMeteor) {
      this.triggeredMeteor = true;
      this.shootingStar.trigger(0);
    }
    if (t >= 17.55 && !this.triggeredHeartCue) {
      this.triggeredHeartCue = true;
      if (this.callbacks.onCue) this.callbacks.onCue('heart');
    }

    this.ambientMeteorTimer -= dt;
    if (this.ambientMeteorTimer <= 0) {
      this.ambientMeteorTimer = 9.5 + Math.random() * 6.0;
      if (t > 12.0 && t < 22.5) this.shootingStar.trigger(1);
    }

    // Heroic camera framing per act (star & vertical ray stay comfortably inside frame!)
    if (!this.userInteracting && (this.clockTime - this.lastInteractTime) > 4.5) {
      const targetDist = this.computeResponsiveDist(
        9.8 * wGift + 13.6 * wTree + 11.2 * wHeart + scatter * 1.4
      );
      const targetCamY = 4.25 * wGift + 4.30 * wTree + 4.05 * wHeart + scatter * 0.50;
      const targetLookY = 2.60 * wGift + 3.65 * wTree + 3.45 * wHeart;
      const swayX = Math.sin(this.clockTime * 0.22) * (0.60 + 0.30 * wTree);

      const desiredPos = new THREE.Vector3(swayX, targetCamY, targetDist);
      const desiredLook = new THREE.Vector3(0, targetLookY, 0);
      const lerpAlpha = Math.min(1, dt * 2.1);
      this.camera.position.lerp(desiredPos, lerpAlpha);
      this.controls.target.lerp(desiredLook, lerpAlpha);
    }

    let act = 'gift';
    let captionState = 'none';
    if (t >= 4.0 && t < 7.0) {
      act = 'burst';
    } else if (t >= 7.0 && t < 15.4) {
      act = 'tree';
      if (t >= 9.5 && t <= 14.7) captionState = 'tree';
    } else if (t >= 15.4 && t < 17.4) {
      act = 'morph-heart';
    } else if (t >= 17.4) {
      act = 'heart';
      if (t >= 17.9 && t <= 23.0) captionState = 'heart';
    }

    if (act !== this.lastAct || captionState !== this.lastCaptionState) {
      this.lastAct = act;
      this.lastCaptionState = captionState;
      if (this.callbacks.onActChange) {
        this.callbacks.onActChange(act, captionState);
      }
    }
  }

  animate = (now) => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this.clockTime += dt;
    if (!this.locked && !this.paused) {
      this.storyTime += dt;
      if (this.storyTime >= CYCLE_DURATION) {
        this.storyTime -= CYCLE_DURATION;
        this.resetCycleFlags();
      }
    }

    this.auroraSky.uniforms.uTime.value = this.clockTime;
    this.skyStars.uniforms.uTime.value = this.clockTime;
    this.ground.floorUniforms.uTime.value = this.clockTime;
    this.ground.ptUniforms.uTime.value = this.clockTime;
    this.hero.uniforms.uTime.value = this.clockTime;
    this.snow.uniforms.uTime.value = this.clockTime;

    this.evaluateChoreography(this.storyTime, dt);
    this.shootingStar.update(dt);

    if (!this.locked) {
      this.controls.update();
    }

    this.composer.render();
  };

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.renderer.dispose();
  }
}

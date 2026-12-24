import * as THREE from 'three';

const PARTICLE_COUNT = 56000;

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

function shuffledIndices(count, rand) {
  const idx = new Uint32Array(count);
  for (let i = 0; i < count; i++) idx[i] = i;
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }
  return idx;
}

// Convert intuitive sRGB (0..1) into true Linear HDR RGB scaled by artistic energy weight
function setLinearRGB(arr, i3, r, g, b, energy = 1.0) {
  arr[i3] = Math.pow(Math.max(0, r), 2.2) * energy;
  arr[i3 + 1] = Math.pow(Math.max(0, g), 2.2) * energy;
  arr[i3 + 2] = Math.pow(Math.max(0, b), 2.2) * energy;
}

function setVec3(arr, i3, x, y, z) {
  arr[i3] = x;
  arr[i3 + 1] = y;
  arr[i3 + 2] = z;
}

function generateGiftBox(count, rand) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const role = new Float32Array(count);

  const halfW = 1.62;
  const halfD = 1.62;
  const bodyBottom = 0.65;
  const bodyTop = 3.25;
  const bodyH = bodyTop - bodyBottom;
  const lidHalfW = 1.76;
  const lidHalfD = 1.76;
  const lidBottom = 3.20;
  const lidTop = 3.74;
  const lidH = lidTop - lidBottom;
  const ribbonHalf = 0.25;

  let cursor = 0;

  const push = (x, y, z, r, g, b, energy, s, rl) => {
    if (cursor >= count) return;
    const i3 = cursor * 3;
    setVec3(pos, i3, x, y, z);
    setLinearRGB(col, i3, r, g, b, energy);
    size[cursor] = s;
    role[cursor] = rl;
    cursor++;
  };

  // Helper: crisp glowing wireframe box edges
  const addBoxEdges = (hx, hz, y0, y1, nPts, rl, energy) => {
    const corners = [
      [-hx, y0, -hz], [hx, y0, -hz], [hx, y0, hz], [-hx, y0, hz],
      [-hx, y1, -hz], [hx, y1, -hz], [hx, y1, hz], [-hx, y1, hz],
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    for (let i = 0; i < nPts; i++) {
      const e = edges[Math.floor(rand() * edges.length)];
      const a = corners[e[0]];
      const b = corners[e[1]];
      const t = rand();
      const j = 0.032;
      const x = a[0] + (b[0] - a[0]) * t + (rand() - 0.5) * j;
      const y = a[1] + (b[1] - a[1]) * t + (rand() - 0.5) * j;
      const z = a[2] + (b[2] - a[2]) * t + (rand() - 0.5) * j;
      const tint = rand();
      push(
        x, y, z,
        0.82 + 0.18 * tint,
        0.93 + 0.07 * tint,
        1.0,
        energy * (0.75 + 0.5 * rand()),
        0.95 + rand() * 0.75,
        rl
      );
    }
  };

  // 1. Crisp glowing wireframe edges (body + lid): 6,600 particles
  addBoxEdges(halfW, halfD, bodyBottom, bodyTop, 3900, 0.25, 0.52);
  addBoxEdges(lidHalfW, lidHalfD, lidBottom, lidTop, 2700, 0.85, 0.55);

  // 2. 8 iconic 6-pointed snowflakes on the 4 side faces (2 flanking the gold ribbon per face): 6,800 particles
  const addSnowflakeOnFace = (faceIdx, uCenter, vCenter, radius, nPts) => {
    for (let i = 0; i < nPts; i++) {
      const branch = Math.floor(rand() * 6);
      const baseAngle = (branch * Math.PI) / 3 + Math.PI / 6;
      const pick = rand();
      let lx = 0;
      let ly = 0;
      if (pick < 0.46) {
        const d = Math.pow(rand(), 0.85) * radius;
        lx = Math.cos(baseAngle) * d;
        ly = Math.sin(baseAngle) * d;
      } else if (pick < 0.76) {
        const origin = 0.62 * radius;
        const side = rand() < 0.5 ? 1 : -1;
        const barbAngle = baseAngle + side * 0.78;
        const d = rand() * 0.28 * radius;
        lx = Math.cos(baseAngle) * origin + Math.cos(barbAngle) * d;
        ly = Math.sin(baseAngle) * origin + Math.sin(barbAngle) * d;
      } else if (pick < 0.93) {
        const origin = 0.34 * radius;
        const side = rand() < 0.5 ? 1 : -1;
        const barbAngle = baseAngle + side * 0.78;
        const d = rand() * 0.20 * radius;
        lx = Math.cos(baseAngle) * origin + Math.cos(barbAngle) * d;
        ly = Math.sin(baseAngle) * origin + Math.sin(barbAngle) * d;
      } else {
        const a = rand() * Math.PI * 2;
        const d = rand() * 0.13 * radius;
        lx = Math.cos(a) * d;
        ly = Math.sin(a) * d;
      }
      lx += (rand() - 0.5) * 0.018;
      ly += (rand() - 0.5) * 0.018;
      const u = uCenter + lx;
      const v = vCenter + ly;
      const out = 0.036 + (rand() - 0.5) * 0.014;

      let x = 0, y = v, z = 0;
      if (faceIdx === 0) { x = u; z = halfD + out; }
      else if (faceIdx === 1) { x = -u; z = -halfD - out; }
      else if (faceIdx === 2) { x = halfW + out; z = -u; }
      else { x = -halfW - out; z = u; }

      push(
        x, y, z,
        0.92, 0.97, 1.0,
        0.58 + 0.32 * rand(),
        0.95 + rand() * 0.65,
        0.18
      );
    }
  };

  const snowY = bodyBottom + bodyH * 0.49;
  for (let f = 0; f < 4; f++) {
    addSnowflakeOnFace(f, -0.92, snowY, 0.45, 850);
    addSnowflakeOnFace(f, 0.92, snowY, 0.45, 850);
  }

  // 3. Vertical & crossed golden ribbon bands: 8,600 particles
  const pushGold = (x, y, z, rl, energy = 0.32) => {
    const t = rand();
    let r = 1.0, g = 0.76, b = 0.24;
    if (t < 0.38) { r = 0.98; g = 0.58; b = 0.10; }
    else if (t > 0.82) { r = 1.0; g = 0.92; b = 0.60; }
    push(x, y, z, r, g, b, energy * (0.7 + 0.65 * rand()), 0.85 + rand() * 0.85, rl);
  };

  for (let i = 0; i < 5400; i++) {
    const f = Math.floor(rand() * 4);
    let u = (rand() - 0.5) * 2 * ribbonHalf;
    const isEdge = rand() < 0.24;
    if (isEdge) u = (rand() < 0.5 ? -1 : 1) * (ribbonHalf - rand() * 0.025);
    const y = bodyBottom + rand() * bodyH;
    const out = 0.028 + (rand() - 0.5) * 0.024;
    const e = isEdge ? 0.52 : 0.30;
    if (f === 0) pushGold(u, y, halfD + out, 0.2, e);
    else if (f === 1) pushGold(u, y, -halfD - out, 0.2, e);
    else if (f === 2) pushGold(halfW + out, y, u, 0.2, e);
    else pushGold(-halfW - out, y, u, 0.2, e);
  }
  // Lid ribbon sides + top cross
  for (let i = 0; i < 3200; i++) {
    if (rand() < 0.42) {
      const f = Math.floor(rand() * 4);
      const u = (rand() - 0.5) * 2 * ribbonHalf;
      const y = lidBottom + rand() * lidH;
      const out = 0.028 + (rand() - 0.5) * 0.02;
      if (f === 0) pushGold(u, y, lidHalfD + out, 0.88, 0.36);
      else if (f === 1) pushGold(u, y, -lidHalfD - out, 0.88, 0.36);
      else if (f === 2) pushGold(lidHalfW + out, y, u, 0.88, 0.36);
      else pushGold(-lidHalfW - out, y, u, 0.88, 0.36);
    } else {
      const alongX = rand() < 0.5;
      const u = (rand() - 0.5) * 2 * ribbonHalf;
      const v = (rand() - 0.5) * 2 * lidHalfW;
      const y = lidTop + 0.022 + (rand() - 0.5) * 0.02;
      if (alongX) pushGold(v, y, u, 0.9, 0.34);
      else pushGold(u, y, v, 0.9, 0.34);
    }
  }

  // 4. Sculpted 3D Golden Bow on top of lid (matching v1_gift.png): 9,400 particles
  const bowBaseY = lidTop + 0.05;
  for (let i = 0; i < 7900; i++) {
    const isSecondary = rand() < 0.22;
    const side = rand() < 0.5 ? -1 : 1;
    const t = rand(); // 0..1 around the teardrop ribbon loop
    const theta = t * Math.PI * 2;
    // Concentrate extra sparkles along the ribbon edges so the golden bow outlines gleam like Video 1!
    let wFrac = (rand() - 0.5) * 2;
    const isRim = rand() < 0.42;
    if (isRim) wFrac = (rand() < 0.5 ? -1 : 1) * (0.85 + rand() * 0.15);

    const scale = isSecondary ? 0.66 : 1.0;
    const loopLen = 1.50 * scale;
    const loopHeight = 1.15 * scale;
    const ribbonW = (0.30 + 0.16 * Math.sin(t * Math.PI)) * scale;

    // Clean open figure-8 / teardrop bow loop: x arches out to ±loopLen, y opens into a graceful hollow loop
    const sinHalf = Math.sin(t * Math.PI);
    const loopX = side * loopLen * Math.pow(sinHalf, 0.78);
    const archY = bowBaseY + 0.06 + loopHeight * (0.5 - 0.5 * Math.cos(theta)) * (0.62 + 0.38 * sinHalf);
    const archZ = 0.24 * scale * Math.sin(theta) + wFrac * ribbonW;

    const px = loopX + (rand() - 0.5) * 0.035;
    const py = archY + (rand() - 0.5) * 0.035;
    const pz = archZ + (rand() - 0.5) * 0.035;

    const yaw = isSecondary ? side * 0.72 : side * 0.18;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rx = px * cosY - pz * sinY;
    const rz = px * sinY + pz * cosY;

    pushGold(rx, py, rz, 1.0, isRim ? 0.62 : 0.26);
  }
  // Central golden knot
  for (let i = 0; i < 1500; i++) {
    const a = rand() * Math.PI * 2;
    const u = rand() * 2 - 1;
    const rad = Math.cbrt(rand()) * 0.30;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    pushGold(
      Math.cos(a) * s * rad * 1.15,
      bowBaseY + 0.18 + u * rad * 0.72,
      Math.sin(a) * s * rad * 1.15,
      1.0,
      0.42
    );
  }

  // 5. Frosted Ice-Blue & Sapphire Box & Lid Panels: ~21,600 particles
  // Keep panel energy disciplined (~0.13-0.22) so snowflakes & golden ribbons POP crisply!
  const remainingForFaces = count - cursor - 3000;
  for (let i = 0; i < remainingForFaces; i++) {
    const pick = rand();
    let x = 0, y = 0, z = 0, rl = 0.0;
    if (pick < 0.72) {
      const f = Math.floor(rand() * 4);
      const u = (rand() - 0.5) * 2 * halfW;
      const v = bodyBottom + rand() * bodyH;
      const thickness = (rand() - 0.5) * 0.08;
      if (f === 0) { x = u; y = v; z = halfD + thickness; }
      else if (f === 1) { x = u; y = v; z = -halfD + thickness; }
      else if (f === 2) { x = halfW + thickness; y = v; z = u; }
      else { x = -halfW + thickness; y = v; z = u; }
      rl = 0.0;
    } else if (pick < 0.87) {
      const f = Math.floor(rand() * 4);
      const u = (rand() - 0.5) * 2 * lidHalfW;
      const v = lidBottom + rand() * lidH;
      const thickness = (rand() - 0.5) * 0.05;
      if (f === 0) { x = u; y = v; z = lidHalfD + thickness; }
      else if (f === 1) { x = u; y = v; z = -lidHalfD + thickness; }
      else if (f === 2) { x = lidHalfW + thickness; y = v; z = u; }
      else { x = -lidHalfW + thickness; y = v; z = u; }
      rl = 0.84;
    } else {
      x = (rand() - 0.5) * 2 * lidHalfW;
      z = (rand() - 0.5) * 2 * lidHalfD;
      y = lidTop + (rand() - 0.5) * 0.05;
      rl = 0.86;
    }

    const palette = rand();
    let r, g, b, energy;
    if (palette < 0.36) {
      // Rich glacial sapphire blue
      r = 0.20; g = 0.48; b = 0.96; energy = 0.23;
    } else if (palette < 0.74) {
      // Icy sky blue
      r = 0.42; g = 0.74; b = 1.0; energy = 0.24;
    } else if (palette < 0.92) {
      // Frosted silver-cyan
      r = 0.76; g = 0.91; b = 1.0; energy = 0.28;
    } else {
      // Occasional bright diamond white sparkle grain
      r = 1.0; g = 1.0; b = 1.0; energy = 0.64;
    }
    push(x, y, z, r, g, b, energy, 0.78 + rand() * 0.90, rl);
  }

  // 6. Ambient box stardust halo: remaining ~3,000 particles
  while (cursor < count) {
    const a = rand() * Math.PI * 2;
    const rad = 2.0 + rand() * 1.45;
    const y = 0.45 + rand() * 4.7;
    const isGold = y > 3.2 && rand() < 0.55;
    if (isGold) {
      pushGold(Math.cos(a) * rad, y, Math.sin(a) * rad, 0.95, 0.24);
    } else {
      push(
        Math.cos(a) * rad,
        y,
        Math.sin(a) * rad,
        0.52 + rand() * 0.45,
        0.78 + rand() * 0.22,
        1.0,
        0.18 + rand() * 0.16,
        0.60 + rand() * 0.78,
        0.35
      );
    }
  }

  return { pos, col, size, role };
}

function generateChristmasTree(count, rand) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const meta = new Float32Array(count * 2);

  // Proportioned so tree + apex star + vertical flare beam sit luxuriously inside 16:9 & mobile frames
  const treeBaseY = 0.28;
  const treeH = 6.72;
  const baseRadius = 2.66;
  const tiers = 11.5;

  let cursor = 0;
  const push = (x, y, z, r, g, b, energy, s, hNorm, twinkle) => {
    if (cursor >= count) return;
    const i3 = cursor * 3;
    const i2 = cursor * 2;
    setVec3(pos, i3, x, y, z);
    setLinearRGB(col, i3, r, g, b, energy);
    size[cursor] = s;
    meta[i2] = hNorm;
    meta[i2 + 1] = twinkle;
    cursor++;
  };

  // 1. Lush layered evergreen boughs (41,500 particles)
  const boughCount = 41500;
  for (let i = 0; i < boughCount; i++) {
    const h = 1.0 - Math.pow(rand(), 0.64);
    const tierFloat = h * tiers;
    const tierIdx = Math.floor(tierFloat);
    const tierFrac = tierFloat - tierIdx;

    const coneR = baseRadius * Math.pow(1.0 - h, 0.87) * (1.0 + 0.08 * Math.sin(h * Math.PI));
    const tierFlare = 0.62 + 0.46 * Math.pow(1.0 - tierFrac, 0.74);

    const branchesInTier = Math.max(5, Math.round(5 + (1.0 - h) * 8));
    const branchId = Math.floor(rand() * branchesInTier);
    const tierAngleOffset = tierIdx * 2.39996;
    const branchBaseAngle = tierAngleOffset + (branchId / branchesInTier) * Math.PI * 2;

    const radial = Math.pow(rand(), 0.56);
    const maxR = coneR * tierFlare;
    const r = radial * maxR;

    const angularSpread = (rand() - 0.5) * (0.48 / Math.max(1, branchesInTier * 0.19)) * (0.45 + 0.65 * radial);
    const angle = branchBaseAngle + angularSpread;

    const droop = -0.32 * radial * radial * (1.0 - h * 0.68) + 0.07 * Math.pow(radial, 4);
    const needleJitter = (rand() - 0.5) * 0.20 * (1.0 - h * 0.55);

    const x = Math.cos(angle) * r + (rand() - 0.5) * 0.05;
    const z = Math.sin(angle) * r + (rand() - 0.5) * 0.05;
    const y = treeBaseY + h * treeH + droop + needleJitter;

    let cr, cg, cb, energy;
    let twinkle = 0.25;
    if (radial > 0.70) {
      // Lush frosted snow-dusted branch tips & crystalline silver-cyan (matching v1_tree.png!)
      const w = rand();
      cr = 0.78 + 0.22 * w;
      cg = 0.91 + 0.09 * w;
      cb = 1.0;
      energy = 0.36 + 0.28 * w;
      twinkle = 0.58 + 0.35 * w;
    } else if (radial > 0.35) {
      // Luminous glacier blue evergreen foliage
      const w = rand();
      cr = 0.32 + 0.34 * w;
      cg = 0.62 + 0.26 * w;
      cb = 1.0;
      energy = 0.22 + 0.12 * w;
      twinkle = 0.30;
    } else {
      // Deep midnight sapphire core
      const w = rand();
      cr = 0.14 + 0.18 * w;
      cg = 0.34 + 0.24 * w;
      cb = 0.86 + 0.14 * w;
      energy = 0.15 + 0.08 * w;
      twinkle = 0.16;
    }

    // Gentle taper near spire so tip stays crisp without whiteout
    energy *= (0.52 + 0.48 * (1.0 - h * 0.68));
    const ptSize = (0.80 + rand() * 0.98) * (0.85 + 0.34 * radial);
    push(x, y, z, cr, cg, cb, energy, ptSize, h, twinkle);
  }

  // 2. Warm golden tree fairy lights & twinkling garlands (10,500 particles)
  const goldCount = 10500;
  for (let i = 0; i < goldCount; i++) {
    const h = 1.0 - Math.pow(rand(), 0.70);
    const coneR = baseRadius * Math.pow(1.0 - h, 0.87) * (1.0 + 0.08 * Math.sin(h * Math.PI));

    let angle, r, y;
    if (rand() < 0.45) {
      const turns = 4.6;
      angle = h * Math.PI * 2 * turns + (rand() - 0.5) * 0.52;
      r = coneR * (0.78 + rand() * 0.26);
      y = treeBaseY + h * treeH + (rand() - 0.5) * 0.22;
    } else {
      angle = rand() * Math.PI * 2;
      r = coneR * (0.52 + Math.pow(rand(), 0.65) * 0.52);
      y = treeBaseY + h * treeH + (rand() - 0.5) * 0.20;
    }

    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const tone = rand();
    let cr, cg, cb, energy;
    if (tone < 0.42) {
      cr = 1.0; cg = 0.68; cb = 0.16; energy = 0.36;
    } else if (tone < 0.82) {
      cr = 1.0; cg = 0.84; cb = 0.42; energy = 0.44;
    } else {
      cr = 1.0; cg = 0.96; cb = 0.78; energy = 0.65;
    }
    energy *= (0.65 + 0.35 * (1.0 - h * 0.6));
    push(x, y, z, cr, cg, cb, energy, 0.85 + rand() * 1.1, h, 0.85 + rand() * 0.15);
  }

  // 3. Ethereal starlight halo hugging the tree (remaining ~4,000)
  while (cursor < count) {
    const h = rand();
    const coneR = baseRadius * Math.pow(1.0 - h, 0.82);
    const a = rand() * Math.PI * 2;
    const r = coneR + 0.25 + rand() * 1.35;
    const y = treeBaseY + h * treeH * 1.02 + (rand() - 0.5) * 0.35;
    const isGold = rand() < 0.35;
    if (isGold) {
      push(Math.cos(a) * r, y, Math.sin(a) * r, 1.0, 0.78, 0.32, 0.28, 0.62 + rand() * 0.82, h, 0.7);
    } else {
      push(Math.cos(a) * r, y, Math.sin(a) * r, 0.62, 0.84, 1.0, 0.20, 0.58 + rand() * 0.78, h, 0.5);
    }
  }

  return { pos, col, size, meta };
}

function generateRubyHeart(count, rand) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const meta = new Float32Array(count * 2);

  const centerY = 3.82;
  const scaleX = 2.66;
  const scaleY = 2.48;
  const depthScale = 1.12;

  let cursor = 0;
  const push = (x, y, z, r, g, b, energy, s, shell, sparkle) => {
    if (cursor >= count) return;
    const i3 = cursor * 3;
    const i2 = cursor * 2;
    setVec3(pos, i3, x, y, z);
    setLinearRGB(col, i3, r, g, b, energy);
    size[cursor] = s;
    meta[i2] = shell;
    meta[i2 + 1] = sparkle;
    cursor++;
  };

  // Precompute dense uniform arc-length heart contour (zero central cleft seam!)
  const N_POLY = 256;
  const polyX = new Float32Array(N_POLY);
  const polyY = new Float32Array(N_POLY);
  const cumLen = new Float32Array(N_POLY + 1);
  let totalLen = 0;
  for (let i = 0; i < N_POLY; i++) {
    const t = (i / N_POLY) * Math.PI * 2;
    const st = Math.sin(t);
    polyX[i] = (16 * st * st * st) / 16.0;
    polyY[i] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16.0 + 0.14;
    if (i > 0) {
      totalLen += Math.hypot(polyX[i] - polyX[i - 1], polyY[i] - polyY[i - 1]);
    }
    cumLen[i] = totalLen;
  }
  totalLen += Math.hypot(polyX[0] - polyX[N_POLY - 1], polyY[0] - polyY[N_POLY - 1]);
  cumLen[N_POLY] = totalLen;

  // Point-in-heart test + exact distance to contour for seamless 3D cushion dome inflation
  const testHeartPoint = (px, py) => {
    let inside = false;
    let minDistSq = 1e9;
    for (let i = 0, j = N_POLY - 1; i < N_POLY; j = i++) {
      const xi = polyX[i], yi = polyY[i];
      const xj = polyX[j], yj = polyY[j];
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
      const dx = px - xi;
      const dy = py - yi;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDistSq) minDistSq = d2;
    }
    return inside ? Math.sqrt(minDistSq) : -1;
  };

  // Sample uniform point along arc-length of the heart perimeter
  const samplePerimeter = () => {
    const target = rand() * totalLen;
    let lo = 0, hi = N_POLY;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const i1 = Math.min(N_POLY - 1, lo);
    const i0 = (i1 + N_POLY - 1) % N_POLY;
    const segLen = Math.max(1e-6, cumLen[lo] - cumLen[Math.max(0, lo - 1)]);
    const f = Math.max(0, Math.min(1, (target - cumLen[Math.max(0, lo - 1)]) / segLen));
    return [
      polyX[i0] + (polyX[i1] - polyX[i0]) * f,
      polyY[i0] + (polyY[i1] - polyY[i0]) * f,
    ];
  };

  // Rich velvety ruby-rose gemstone palette matching v1_29.png!
  const pushRubyColor = (x, y, z, rimFactor, shell) => {
    const pick = rand();
    const midBand = Math.exp(-Math.pow((y - (centerY + 0.14)) / 0.78, 2));
    const rim = Math.pow(Math.max(0, Math.min(1, rimFactor)), 2.4);
    const baseMul = shell > 0.7 ? 1.0 : 0.52;

    let cr, cg, cb, energy;
    let sparkle = 0.30;

    if (pick > 0.915) {
      // Sparkling white-rose & champagne-gold diamond glints
      cr = 1.0;
      cg = 0.84 + rand() * 0.13;
      cb = 0.82 + rand() * 0.15;
      energy = (0.68 + 0.38 * rand()) * baseMul;
      sparkle = 1.0;
    } else if (pick > 0.68) {
      // Luminous rose pink
      cr = 1.0;
      cg = 0.42 + 0.18 * midBand;
      cb = 0.56 + 0.16 * midBand;
      energy = (0.24 + 0.16 * rim) * baseMul;
      sparkle = 0.56;
    } else if (pick > 0.25) {
      // Lush velvety ruby crimson
      cr = 0.92 + 0.08 * rim;
      cg = 0.20 + 0.12 * rim + 0.10 * midBand;
      cb = 0.34 + 0.12 * rim + 0.12 * midBand;
      energy = (0.19 + 0.13 * rim) * baseMul;
      sparkle = 0.36;
    } else {
      // Deep wine-ruby tone for sumptuous 3D richness
      cr = 0.76 + 0.12 * rim;
      cg = 0.10 + 0.08 * rim;
      cb = 0.24 + 0.10 * rim;
      energy = (0.14 + 0.10 * rim) * baseMul;
      sparkle = 0.24;
    }

    const ptSize = (0.76 + rand() * 0.95) * (0.88 + 0.26 * rim + (sparkle > 0.9 ? 0.24 : 0));
    push(x, y, z, cr, cg, cb, energy, ptSize, shell, sparkle);
  };

  // 1. Uniform arc-length glowing rim outline (8,500 particles — crisp ruby contour!)
  for (let i = 0; i < 8500; i++) {
    const [bx, by] = samplePerimeter();
    const inset = 1.0 - rand() * 0.045;
    const x = bx * inset * scaleX + (rand() - 0.5) * 0.035;
    const y = centerY + by * inset * scaleY + (rand() - 0.5) * 0.035;
    const z = (rand() - 0.5) * 0.22;
    pushRubyColor(x, y, z, 1.0, 1.0);
  }

  // 2. Seam-free uniform area-sampled 3D gemstone front & back domes + glowing interior (44,500 particles!)
  const interiorTarget = 44500;
  let interiorCount = 0;
  let guard = 0;
  while (interiorCount < interiorTarget && guard < interiorTarget * 6) {
    guard++;
    const nx = (rand() * 2 - 1) * 1.02;
    const ny = -0.94 + rand() * 1.84;
    const dEdge = testHeartPoint(nx, ny);
    if (dEdge < 0) continue;

    // Smooth 3D pillow thickness driven purely by Euclidean distance to contour -> ZERO cleft seam!
    const normDepth = Math.min(1.0, dEdge / 0.56);
    const dome = Math.pow(normDepth, 0.50);
    const zMax = depthScale * dome;

    const isShell = interiorCount < 28500;
    const z = isShell
      ? (rand() < 0.5 ? 1 : -1) * zMax + (rand() - 0.5) * 0.08
      : (rand() * 2 - 1) * zMax;

    const rimFactor = 1.0 - normDepth;
    const x = nx * scaleX;
    const y = centerY + ny * scaleY;
    pushRubyColor(x, y, z, rimFactor, isShell ? 1.0 : 0.35);
    interiorCount++;
  }

  // 3. Ethereal floating rose-gold stardust around the heart (remaining ~3,000 particles)
  while (cursor < count) {
    const [bx, by] = samplePerimeter();
    const expand = 1.04 + rand() * 0.40;
    const x = bx * scaleX * expand + (rand() - 0.5) * 0.34;
    const y = centerY + by * scaleY * expand + (rand() - 0.5) * 0.34;
    const z = (rand() - 0.5) * 1.8;
    const isGold = rand() < 0.30;
    if (isGold) {
      push(x, y, z, 1.0, 0.80, 0.48, 0.28, 0.58 + rand() * 0.78, 0.1, 0.75);
    } else {
      push(x, y, z, 0.96, 0.40, 0.56, 0.22, 0.58 + rand() * 0.80, 0.1, 0.55);
    }
  }

  return { pos, col, size, meta };
}

export function createHeroParticles() {
  const rand = mulberry32(20261225);
  const gift = generateGiftBox(PARTICLE_COUNT, rand);
  const treeRaw = generateChristmasTree(PARTICLE_COUNT, rand);
  const heartRaw = generateRubyHeart(PARTICLE_COUNT, rand);

  const treePerm = shuffledIndices(PARTICLE_COUNT, rand);
  const heartPerm = shuffledIndices(PARTICLE_COUNT, rand);

  const treePos = new Float32Array(PARTICLE_COUNT * 3);
  const treeCol = new Float32Array(PARTICLE_COUNT * 3);
  const treeSize = new Float32Array(PARTICLE_COUNT);
  const treeMeta = new Float32Array(PARTICLE_COUNT * 2);

  const heartPos = new Float32Array(PARTICLE_COUNT * 3);
  const heartCol = new Float32Array(PARTICLE_COUNT * 3);
  const heartSize = new Float32Array(PARTICLE_COUNT);
  const heartMeta = new Float32Array(PARTICLE_COUNT * 2);

  const randAttr = new Float32Array(PARTICLE_COUNT * 4);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const ti = treePerm[i];
    const hi = heartPerm[i];
    const i3 = i * 3;
    const ti3 = ti * 3;
    const hi3 = hi * 3;
    const i2 = i * 2;
    const ti2 = ti * 2;
    const hi2 = hi * 2;

    treePos[i3] = treeRaw.pos[ti3];
    treePos[i3 + 1] = treeRaw.pos[ti3 + 1];
    treePos[i3 + 2] = treeRaw.pos[ti3 + 2];
    treeCol[i3] = treeRaw.col[ti3];
    treeCol[i3 + 1] = treeRaw.col[ti3 + 1];
    treeCol[i3 + 2] = treeRaw.col[ti3 + 2];
    treeSize[i] = treeRaw.size[ti];
    treeMeta[i2] = treeRaw.meta[ti2];
    treeMeta[i2 + 1] = treeRaw.meta[ti2 + 1];

    heartPos[i3] = heartRaw.pos[hi3];
    heartPos[i3 + 1] = heartRaw.pos[hi3 + 1];
    heartPos[i3 + 2] = heartRaw.pos[hi3 + 2];
    heartCol[i3] = heartRaw.col[hi3];
    heartCol[i3 + 1] = heartRaw.col[hi3 + 1];
    heartCol[i3 + 2] = heartRaw.col[hi3 + 2];
    heartSize[i] = heartRaw.size[hi];
    heartMeta[i2] = heartRaw.meta[hi2];
    heartMeta[i2 + 1] = heartRaw.meta[hi2 + 1];

    const i4 = i * 4;
    randAttr[i4] = rand();
    randAttr[i4 + 1] = rand();
    randAttr[i4 + 2] = rand();
    randAttr[i4 + 3] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(gift.pos, 3));
  geometry.setAttribute('aGiftPos', new THREE.BufferAttribute(gift.pos, 3));
  geometry.setAttribute('aGiftCol', new THREE.BufferAttribute(gift.col, 3));
  geometry.setAttribute('aGiftSize', new THREE.BufferAttribute(gift.size, 1));
  geometry.setAttribute('aGiftRole', new THREE.BufferAttribute(gift.role, 1));

  geometry.setAttribute('aTreePos', new THREE.BufferAttribute(treePos, 3));
  geometry.setAttribute('aTreeCol', new THREE.BufferAttribute(treeCol, 3));
  geometry.setAttribute('aTreeSize', new THREE.BufferAttribute(treeSize, 1));
  geometry.setAttribute('aTreeMeta', new THREE.BufferAttribute(treeMeta, 2));

  geometry.setAttribute('aHeartPos', new THREE.BufferAttribute(heartPos, 3));
  geometry.setAttribute('aHeartCol', new THREE.BufferAttribute(heartCol, 3));
  geometry.setAttribute('aHeartSize', new THREE.BufferAttribute(heartSize, 1));
  geometry.setAttribute('aHeartMeta', new THREE.BufferAttribute(heartMeta, 2));

  geometry.setAttribute('aRand', new THREE.BufferAttribute(randAttr, 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.8, 0), 18);

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uWeights: { value: new THREE.Vector3(1, 0, 0) },
    uLidBurst: { value: 0 },
    uScatter: { value: 0 },
    uSwirl: { value: 0 },
    uReveal: { value: 0 },
    uGiftRot: { value: 0.48 },
    uTreeRot: { value: 0 },
    uHeartRot: { value: 0 },
    uHeartBeat: { value: 0 },
    uWarmFlash: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uWeights;
      uniform float uLidBurst;
      uniform float uScatter;
      uniform float uSwirl;
      uniform float uReveal;
      uniform float uGiftRot;
      uniform float uTreeRot;
      uniform float uHeartRot;
      uniform float uHeartBeat;
      uniform float uWarmFlash;

      attribute vec3 aGiftPos;
      attribute vec3 aGiftCol;
      attribute float aGiftSize;
      attribute float aGiftRole;

      attribute vec3 aTreePos;
      attribute vec3 aTreeCol;
      attribute float aTreeSize;
      attribute vec2 aTreeMeta;

      attribute vec3 aHeartPos;
      attribute vec3 aHeartCol;
      attribute float aHeartSize;
      attribute vec2 aHeartMeta;

      attribute vec4 aRand;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;

      mat2 rot2(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        // 1. Gift position with gentle 3/4 rotation & golden lid/bow fountain burst
        vec3 gPos = aGiftPos;
        gPos.xz = rot2(uGiftRot) * gPos.xz;
        gPos.y += sin(uTime * 1.35 + aRand.x * 2.0) * 0.045 * uWeights.x;

        float lidMask = smoothstep(0.68, 0.92, aGiftRole);
        float burstLocal = uLidBurst * (0.18 + 0.82 * lidMask);
        if (burstLocal > 0.001) {
          float ang = aRand.w + uTime * 1.3;
          float radialOut = (0.45 + 2.35 * aRand.y) * burstLocal * burstLocal;
          float lift = (1.1 + 2.8 * aRand.z) * pow(burstLocal, 0.85) * (0.28 + 0.88 * lidMask);
          gPos.x += cos(ang) * radialOut;
          gPos.z += sin(ang) * radialOut;
          gPos.y += lift;
        }

        // 2. Tree position with majestic spin
        vec3 tPos = aTreePos;
        tPos.xz = rot2(uTreeRot) * tPos.xz;
        tPos.x += sin(uTime * 1.2 + aRand.w) * 0.02 * uWeights.y;
        tPos.z += cos(uTime * 1.1 + aRand.w) * 0.02 * uWeights.y;

        // 3. Heart position with plump double-beat pulse & subtle 3D sway
        vec3 hPos = aHeartPos;
        vec3 hLocal = hPos - vec3(0.0, 3.82, 0.0);
        hLocal *= (1.0 + uHeartBeat * 0.036);
        hLocal.xz = rot2(uHeartRot) * hLocal.xz;
        hPos = hLocal + vec3(0.0, 3.82, 0.0);
        hPos.y += sin(uTime * 1.45) * 0.08 * uWeights.z;

        vec3 pos = gPos * uWeights.x + tPos * uWeights.y + hPos * uWeights.z;

        // Cosmic stardust scatter & galaxy vortex during transitions
        if (uScatter > 0.001) {
          float s = uScatter;
          float angle = aRand.w + uSwirl * (0.65 + 0.9 * aRand.x);
          float cloudRadius = (1.2 + 6.6 * pow(aRand.y, 0.62)) * s;
          float cloudHeight = 0.55 + (aRand.z * 6.4 + sin(aRand.w * 2.0 + uTime) * 0.6);

          vec3 nebula = vec3(
            cos(angle) * cloudRadius,
            cloudHeight,
            sin(angle) * cloudRadius * 0.82
          );
          pos = mix(pos, nebula, smoothstep(0.0, 0.88, s));
          pos.xz = rot2(uSwirl * 0.55 * s) * pos.xz;
        }

        // Smooth reveal after unlocking the Name Gate
        float rev = clamp(uReveal, 0.0, 1.0);
        if (rev < 0.999) {
          float drift = (1.0 - rev);
          float a = aRand.w + drift * 2.4;
          pos.x += cos(a) * drift * (1.2 + 2.5 * aRand.y);
          pos.z += sin(a) * drift * (1.2 + 2.5 * aRand.y);
          pos.y += drift * (1.5 * aRand.z - 0.5);
        }

        // Blended linear HDR particle radiance
        vec3 baseCol = aGiftCol * uWeights.x + aTreeCol * uWeights.y + aHeartCol * uWeights.z;

        // Warm golden lid eruption shimmer (linear warm gold!)
        vec3 burstGold = vec3(0.85, 0.42, 0.06);
        baseCol = mix(baseCol, burstGold, clamp(uWarmFlash * (0.35 + 0.65 * lidMask), 0.0, 0.85));

        // Crisp jewel-like twinkle
        float twSpeed = 2.0 + 4.4 * aRand.x;
        float twWave = 0.5 + 0.5 * sin(uTime * twSpeed + aRand.w * 3.0);
        float glintPower = pow(twWave, 5.5);

        float boostHint =
          (aGiftRole > 0.75 ? 0.55 : 0.25) * uWeights.x +
          aTreeMeta.y * uWeights.y +
          aHeartMeta.y * uWeights.z;

        float sparkle = glintPower * (0.30 + 0.90 * boostHint);
        vSparkle = sparkle;

        // Preserve deep hue saturation; only peak diamond glints climb past 1.0 into selective bloom!
        vColor = baseCol * (0.68 + 0.55 * twWave + sparkle * 1.15);
        vColor += baseCol * uWarmFlash * (0.45 + 1.1 * lidMask);

        float baseSize = aGiftSize * uWeights.x + aTreeSize * uWeights.y + aHeartSize * uWeights.z;
        baseSize *= mix(1.0, 0.92, uScatter);
        baseSize *= (0.86 + 0.55 * sparkle);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.5, -mvPosition.z);
        // Razor-crisp jewel dust scale (avoids milky blob overlap!)
        gl_PointSize = clamp(baseSize * (22.5 / dist) * uPixelRatio, 1.15, 9.5);
        gl_Position = projectionMatrix * mvPosition;

        // During wide scatter particles spread out, so give them slightly more individual presence
        float scatterBoost = mix(1.0, 1.45, uScatter);
        vAlpha = smoothstep(0.0, 0.75, rev) * scatterBoost;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSparkle;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;

        // Smooth edge mask guarantees ZERO square point-sprite edges
        float edgeMask = smoothstep(0.25, 0.11, d2);

        // Tight sparkling diamond core + delicate soft pinpoint aura
        float core = exp(-d2 * 52.0);
        float halo = exp(-d2 * 17.0) * 0.24;

        // Delicate 4-point star glint only on peak sparkles
        float crossX = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 8.0);
        float crossY = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 8.0);
        float starCross = (crossX + crossY) * vSparkle * 0.42;

        float intensity = (core + halo + starCross) * edgeMask * vAlpha;
        if (intensity < 0.004) discard;

        gl_FragColor = vec4(vColor * intensity, 1.0);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return { points, uniforms };
}

/**
 * Dedicated Golden Spiral Ribbon wrapping the Christmas Tree (matches Video 1 v1_tree.png)
 */
export function createGoldenSpiralRibbon() {
  const group = new THREE.Group();
  const turns = 4.65;
  const baseY = 0.34;
  const topY = 6.96;
  const baseR = 2.78;
  const curvePts = [];
  const segments = 280;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * Math.PI * 2 * turns - 0.9;
    const r = baseR * Math.pow(1.0 - t, 0.88) * (1.0 + 0.06 * Math.sin(t * Math.PI)) + 0.07;
    const y = baseY + t * (topY - baseY);
    curvePts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }

  const curve = new THREE.CatmullRomCurve3(curvePts);
  const tubeGeo = new THREE.TubeGeometry(curve, 320, 0.044, 8, false);

  const posAttr = tubeGeo.attributes.position;
  const uvAttr = tubeGeo.attributes.uv;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    const u = uvAttr.getX(i);
    curve.getPointAt(Math.min(1, Math.max(0, u)), center);
    vert.fromBufferAttribute(posAttr, i);
    const scale = 1.12 - 0.62 * u;
    vert.sub(center).multiplyScalar(scale).add(center);
    posAttr.setXYZ(i, vert.x, vert.y, vert.z);
  }
  posAttr.needsUpdate = true;

  const ribbonUniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
  };

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: ribbonUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.002) discard;
        float head = uProgress;
        float visible = smoothstep(head + 0.03, head - 0.04, vUv.x);
        if (visible <= 0.002) discard;

        float pulse = 0.72 + 0.28 * sin(vUv.x * 28.0 - uTime * 5.2);
        float headFlare = exp(-pow((vUv.x - head) * 18.0, 2.0)) * 1.35 * smoothstep(0.02, 0.12, head) * smoothstep(1.0, 0.90, head);
        float edgeFade = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.96, vUv.x);

        // True linear warm gold + white-hot core triggering selective bloom!
        vec3 warmGold = vec3(0.95, 0.44, 0.05);
        vec3 hotCore = vec3(1.15, 0.92, 0.46);
        vec3 col = mix(warmGold, hotCore, clamp(pulse * 0.48 + headFlare * 0.65, 0.0, 1.0));

        float energy = visible * uOpacity * (0.78 * pulse + headFlare) * (0.45 + 0.55 * edgeFade);
        gl_FragColor = vec4(col * energy * 1.15, 1.0);
      }
    `,
  });

  const tubeMesh = new THREE.Mesh(tubeGeo, ribbonMat);
  group.add(tubeMesh);

  // Sparkling golden ember particles trailing off the ribbon
  const rand = mulberry32(991122);
  const sparkCount = 2400;
  const sPos = new Float32Array(sparkCount * 3);
  const sU = new Float32Array(sparkCount);
  const sRand = new Float32Array(sparkCount * 3);

  for (let i = 0; i < sparkCount; i++) {
    const u = rand();
    const p = curve.getPointAt(u);
    const spread = 0.16 + 0.20 * (1.0 - u);
    const a = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 1.45) * spread;
    sPos[i * 3] = p.x + Math.cos(a) * rad;
    sPos[i * 3 + 1] = p.y + (rand() - 0.5) * spread * 0.85;
    sPos[i * 3 + 2] = p.z + Math.sin(a) * rad;
    sU[i] = u;
    sRand[i * 3] = rand();
    sRand[i * 3 + 1] = 0.62 + rand() * 1.05;
    sRand[i * 3 + 2] = rand() * Math.PI * 2;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('aU', new THREE.BufferAttribute(sU, 1));
  sparkGeo.setAttribute('aRand', new THREE.BufferAttribute(sRand, 3));

  const sparkUniforms = {
    uTime: ribbonUniforms.uTime,
    uProgress: ribbonUniforms.uProgress,
    uOpacity: ribbonUniforms.uOpacity,
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: sparkUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uPixelRatio;
      attribute float aU;
      attribute vec3 aRand;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        float vis = smoothstep(uProgress + 0.02, uProgress - 0.06, aU);
        vec3 pos = position;
        pos.y += sin(uTime * 2.4 + aRand.z) * 0.07;
        pos.x += cos(uTime * 1.8 + aRand.z) * 0.04;

        float twinkle = 0.45 + 0.55 * sin(uTime * (3.5 + 4.0 * aRand.x) + aRand.z);
        vAlpha = vis * uOpacity * twinkle * 0.42;
        vColor = mix(vec3(0.95, 0.40, 0.04), vec3(1.0, 0.85, 0.36), aRand.x);

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(aRand.y * (20.0 / max(1.5, -mv.z)) * uPixelRatio, 1.0, 8.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        float edge = smoothstep(0.25, 0.10, d2);
        float glow = (exp(-d2 * 36.0) + exp(-d2 * 12.0) * 0.25) * edge;
        gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparkPoints);

  return { group, ribbonUniforms, sparkUniforms };
}

/**
 * Radiant 5-Pointed Golden Apex Star with Anamorphic Cross Lens Flare (matches v1_tree.png)
 */
export function createApexStar() {
  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };

  const geo = new THREE.PlaneGeometry(3.2, 3.2);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += position.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      float sdStar5(vec2 p, float r, float rf) {
        const vec2 k1 = vec2(0.809016994375, -0.587785252292);
        const vec2 k2 = vec2(-k1.x, k1.y);
        p.x = abs(p.x);
        p -= 2.0 * max(dot(k1, p), 0.0) * k1;
        p -= 2.0 * max(dot(k2, p), 0.0) * k2;
        p.x = abs(p.x);
        p.y -= r;
        vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
        float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
        return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
      }

      void main() {
        if (uIntensity <= 0.002) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float edgeMask = smoothstep(1.0, 0.72, max(abs(p.x), abs(p.y)));
        float pulse = 0.94 + 0.06 * sin(uTime * 3.4);

        // Crisp 5-pointed golden star oriented upright
        vec2 sp = vec2(p.x, -p.y);
        float dStar = sdStar5(sp, 0.22 * pulse, 0.43);
        float starFill = smoothstep(0.02, -0.018, dStar);
        float starGlow = exp(-max(dStar, 0.0) * 16.0) * 0.72;

        float halo = exp(-r * 5.0) * 0.42 + exp(-r * 12.0) * 0.65;

        // Crisp Video-1 anamorphic golden cross lens flare
        float vertRay = exp(-abs(p.x) * 85.0) * exp(-abs(p.y) * 2.1) * (p.y > -0.15 ? 0.95 : 0.35);
        float horizRay = exp(-abs(p.y) * 90.0) * exp(-abs(p.x) * 2.8) * 0.85;

        float total = (starFill * 1.45 + starGlow + halo + vertRay + horizRay) * edgeMask * uIntensity;
        if (total < 0.004) discard;

        // True linear warm gold + white-gold core
        vec3 gold = vec3(1.0, 0.52, 0.08);
        vec3 whiteHot = vec3(1.35, 1.12, 0.68);
        vec3 col = mix(gold, whiteHot, clamp(starFill * 0.85 + exp(-r * 9.0) * 0.65, 0.0, 1.0));

        gl_FragColor = vec4(col * total, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 7.12, 0);
  mesh.renderOrder = 20;
  return { mesh, uniforms };
}

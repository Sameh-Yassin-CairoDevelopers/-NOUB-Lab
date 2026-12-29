import * as THREE from 'three';

/**
 * Generates crisp procedural PBR textures on offscreen HTML5 canvases.
 * Zero external files or 404 dependencies.
 */

export function createCortexBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, size, size);

  // Layered sinusoidal sulci/gyri ridges
  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const warpX = Math.sin(v * 3.0 + Math.cos(u * 2.0) * 0.8) * 0.65;
      const warpY = Math.cos(u * 3.0 + Math.sin(v * 2.0) * 0.8) * 0.65;
      const ridge1 = Math.abs(Math.sin((u + warpX) * 4.5 + Math.sin((v + warpY) * 2.0)));
      const ridge2 = Math.abs(Math.cos((v - warpY) * 5.0 + Math.cos((u + warpX) * 3.0)));
      const val = Math.pow(ridge1 * 0.58 + ridge2 * 0.42, 0.72);
      const byte = Math.max(0, Math.min(255, Math.round(val * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createBrushedMetalTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctxC = cColor.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;

  ctxC.fillStyle = '#9aa6b5';
  ctxC.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#4f4f4f';
  ctxR.fillRect(0, 0, size, size);

  // Deterministic pseudo-random streaks for titanium machining finish
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const y = Math.floor(rand() * size);
    const shade = 135 + Math.floor(rand() * 48);
    ctxC.fillStyle = `rgb(${shade},${shade + 6},${shade + 12})`;
    ctxC.fillRect(0, y, size, 1);

    const rShade = 55 + Math.floor(rand() * 58);
    ctxR.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    ctxR.fillRect(0, y, size, 1);
  }

  const map = new THREE.CanvasTexture(cColor);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createLabGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090e16';
  ctx.fillRect(0, 0, size, size);

  // Minor grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = size / 16;
  for (let i = 0; i <= 16; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major calibration lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const p = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Subtle cross ticks at major intersections
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    for (let j = 1; j < 4; j++) {
      const x = (i * size) / 4;
      const y = (j * size) / 4;
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSpineCrossSectionTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  // Outer white matter oval
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 220);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(0.7, '#475569');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 220, 175, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer pia ring
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Butterfly Gray Matter (H-shape)
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy - 20);
  // Left dorsal horn
  ctx.bezierCurveTo(cx - 75, cy - 45, cx - 108, cy - 125, cx - 128, cy - 110);
  ctx.bezierCurveTo(cx - 142, cy - 90, cx - 95, cy - 20, cx - 92, cy + 5);
  // Left ventral horn (motor neurons live here!)
  ctx.bezierCurveTo(cx - 145, cy + 45, cx - 155, cy + 125, cx - 108, cy + 125);
  ctx.bezierCurveTo(cx - 65, cy + 120, cx - 55, cy + 52, cx - 32, cy + 28);
  // Ventral commissure
  ctx.lineTo(cx + 32, cy + 28);
  // Right ventral horn
  ctx.bezierCurveTo(cx + 55, cy + 52, cx + 65, cy + 120, cx + 108, cy + 125);
  ctx.bezierCurveTo(cx + 155, cy + 125, cx + 145, cy + 45, cx + 92, cy + 5);
  // Right dorsal horn
  ctx.bezierCurveTo(cx + 95, cy - 20, cx + 142, cy - 90, cx + 128, cy - 110);
  ctx.bezierCurveTo(cx + 108, cy - 125, cx + 75, cy - 45, cx + 34, cy - 20);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Alpha Motor Neuron soma markers in ventral horns
  ctx.fillStyle = '#38bdf8';
  const markers = [
    [-112, 85],
    [-92, 95],
    [-124, 65],
    [112, 85],
    [92, 95],
    [124, 65],
  ];
  for (const [mx, my] of markers) {
    ctx.beginPath();
    ctx.arc(cx + mx, cy + my, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central canal
  ctx.fillStyle = '#090d14';
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMuscleFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5a2224';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 4) {
    const shade = 85 + Math.floor(Math.sin(x * 0.42) * 28 + Math.cos(x * 0.19) * 16);
    ctx.fillStyle = `rgb(${shade + 45}, ${Math.floor(shade * 0.42)}, ${Math.floor(shade * 0.46)})`;
    ctx.fillRect(x, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates high-resolution 1024x1024 polar-mapped human eyeball textures.
 * Designed for SphereGeometry rotated so north pole (v = 1) points +Z (anteriorly):
 * - Pupil: v in [0.955 .. 1.0] (deep black aperture)
 * - Iris: v in [0.855 .. 0.955] (collarette, radial fibers, crypts, limbal ring)
 * - Sclera: v < 0.855 (warm creamy off-white conjunctiva + fine branching capillaries)
 */
export function createRealisticEyeTextures(
  variant: 'male' | 'female',
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 1024;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;

  // Base warm biological sclera
  const scleraGrad = ctx.createLinearGradient(0, 0, 0, size);
  scleraGrad.addColorStop(0, '#f3ede6');
  scleraGrad.addColorStop(0.2, '#f5efe9');
  scleraGrad.addColorStop(0.45, '#e8dcd4');
  scleraGrad.addColorStop(1.0, '#d8c5bd');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  // Roughness base: moist ocular surface (~0.18 in dark gray)
  ctxR.fillStyle = '#2e2e2e';
  ctxR.fillRect(0, 0, size, size);

  // Deterministic RNG
  let seed = variant === 'male' ? 9187 : 5431;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Note: Canvas Y=0 is v=1 (front cornea pole!), Y=size is v=0 (back optic nerve!)
  // Pupil: y in [0 .. 46], Iris: y in [46 .. 152], Limbus blend: [148 .. 166], Sclera: [152 .. 1024]

  // 1. Delicate scleral branching capillaries (stay mostly between y=185 and y=520)
  for (let i = 0; i < 42; i++) {
    const startX = rand() * size;
    const startY = 390 + rand() * 210;
    ctx.strokeStyle = `rgba(178, 52, 58, ${0.14 + rand() * 0.2})`;
    ctx.lineWidth = 1.0 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    let cx = startX;
    let cy = startY;
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 32;
      cy -= 26 + rand() * 22;
      ctx.lineTo(cx, cy);
      if (s === 2 || s === 4) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (rand() - 0.5) * 38, cy - 18 - rand() * 18);
      }
    }
    ctx.stroke();
  }

  // 2. Soft dark bluish-gray limbal halo transitioning sclera into cornea
  const limbusGrad = ctx.createLinearGradient(0, 134, 0, 174);
  limbusGrad.addColorStop(0, '#14191f');
  limbusGrad.addColorStop(0.45, '#2b3338');
  limbusGrad.addColorStop(0.75, '#9ea3a8');
  limbusGrad.addColorStop(1, 'rgba(244, 238, 231, 0)');
  ctx.fillStyle = limbusGrad;
  ctx.fillRect(0, 134, size, 42);

  // 3. Rich Radial Iris Stroma (warm hazel-chestnut for male, deep amber-olive-brown for female)
  const irisTop = 44;
  const irisBot = 150;
  const irisGrad = ctx.createLinearGradient(0, irisTop, 0, irisBot);
  if (variant === 'male') {
    irisGrad.addColorStop(0, '#4a2b14');
    irisGrad.addColorStop(0.24, '#7a4b22');
    irisGrad.addColorStop(0.48, '#5c3c1e');
    irisGrad.addColorStop(0.84, '#2d241b');
    irisGrad.addColorStop(1, '#14171a');
  } else {
    irisGrad.addColorStop(0, '#5a3618');
    irisGrad.addColorStop(0.22, '#8b622b');
    irisGrad.addColorStop(0.46, '#485437');
    irisGrad.addColorStop(0.84, '#252a22');
    irisGrad.addColorStop(1, '#121618');
  }
  ctx.fillStyle = irisGrad;
  ctx.fillRect(0, irisTop, size, irisBot - irisTop);

  // Radial iris fibers & Fuchs' crypts along u (0..size)
  for (let x = 0; x < size; x += 2) {
    const wave = Math.sin((x / size) * Math.PI * 36) * 0.5 + 0.5;
    const isLight = rand() > 0.35;
    ctx.strokeStyle = isLight
      ? `rgba(214, 158, 86, ${0.14 + wave * 0.24})`
      : `rgba(28, 16, 10, ${0.22 + rand() * 0.28})`;
    ctx.lineWidth = 1 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, irisTop + 2);
    ctx.lineTo(x + (rand() - 0.5) * 4, irisBot - 4);
    ctx.stroke();
  }

  // Golden collarette ring around pupil border
  ctx.strokeStyle = variant === 'male' ? 'rgba(205, 138, 62, 0.55)' : 'rgba(222, 165, 78, 0.62)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 0; x <= size; x += 8) {
    const y = 72 + Math.sin((x / size) * Math.PI * 24) * 3.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 4. Deep Jet-Black Pupil at the anterior pole (y = 0 .. 46)
  ctx.fillStyle = '#030305';
  ctx.fillRect(0, 0, size, 45);
  const pupilFeather = ctx.createLinearGradient(0, 42, 0, 50);
  pupilFeather.addColorStop(0, '#030305');
  pupilFeather.addColorStop(1, 'rgba(3, 3, 5, 0)');
  ctx.fillStyle = pupilFeather;
  ctx.fillRect(0, 42, size, 8);

  // Glossy cornea/iris region on roughness map (very smooth ~0.06)
  ctxR.fillStyle = '#0f0f0f';
  ctxR.fillRect(0, 0, size, 154);

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * Generates seamless directional anisotropic hair-strand PBR maps (albedo, bump, feathered tip alpha).
 */
export function createHairStrandTextures(
  baseHex: string,
  highlightHex: string,
  maxAnisotropy: number,
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const ctxB = cBump.getContext('2d')!;

  const cAlpha = document.createElement('canvas');
  cAlpha.width = size;
  cAlpha.height = size;
  const ctxA = cAlpha.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#555555';
  ctxB.fillRect(0, 0, size, size);
  ctxA.fillStyle = '#ffffff';
  ctxA.fillRect(0, 0, size, size);

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const isLight = rand() > 0.58;
    ctx.strokeStyle = isLight ? highlightHex : 'rgba(12, 8, 6, 0.55)';
    ctx.globalAlpha = isLight ? 0.25 + rand() * 0.35 : 0.3 + rand() * 0.45;
    ctx.lineWidth = 0.8 + rand() * 1.9;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const sway = (rand() - 0.5) * 14;
    ctx.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    ctx.stroke();

    const bVal = 95 + Math.floor(rand() * 145);
    ctxB.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
    ctxB.lineWidth = 1 + rand() * 1.8;
    ctxB.beginPath();
    ctxB.moveTo(x, 0);
    ctxB.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    ctxB.stroke();
  }
  ctx.globalAlpha = 1;

  // Soft root-to-tip sheen gradient + feathered lower hem alpha for realistic hair tips
  const sheenGrad = ctx.createLinearGradient(0, 0, 0, size);
  sheenGrad.addColorStop(0, 'rgba(10, 7, 5, 0.35)');
  sheenGrad.addColorStop(0.45, 'rgba(255, 220, 190, 0.10)');
  sheenGrad.addColorStop(1, 'rgba(12, 8, 6, 0.25)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, size, size);

  // Tapered strand tips along bottom 16% of UV (v -> 0)
  const alphaGrad = ctxA.createLinearGradient(0, size * 0.82, 0, size);
  alphaGrad.addColorStop(0, 'rgba(0,0,0,0)');
  alphaGrad.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctxA.fillStyle = alphaGrad;
  ctxA.fillRect(0, size * 0.82, size, size * 0.18);
  for (let x = 0; x < size; x += 3) {
    const tipY = size * (0.84 + rand() * 0.14);
    ctxA.fillStyle = '#000000';
    ctxA.fillRect(x, tipY, 2, size - tipY);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;

  const alphaMap = new THREE.CanvasTexture(cAlpha);
  alphaMap.wrapS = THREE.RepeatWrapping;
  alphaMap.wrapT = THREE.ClampToEdgeWrapping;
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, alphaMap };
}

/**
 * Builds a high-contrast photography studio light-box scene for PMREMGenerator reflections.
 * Gives eyes, wet organs, muscle fascia, and skin T-zone authentic 2027 studio catchlights.
 */
export function buildStudioEnvironmentScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b111c);

  const panelGeo = new THREE.PlaneGeometry(1, 1);

  // Overhead warm-white beauty softbox
  const topBox = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.45, 2.25), side: THREE.DoubleSide }),
  );
  topBox.position.set(0, 7.5, 2.5);
  topBox.scale.set(8.5, 5.5, 1);
  topBox.rotation.x = Math.PI / 2.2;
  envScene.add(topBox);

  // Key front-right softbox (creates crisp catchlights in BOTH eyes!)
  const keyBox = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.75), side: THREE.DoubleSide }),
  );
  keyBox.position.set(5.2, 4.6, 6.2);
  keyBox.scale.set(4.2, 6.5, 1);
  keyBox.lookAt(0, 2, 0);
  envScene.add(keyBox);

  // Cool cyan-blue left rim softbox strip
  const rimLeft = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 1.85, 2.85), side: THREE.DoubleSide }),
  );
  rimLeft.position.set(-7.2, 3.8, -3.5);
  rimLeft.scale.set(3.2, 8.5, 1);
  rimLeft.lookAt(0, 2, 0);
  envScene.add(rimLeft);

  // Subtle warm magenta-rose fill bounce on right rear
  const rimRight = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.95, 1.35), side: THREE.DoubleSide }),
  );
  rimRight.position.set(6.8, 3.2, -4.5);
  rimRight.scale.set(3.5, 7.5, 1);
  rimRight.lookAt(0, 2, 0);
  envScene.add(rimRight);

  // Dark slate studio floor bounce so shadows retain deep biological contrast
  const floorBounce = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.14, 0.18), side: THREE.DoubleSide }),
  );
  floorBounce.position.set(0, -5, 0);
  floorBounce.scale.set(18, 18, 1);
  floorBounce.rotation.x = -Math.PI / 2;
  envScene.add(floorBounce);

  return envScene;
}


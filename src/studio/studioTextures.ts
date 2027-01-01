import * as THREE from 'three';

/**
 * Generates paired procedural brushed-metal albedo and roughness textures
 * for broadcast desks, microphone booms, chair bases, and architectural trims.
 */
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

/**
 * Builds a minimal procedural light-box environment scene for PMREM reflections
 * across brushed metal, glass desks, ceramic planters, and studio monitors.
 */
export function buildStudioEnvironmentScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x0c1422);

  const panelGeo = new THREE.PlaneGeometry(1, 1);

  const addPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    rot: [number, number, number],
    scale: [number, number],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(panelGeo.clone(), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.scale.set(scale[0], scale[1], 1);
    env.add(mesh);
  };

  // Overhead soft diffuser
  addPanel(0xf8fafc, 1.8, [0, 6, 0], [Math.PI / 2, 0, 0], [10, 8]);
  // Warm key softbox (front-left)
  addPanel(0xfff1dc, 2.6, [-6, 3.2, 5], [0, Math.PI * 0.28, 0], [5, 3.5]);
  // Cool sky fill softbox (front-right)
  addPanel(0xd8ebff, 2.0, [6.5, 2.8, 4.5], [0, -Math.PI * 0.3, 0], [5.5, 3.5]);
  // Subtle rim accent strips (rear)
  addPanel(0x7dd3fc, 1.4, [-3.5, 2.5, -6], [0, 0, 0], [3.5, 2]);
  addPanel(0xfde68a, 1.2, [3.5, 2.5, -6], [0, 0, 0], [3.5, 2]);
  // Neutral floor bounce
  addPanel(0x1f2937, 0.7, [0, -3.5, 0], [-Math.PI / 2, 0, 0], [14, 14]);

  panelGeo.dispose();
  return env;
}

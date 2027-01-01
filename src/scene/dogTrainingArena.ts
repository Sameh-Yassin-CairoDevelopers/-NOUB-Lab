import * as THREE from 'three';

export interface DogTrainingArenaHandle {
  group: THREE.Group;
  setFloorY: (y: number) => void;
  setLaneSide: (side: 1 | -1) => void;
  setState: (laneActive: boolean, hurdleActive: boolean) => void;
  update: (dt: number) => void;
}

function createTurfRunnerTexture(
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Rich muted tactical K9 turf-slate matte lane
  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0, '#10211c');
  bg.addColorStop(0.5, '#152b24');
  bg.addColorStop(1, '#10211c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Fine anti-slip turf speckle
  let seed = 3137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(60, 120, 88, 0.22)' : 'rgba(10, 22, 18, 0.28)';
    ctx.fillRect(x, y, 2, 3);
  }

  // Side lane perimeter stripes in signature NOUB LAB amber-gold
  ctx.fillStyle = '#FFD000';
  ctx.fillRect(14, 16, 12, h - 32);
  ctx.fillRect(w - 26, 16, 12, h - 32);

  // Center directional chevrons for obedience & hurdle run
  ctx.strokeStyle = 'rgba(255, 208, 0, 0.36)';
  ctx.lineWidth = 6;
  for (let y = 140; y < h - 120; y += 150) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 42, y + 26);
    ctx.lineTo(w * 0.5, y);
    ctx.lineTo(w * 0.5 + 42, y + 26);
    ctx.stroke();
  }

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHurdleBarTexture(
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#FFD000' : '#111827';
    ctx.fillRect(i * sw, 0, sw, c.height);
  }
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Unfolds a sleek K9 agility training lane and retractable pro hurdle gate
 * cleanly beneath the active trainer + German Shepherd during dog training drills.
 */
export function buildDogTrainingArena(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T,
): DogTrainingArenaHandle {
  const group = new THREE.Group();
  group.name = 'k9_training_arena';
  group.visible = false;

  const laneMat = track(
    new THREE.MeshStandardMaterial({
      map: createTurfRunnerTexture(maxAnisotropy, track),
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const lane = new THREE.Mesh(track(new THREE.PlaneGeometry(1.45, 3.85)), laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0.34, 0.004, 1.38);
  lane.receiveShadow = !isSoftwareGl;
  group.add(lane);

  // Sleek collapsible Pro Agility Hurdle positioned cleanly on the dog lane at z = 1.65m
  const hurdleGroup = new THREE.Group();
  hurdleGroup.name = 'k9_agility_hurdle';
  hurdleGroup.position.set(0.58, 0, 1.65);

  const uprightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.38,
      metalness: 0.55,
    }),
  );
  const footMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe5b84b,
      roughness: 0.34,
      metalness: 0.72,
    }),
  );

  for (const sx of [-0.42, 0.42]) {
    const baseFoot = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.028, 0.34)), footMat);
    baseFoot.position.set(sx, 0.014, 0);
    baseFoot.castShadow = !isSoftwareGl;
    hurdleGroup.add(baseFoot);

    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.019, 0.021, 0.62, 16)), uprightMat);
    post.position.set(sx, 0.32, 0);
    post.castShadow = !isSoftwareGl;
    hurdleGroup.add(post);

    const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 12, 10)), footMat);
    cap.position.set(sx, 0.635, 0);
    hurdleGroup.add(cap);
  }

  const barMat = track(
    new THREE.MeshPhysicalMaterial({
      map: createHurdleBarTexture(maxAnisotropy, track),
      roughness: 0.32,
      metalness: 0.1,
      clearcoat: 0.6,
    }),
  );
  const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 18)), barMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.46, 0);
  bar.castShadow = !isSoftwareGl;
  hurdleGroup.add(bar);

  group.add(hurdleGroup);

  let wantLane = false;
  let wantHurdle = false;
  let laneScale = 0.001;
  let hurdleScale = 0.001;

  const setFloorY = (y: number) => {
    group.position.y = y;
  };

  const setLaneSide = (side: 1 | -1) => {
    lane.position.x = side * 0.34;
    hurdleGroup.position.x = side * 0.58;
  };

  const setState = (laneActive: boolean, hurdleActive: boolean) => {
    wantLane = laneActive;
    wantHurdle = hurdleActive;
    if (laneActive) group.visible = true;
  };

  const update = (dt: number) => {
    const tLane = wantLane ? 1 : 0;
    const tHurdle = wantHurdle ? 1 : 0;
    laneScale = THREE.MathUtils.damp(laneScale, tLane, 9.5, dt);
    hurdleScale = THREE.MathUtils.damp(hurdleScale, tHurdle, 10.5, dt);

    if (!wantLane && laneScale < 0.02) {
      group.visible = false;
      return;
    }

    lane.scale.set(1, Math.max(0.01, laneScale), 1);
    hurdleGroup.visible = hurdleScale > 0.025;
    hurdleGroup.scale.setScalar(Math.max(0.01, hurdleScale));
  };

  return { group, setFloorY, setLaneSide, setState, update };
}

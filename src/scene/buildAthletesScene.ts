import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createContactShadowTexture, createLabGridTexture } from '../engine/textures';
import {
  AthleteDesignMeta,
  AthleteId,
  GenderGroup,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from '../types/sports';
import { getAthletesByGender, getAthleteSlotTransform } from '../sports/athleteCatalog';
import { applyYellowTracksuitToAthlete, normalizeAthleteRoot } from './yellowTracksuitMaterial';
import { createMixamoWorkoutPlayer, MixamoWorkoutPlayer } from './mixamoWorkoutPlayer';

export interface AthletesSceneOptions {
  gender: GenderGroup;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  initialBgHex: string;
  onProgress?: (pct: number) => void;
  onFirstModelReady?: () => void;
  onReady?: () => void;
  onError?: (msg: string) => void;
}

interface LoadedAthleteSlot {
  meta: AthleteDesignMeta;
  slotGroup: THREE.Group;
  modelRoot: THREE.Object3D;
  player: MixamoWorkoutPlayer;
  pedestalDiscMat: THREE.MeshStandardMaterial;
  pedestalRingMat: THREE.MeshStandardMaterial;
}

export interface AthletesSceneHandle {
  group: THREE.Group;
  pickTargets: THREE.Object3D[];
  update: (
    dt: number,
    elapsed: number,
    viewSelection: ViewSelection,
    workoutId: WorkoutId | null,
    workoutPlaying: boolean,
    workoutVersion: number,
    workoutSpeed: number,
  ) => {
    status: WorkoutStatus;
    followZ: number;
  };
  applyTheme: (bgHex: string, isDark: boolean) => void;
  dispose: () => void;
}

/**
 * Generates a crisp numbered plaque texture (`#01`..`#10`) anchored to the front lip of each pedestal.
 */
function createPlaqueTexture(
  id: string,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091522';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = '#FACC15';
    ctx.font = '800 68px "IBM Plex Mono", "Cairo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${id}`, 128, 66);
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildNumberedPedestal(
  id: AthleteId,
  shadowTex: THREE.Texture,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T,
): {
  group: THREE.Group;
  discMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const discMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f2538,
      roughness: 0.46,
      metalness: 0.42,
    }),
  );
  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      roughness: 0.28,
      metalness: 0.86,
    }),
  );

  const disc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.35, 0.38, 0.036, 36)),
    discMat,
  );
  disc.position.y = -0.019;
  disc.receiveShadow = !isSoftwareGl;
  group.add(disc);

  const rim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.354, 0.008, 10, 44)),
    ringMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.002;
  group.add(rim);

  const plaqueTex = createPlaqueTexture(id, maxAnisotropy, track);
  const plaqueMat = track(
    new THREE.MeshBasicMaterial({
      map: plaqueTex,
      toneMapped: false,
    }),
  );
  const plaque = new THREE.Mesh(track(new THREE.PlaneGeometry(0.24, 0.12)), plaqueMat);
  plaque.position.set(0, 0.003, 0.36);
  plaque.rotation.x = -Math.PI / 2.6;
  group.add(plaque);

  const contact = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.68, 0.68)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    ),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  group.add(contact);

  return { group, discMat, ringMat };
}

export function buildAthletesScene(options: AthletesSceneOptions): AthletesSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const pickTargets: THREE.Object3D[] = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const designs = getAthletesByGender(options.gender);

  // Wide matte studio runway floor spanning full 10-athlete crescent lineup
  const gridTex = track(createLabGridTexture(options.maxAnisotropy));
  gridTex.repeat.set(24, 24);
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(options.initialBgHex).multiplyScalar(0.95),
      map: gridTex,
      roughness: 0.86,
      metalness: 0.12,
    }),
  );
  const floorMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(38, 38)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.038;
  floorMesh.receiveShadow = !options.isSoftwareGl;
  group.add(floorMesh);

  const contactShadowTex = track(createContactShadowTexture());
  const slots = new Map<AthleteId, LoadedAthleteSlot>();

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  let disposed = false;
  let loadedCount = 0;
  let firstFired = false;
  let currentBgHex = options.initialBgHex;
  let currentIsDark = true;

  const loadOne = (meta: AthleteDesignMeta): Promise<void> =>
    new Promise((resolve) => {
      loader.load(
        meta.modelUrl,
        (gltf) => {
          if (disposed) {
            resolve();
            return;
          }

          const slotGroup = new THREE.Group();
          slotGroup.name = `athlete_slot_${meta.gender}_${meta.id}`;
          const initT = getAthleteSlotTransform(meta.id, 'all', options.gender);
          slotGroup.position.set(initT.x, 0, initT.z);
          slotGroup.rotation.y = initT.yaw;

          const modelRoot = gltf.scene;
          const landmarks = normalizeAthleteRoot(modelRoot, meta, options.isSoftwareGl);
          applyYellowTracksuitToAthlete(modelRoot, meta, landmarks, track);

          modelRoot.traverse((obj) => {
            obj.userData.athleteId = meta.id;
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              track(m.geometry);
            }
          });

          const hitProxy = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.28, 0.28, landmarks.height, 12)),
            track(
              new THREE.MeshBasicMaterial({
                transparent: true,
                opacity: 0,
                depthWrite: false,
              }),
            ),
          );
          hitProxy.position.y = landmarks.height * 0.5;
          hitProxy.userData.athleteId = meta.id;
          slotGroup.add(hitProxy);
          pickTargets.push(hitProxy);

          const player = createMixamoWorkoutPlayer(
            modelRoot,
            meta.family,
            meta.gender,
            gltf.animations,
            track,
          );
          slotGroup.add(modelRoot);
          slotGroup.add(player.propsGroup);

          const ped = buildNumberedPedestal(
            meta.id,
            contactShadowTex,
            options.maxAnisotropy,
            options.isSoftwareGl,
            track,
          );
          const bgCol = new THREE.Color(currentBgHex);
          ped.discMat.color.copy(bgCol).lerp(new THREE.Color(0xffffff), currentIsDark ? 0.14 : 0.09);
          ped.ringMat.color.set(currentIsDark ? 0xe5b94c : 0xd9a441);

          slotGroup.add(ped.group);
          group.add(slotGroup);

          slots.set(meta.id, {
            meta,
            slotGroup,
            modelRoot,
            player,
            pedestalDiscMat: ped.discMat,
            pedestalRingMat: ped.ringMat,
          });

          loadedCount += 1;
          options.onProgress?.(Math.round((loadedCount / designs.length) * 100));
          if (!firstFired) {
            firstFired = true;
            options.onFirstModelReady?.();
          }
          resolve();
        },
        undefined,
        (err) => {
          console.error(`Failed loading athlete ${meta.gender} ${meta.id}:`, err);
          loadedCount += 1;
          options.onProgress?.(Math.round((loadedCount / designs.length) * 100));
          resolve();
        },
      );
    });

  // Progressive staggered loader (batches of 3 so screen stays silky smooth while all 10 appear)
  (async () => {
    try {
      const queue = [...designs];
      const workerCount = 3;
      const runWorker = async () => {
        while (queue.length > 0 && !disposed) {
          const next = queue.shift();
          if (next) await loadOne(next);
        }
      };
      await Promise.all(Array.from({ length: workerCount }, runWorker));
      if (!disposed) {
        if (slots.size === 0) {
          options.onError?.('Could not load any 3D athlete models');
        } else {
          options.onProgress?.(100);
          options.onReady?.();
        }
      }
    } catch (err) {
      if (!disposed) {
        options.onError?.(err instanceof Error ? err.message : 'Failed loading models');
      }
    }
  })();

  const idleStatus: WorkoutStatus = {
    active: false,
    finished: false,
    time: 0,
    duration: 1,
    repCount: 0,
    phaseKey: 'idle',
  };

  const update = (
    dt: number,
    elapsed: number,
    viewSelection: ViewSelection,
    workoutId: WorkoutId | null,
    workoutPlaying: boolean,
    workoutVersion: number,
    workoutSpeed: number,
  ) => {
    let primaryStatus: WorkoutStatus = idleStatus;
    let followZ = 0;

    for (const meta of designs) {
      const slot = slots.get(meta.id);
      if (!slot) continue;

      const t = getAthleteSlotTransform(meta.id, viewSelection, options.gender);
      slot.slotGroup.visible = t.visible;

      if (!t.visible) {
        if (workoutId) {
          slot.player.update(0, elapsed, null, false, workoutVersion, meta.index * 0.43);
        }
        continue;
      }

      slot.slotGroup.position.x = THREE.MathUtils.damp(slot.slotGroup.position.x, t.x, 8, dt);
      slot.slotGroup.position.z = THREE.MathUtils.damp(slot.slotGroup.position.z, t.z, 8, dt);
      slot.slotGroup.rotation.y = THREE.MathUtils.damp(slot.slotGroup.rotation.y, t.yaw, 8, dt);

      const scaledDt = dt * workoutSpeed;
      const wRes = slot.player.update(
        scaledDt,
        elapsed,
        workoutId,
        workoutPlaying,
        workoutVersion,
        meta.index * 0.47,
      );

      if (viewSelection === meta.id || (viewSelection === 'all' && meta.index === 0)) {
        primaryStatus = wRes.status;
        followZ = wRes.followZ;
      }
    }

    return { status: primaryStatus, followZ };
  };

  const applyTheme = (bgHex: string, isDark: boolean) => {
    currentBgHex = bgHex;
    currentIsDark = isDark;
    const bgCol = new THREE.Color(bgHex);
    floorMat.color.copy(bgCol).multiplyScalar(isDark ? 1.15 : 0.98);
    const pedColor = new THREE.Color(bgHex).lerp(new THREE.Color(0xffffff), isDark ? 0.14 : 0.09);
    const rimColor = new THREE.Color(isDark ? 0xe5b94c : 0xd9a441);
    for (const slot of slots.values()) {
      slot.pedestalDiscMat.color.copy(pedColor);
      slot.pedestalRingMat.color.copy(rimColor);
    }
  };

  const dispose = () => {
    disposed = true;
    for (const slot of slots.values()) {
      slot.player.dispose();
    }
    slots.clear();
    for (const item of disposables) {
      try {
        item.dispose();
      } catch {
        // ignore double dispose
      }
    }
  };

  return { group, pickTargets, update, applyTheme, dispose };
}

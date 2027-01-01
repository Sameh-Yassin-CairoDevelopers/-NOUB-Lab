import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createContactShadowTexture, createLabGridTexture } from '../engine/textures';
import { assetUrl } from '../utils/assetUrl';
import {
  AthleteDesignMeta,
  AthleteId,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from '../types/sports';
import {
  ATHLETE_DESIGNS,
  getAthleteSlotTransform,
  getDogHeelRestOffset,
} from '../sports/athleteCatalog';
import {
  applyNaturalAthleteMaterials,
  normalizeAthleteRoot,
} from './yellowTracksuitMaterial';
import { createMixamoWorkoutPlayer, MixamoWorkoutPlayer } from './mixamoWorkoutPlayer';
import { buildKarateTrainingArena } from './karateArenaAndKatas';
import { getKataById, isKataId } from '../sports/kataCatalog';
import { getDogDrillById, isDogDrillId } from '../sports/dogTrainingCatalog';
import {
  createGermanShepherdController,
  DogActivityMode,
  GermanShepherdController,
} from './germanShepherdRig';
import { buildDogTrainingArena, DogTrainingArenaHandle } from './dogTrainingArena';
import { buildDogKennels } from './dogKennels';

export interface AthletesSceneOptions {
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
  pedestalGroup: THREE.Group;
  pedestalDiscMat: THREE.MeshStandardMaterial;
  pedestalRingMat: THREE.MeshStandardMaterial;
  morphMeshes: THREE.SkinnedMesh[];
  dog: GermanShepherdController | null;
  dogShadow: THREE.Mesh | null;
  dogArena: DogTrainingArenaHandle;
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
    dogsInKennel: boolean,
  ) => {
    status: WorkoutStatus;
    followZ: number;
  };
  applyTheme: (bgHex: string, isDark: boolean) => void;
  dispose: () => void;
}

/**
 * Generates a crisp numbered plaque texture (`#01`..`#02`) anchored to the front lip of each pedestal.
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

    ctx.strokeStyle = '#FFD000';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = '#FFD000';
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
    track(new THREE.CylinderGeometry(0.40, 0.43, 0.036, 40)),
    discMat,
  );
  disc.position.y = -0.019;
  disc.receiveShadow = !isSoftwareGl;
  group.add(disc);

  const rim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.404, 0.0085, 10, 48)),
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
  const plaque = new THREE.Mesh(track(new THREE.PlaneGeometry(0.25, 0.125)), plaqueMat);
  plaque.position.set(0, 0.004, 0.41);
  plaque.rotation.x = -Math.PI / 2.6;
  group.add(plaque);

  const contact = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.76, 0.76)),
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

  const designs = ATHLETE_DESIGNS;

  // Wide matte studio floor spanning the 4-character K9 & Athletics stage
  const gridTex = track(createLabGridTexture(options.maxAnisotropy));
  gridTex.repeat.set(22, 22);
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(options.initialBgHex).multiplyScalar(0.95),
      map: gridTex,
      roughness: 0.86,
      metalness: 0.12,
    }),
  );
  const floorMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(34, 34)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.038;
  floorMesh.receiveShadow = !options.isSoftwareGl;
  group.add(floorMesh);

  const contactShadowTex = track(createContactShadowTexture());
  const slots = new Map<AthleteId, LoadedAthleteSlot>();

  // Kenji's Crimson-Red & Royal-Blue Karate Tatami Square (unfolds automatically whenever a kata plays!)
  const karateArena = buildKarateTrainingArena(
    options.maxAnisotropy,
    options.isSoftwareGl,
    track,
  );
  karateArena.setFloorY(-0.02);
  group.add(karateArena.group);

  // Paired architectural German Shepherd kennels along the back edge of the arena (Dismiss & Recall!)
  const dogKennels = buildDogKennels(
    options.maxAnisotropy,
    options.isSoftwareGl,
    contactShadowTex,
    track,
  );
  group.add(dogKennels.group);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  let disposed = false;
  let loadedCount = 0;
  let firstFired = false;
  let currentBgHex = options.initialBgHex;
  let currentIsDark = true;
  const totalAssets = designs.length + 1;

  const bumpProgress = () => {
    loadedCount += 1;
    options.onProgress?.(Math.min(99, Math.round((loadedCount / totalAssets) * 100)));
  };

  const loadDogBase = (): Promise<GLTF | null> =>
    new Promise((resolve) => {
      loader.load(
        assetUrl('models/dogs/gsd_base.glb'),
        (gltf) => {
          bumpProgress();
          resolve(disposed ? null : gltf);
        },
        undefined,
        (err) => {
          console.error('Failed loading German Shepherd base model:', err);
          bumpProgress();
          resolve(null);
        },
      );
    });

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
          slotGroup.name = `athlete_slot_${meta.id}_${meta.nameEn.toLowerCase()}`;
          const initT = getAthleteSlotTransform(meta.id, 'all');
          slotGroup.position.set(initT.x, 0, initT.z);
          slotGroup.rotation.y = initT.yaw;

          const modelRoot = gltf.scene;
          const landmarks = normalizeAthleteRoot(modelRoot, meta, options.isSoftwareGl);
          applyNaturalAthleteMaterials(modelRoot, meta, track);

          const morphMeshes: THREE.SkinnedMesh[] = [];
          modelRoot.traverse((obj) => {
            obj.userData.athleteId = meta.id;
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              track(m.geometry);
              const sm = m as THREE.SkinnedMesh;
              if (sm.morphTargetDictionary && sm.morphTargetInfluences) {
                morphMeshes.push(sm);
              }
            }
          });

          const hitProxy = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.32, 0.32, landmarks.height, 12)),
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
            meta.sex,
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

          const dogArena = buildDogTrainingArena(
            options.maxAnisotropy,
            options.isSoftwareGl,
            track,
          );
          dogArena.setFloorY(-0.02);
          slotGroup.add(dogArena.group);

          group.add(slotGroup);

          slots.set(meta.id, {
            meta,
            slotGroup,
            modelRoot,
            player,
            pedestalGroup: ped.group,
            pedestalDiscMat: ped.discMat,
            pedestalRingMat: ped.ringMat,
            morphMeshes,
            dog: null,
            dogShadow: null,
            dogArena,
          });

          bumpProgress();
          if (!firstFired) {
            firstFired = true;
            options.onFirstModelReady?.();
          }
          resolve();
        },
        undefined,
        (err) => {
          console.error(`Failed loading athlete ${meta.id} (${meta.nameEn}):`, err);
          bumpProgress();
          resolve();
        },
      );
    });

  // Load Kenji, Maya, and the German Shepherd rig concurrently for crisp fast startup
  (async () => {
    try {
      const [dogBaseGltf] = await Promise.all([loadDogBase(), ...designs.map((meta) => loadOne(meta))]);
      if (disposed) return;

      // Instantiate Max (Short-Haired) & Luna (Long-Haired) inside their respective trainer slots
      if (dogBaseGltf) {
        for (const meta of designs) {
          const slot = slots.get(meta.id);
          if (!slot) continue;

          const dogCtrl = createGermanShepherdController(
            dogBaseGltf.scene,
            dogBaseGltf.animations,
            {
              id: meta.dogId,
              nameAr: meta.dogNameAr,
              nameEn: meta.dogNameEn,
              coatType: meta.dogCoatType,
              shoulderHeightM: meta.dogShoulderHeightM,
              maxAnisotropy: options.maxAnisotropy,
              isSoftwareGl: options.isSoftwareGl,
            },
            track,
          );

          const restOffset = getDogHeelRestOffset(meta.id, 'all');
          dogCtrl.root.position.set(restOffset.x, 0, restOffset.z);
          dogCtrl.root.rotation.y = restOffset.yaw;

          // Clickable proxy on the German Shepherd so tapping Max selects Kenji+Max and tapping Luna selects Maya+Luna
          const dogHit = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.28, 0.28, meta.dogShoulderHeightM * 1.4, 10)),
            track(
              new THREE.MeshBasicMaterial({
                transparent: true,
                opacity: 0,
                depthWrite: false,
              }),
            ),
          );
          dogHit.position.y = meta.dogShoulderHeightM * 0.7;
          dogHit.userData.athleteId = meta.id;
          dogCtrl.root.add(dogHit);
          pickTargets.push(dogHit);

          // Grounded soft contact shadow under the dog that shrinks gracefully during hurdle leaps
          const dogShadow = new THREE.Mesh(
            track(new THREE.PlaneGeometry(0.68, 0.96)),
            track(
              new THREE.MeshBasicMaterial({
                map: contactShadowTex,
                transparent: true,
                opacity: 0.44,
                depthWrite: false,
              }),
            ),
          );
          dogShadow.rotation.x = -Math.PI / 2;
          dogShadow.position.set(restOffset.x, -0.016, restOffset.z);
          slot.slotGroup.add(dogShadow);
          slot.slotGroup.add(dogCtrl.root);

          slot.dog = dogCtrl;
          slot.dogShadow = dogShadow;
        }
      }

      if (slots.size === 0) {
        options.onError?.('Could not load any 3D athlete models');
      } else {
        options.onProgress?.(100);
        options.onReady?.();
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

  const _thrLocal = new THREE.Vector3();
  const _insLocal = new THREE.Vector3();

  const update = (
    dt: number,
    elapsed: number,
    viewSelection: ViewSelection,
    workoutId: WorkoutId | null,
    workoutPlaying: boolean,
    workoutVersion: number,
    workoutSpeed: number,
    dogsInKennel: boolean,
  ) => {
    let primaryStatus: WorkoutStatus = idleStatus;
    let followZ = 0;

    // Show Kenji's crimson-red karate tatami square whenever any of the 10 katas is active
    const isKata = isKataId(workoutId);
    const isDogDrill = isDogDrillId(workoutId);
    const activeKata = isKata ? getKataById(workoutId) : undefined;
    const activeDogDrill = isDogDrill ? getDogDrillById(workoutId) : undefined;
    const kenjiVisible = viewSelection === '01' || viewSelection === 'all';
    karateArena.setActive(Boolean(isKata && kenjiVisible), activeKata);
    const kenjiSlot = slots.get('01');
    if (kenjiSlot) {
      karateArena.group.position.x = kenjiSlot.slotGroup.position.x;
      karateArena.group.rotation.y = kenjiSlot.slotGroup.rotation.y;
    }
    karateArena.update(dt);

    for (const meta of designs) {
      const slot = slots.get(meta.id);
      if (!slot) continue;

      const t = getAthleteSlotTransform(meta.id, viewSelection);
      slot.slotGroup.visible = t.visible;

      if (!t.visible) {
        if (workoutId) {
          slot.player.update(0, elapsed, null, false, workoutVersion, meta.index * 0.43);
        }
        slot.dogArena.setState(false, false);
        continue;
      }

      // Drive Maya's (#02) warm radiant smile & gentle natural blinking using real ARKit morph targets
      if (meta.id === '02' && slot.morphMeshes.length > 0) {
        const blinkCycle = elapsed % 4.4;
        const blinkAmt =
          blinkCycle > 4.22 ? Math.sin(((blinkCycle - 4.22) / 0.18) * Math.PI) : 0;
        const smilePulse = 0.72 + Math.sin(elapsed * 0.85) * 0.06;
        for (const sm of slot.morphMeshes) {
          const dict = sm.morphTargetDictionary!;
          const inf = sm.morphTargetInfluences!;
          const setShape = (name: string, val: number) => {
            const idx = dict[name];
            if (idx !== undefined) inf[idx] = val;
          };
          setShape('AK_44_MouthSmileLeft', smilePulse);
          setShape('AK_45_MouthSmileRight', smilePulse);
          setShape('AK_07_CheekSquintLeft', 0.36);
          setShape('AK_08_CheekSquintRight', 0.36);
          setShape('AK_28_MouthDimpleLeft', 0.24);
          setShape('AK_29_MouthDimpleRight', 0.24);
          setShape('AK_09_EyeBlinkLeft', blinkAmt);
          setShape('AK_10_EyeBlinkRight', blinkAmt);
        }
      }

      slot.slotGroup.position.x = THREE.MathUtils.damp(slot.slotGroup.position.x, t.x, 8, dt);
      slot.slotGroup.position.z = THREE.MathUtils.damp(slot.slotGroup.position.z, t.z, 8, dt);
      slot.slotGroup.rotation.y = THREE.MathUtils.damp(slot.slotGroup.rotation.y, t.yaw, 8, dt);

      // Karate katas are performed exclusively by Kenji (#01); Dog Drills & Gym Workouts run identically on both trainers!
      const effectiveWorkoutId = isKata && meta.id !== '01' ? null : workoutId;
      const scaledDt = dt * workoutSpeed;
      const wRes = slot.player.update(
        scaledDt,
        elapsed,
        effectiveWorkoutId,
        workoutPlaying,
        workoutVersion,
        meta.index * 0.47,
      );

      // Coordinate companion 9-month German Shepherd (Max for Kenji, Luna for Maya) & K9 agility turf
      const restDog = getDogHeelRestOffset(meta.id, viewSelection);
      slot.dogArena.setFloorY(-0.02);
      slot.dogArena.setLaneSide(restDog.x >= 0 ? 1 : -1);
      slot.dogArena.setState(isDogDrill, workoutId === 'dog_agility_jump');
      slot.dogArena.update(dt);

      if (slot.dog) {
        slot.slotGroup.updateMatrixWorld(true);
        const wp = dogKennels.getKennelWaypointsWorld(meta.dogId);
        _thrLocal.copy(wp.threshold);
        _insLocal.copy(wp.inside);
        slot.slotGroup.worldToLocal(_thrLocal);
        slot.slotGroup.worldToLocal(_insLocal);
        _thrLocal.y = 0;
        _insLocal.y = 0;

        let dogMode: DogActivityMode = {
          type: 'idle',
          attentive: Boolean(workoutId && !isDogDrill),
          wagSpeed: workoutId ? 3.8 : 2.7,
        };
        if (isDogDrill && activeDogDrill && !dogsInKennel) {
          dogMode = {
            type: 'drill',
            drillId: activeDogDrill.id,
            time: wRes.status.time,
            duration: activeDogDrill.duration,
            trainerZ: wRes.followZ,
            trainerX: 0,
            restingOffset: restDog,
          };
        }

        const effectiveDogDt =
          isDogDrill && !dogsInKennel && slot.dog.getKennelPhase() === 'yard'
            ? workoutPlaying
              ? scaledDt
              : 0
            : dt;

        slot.dog.update(effectiveDogDt, elapsed, dogMode, restDog, {
          goal: dogsInKennel ? 'kennel' : 'yard',
          thresholdLocal: _thrLocal,
          insideLocal: _insLocal,
          facingYaw: wp.facingYaw - slot.slotGroup.rotation.y,
        });

        if (slot.dogShadow) {
          slot.dogShadow.position.x = slot.dog.root.position.x;
          slot.dogShadow.position.z = slot.dog.root.position.z;
          const airScale = THREE.MathUtils.clamp(1 - slot.dog.root.position.y * 0.55, 0.45, 1);
          slot.dogShadow.scale.setScalar(airScale);
          (slot.dogShadow.material as THREE.MeshBasicMaterial).opacity = 0.44 * airScale;
        }
      }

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
      slot.dog?.dispose();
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

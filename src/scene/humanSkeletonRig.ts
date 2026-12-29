import * as THREE from 'three';

export const BONE_INDEX = {
  Hips: 0,
  Spine: 1,
  Chest: 2,
  Neck: 3,
  Head: 4,
  LeftShoulder: 5,
  LeftForeArm: 6,
  LeftHand: 7,
  LeftHandTip: 8,
  RightShoulder: 9,
  RightForeArm: 10,
  RightHand: 11,
  RightHandTip: 12,
  LeftUpLeg: 13,
  LeftLeg: 14,
  LeftFoot: 15,
  LeftToeBase: 16,
  RightUpLeg: 17,
  RightLeg: 18,
  RightFoot: 19,
  RightToeBase: 20,
} as const;

export type BoneName = keyof typeof BONE_INDEX;
export const BONE_COUNT = 21;

export interface BodyJointPositions {
  Hips: THREE.Vector3;
  Spine: THREE.Vector3;
  Chest: THREE.Vector3;
  Neck: THREE.Vector3;
  Head: THREE.Vector3;
  LeftShoulder: THREE.Vector3;
  LeftForeArm: THREE.Vector3;
  LeftHand: THREE.Vector3;
  LeftHandTip: THREE.Vector3;
  RightShoulder: THREE.Vector3;
  RightForeArm: THREE.Vector3;
  RightHand: THREE.Vector3;
  RightHandTip: THREE.Vector3;
  LeftUpLeg: THREE.Vector3;
  LeftLeg: THREE.Vector3;
  LeftFoot: THREE.Vector3;
  LeftToeBase: THREE.Vector3;
  RightUpLeg: THREE.Vector3;
  RightLeg: THREE.Vector3;
  RightFoot: THREE.Vector3;
  RightToeBase: THREE.Vector3;
}

export interface AnatomicalSkeletonRig {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<BoneName, THREE.Bone>;
  skeleton: THREE.Skeleton;
  joints: BodyJointPositions;
  restHipsPos: THREE.Vector3;
  isFemale: boolean;
}

function getJointLandmarks(isFemale: boolean): BodyJointPositions {
  if (!isFemale) {
    // Exact CT landmarks measured from /models/skeleton.glb & /models/muscles.glb
    return {
      Hips: new THREE.Vector3(0.0, 0.90, -0.025),
      Spine: new THREE.Vector3(0.0, 1.03, -0.025),
      Chest: new THREE.Vector3(0.0, 1.24, -0.02),
      Neck: new THREE.Vector3(0.0, 1.44, -0.015),
      Head: new THREE.Vector3(0.0, 1.52, 0.0),

      LeftShoulder: new THREE.Vector3(0.165, 1.385, -0.022),
      LeftForeArm: new THREE.Vector3(0.218, 1.115, -0.025),
      LeftHand: new THREE.Vector3(0.272, 0.885, 0.022),
      LeftHandTip: new THREE.Vector3(0.285, 0.822, 0.042),

      RightShoulder: new THREE.Vector3(-0.165, 1.385, -0.022),
      RightForeArm: new THREE.Vector3(-0.218, 1.115, -0.025),
      RightHand: new THREE.Vector3(-0.272, 0.885, 0.022),
      RightHandTip: new THREE.Vector3(-0.285, 0.822, 0.042),

      LeftUpLeg: new THREE.Vector3(0.095, 0.875, -0.018),
      LeftLeg: new THREE.Vector3(0.092, 0.452, -0.02),
      LeftFoot: new THREE.Vector3(0.095, 0.072, -0.024),
      LeftToeBase: new THREE.Vector3(0.095, 0.014, 0.088),

      RightUpLeg: new THREE.Vector3(-0.095, 0.875, -0.018),
      RightLeg: new THREE.Vector3(-0.092, 0.452, -0.02),
      RightFoot: new THREE.Vector3(-0.095, 0.072, -0.024),
      RightToeBase: new THREE.Vector3(-0.095, 0.014, 0.088),
    };
  }

  // Exact CT landmarks measured from /models/female/skeleton.glb & /models/female/muscles.glb
  return {
    Hips: new THREE.Vector3(0.004, 0.84, -0.025),
    Spine: new THREE.Vector3(0.004, 0.97, -0.03),
    Chest: new THREE.Vector3(0.005, 1.19, -0.045),
    Neck: new THREE.Vector3(0.006, 1.39, -0.042),
    Head: new THREE.Vector3(0.007, 1.47, -0.015),

    LeftShoulder: new THREE.Vector3(0.147, 1.355, -0.058),
    LeftForeArm: new THREE.Vector3(0.196, 1.094, -0.054),
    LeftHand: new THREE.Vector3(0.250, 0.865, -0.01),
    LeftHandTip: new THREE.Vector3(0.260, 0.805, 0.01),

    RightShoulder: new THREE.Vector3(-0.137, 1.35, -0.066),
    RightForeArm: new THREE.Vector3(-0.194, 1.09, -0.066),
    RightHand: new THREE.Vector3(-0.247, 0.865, -0.02),
    RightHandTip: new THREE.Vector3(-0.258, 0.805, 0.0),

    LeftUpLeg: new THREE.Vector3(0.088, 0.81, -0.015),
    LeftLeg: new THREE.Vector3(0.098, 0.418, -0.015),
    LeftFoot: new THREE.Vector3(0.114, 0.075, -0.012),
    LeftToeBase: new THREE.Vector3(0.114, 0.014, 0.085),

    RightUpLeg: new THREE.Vector3(-0.083, 0.81, -0.018),
    RightLeg: new THREE.Vector3(-0.094, 0.415, -0.02),
    RightFoot: new THREE.Vector3(-0.110, 0.072, -0.02),
    RightToeBase: new THREE.Vector3(-0.110, 0.014, 0.082),
  };
}

export function buildAnatomicalSkeleton(isFemale: boolean): AnatomicalSkeletonRig {
  const joints = getJointLandmarks(isFemale);
  const bones: THREE.Bone[] = new Array(BONE_COUNT);
  const byName = {} as Record<BoneName, THREE.Bone>;

  const makeBone = (name: BoneName, parent: THREE.Bone | null): THREE.Bone => {
    const bone = new THREE.Bone();
    bone.name = name;
    const p = joints[name];
    if (parent) {
      const parentWorld = joints[parent.name as BoneName];
      bone.position.copy(p).sub(parentWorld);
      parent.add(bone);
    } else {
      bone.position.copy(p);
    }
    bones[BONE_INDEX[name]] = bone;
    byName[name] = bone;
    return bone;
  };

  const Hips = makeBone('Hips', null);
  const Spine = makeBone('Spine', Hips);
  const Chest = makeBone('Chest', Spine);
  const Neck = makeBone('Neck', Chest);
  makeBone('Head', Neck);

  const LeftShoulder = makeBone('LeftShoulder', Chest);
  const LeftForeArm = makeBone('LeftForeArm', LeftShoulder);
  const LeftHand = makeBone('LeftHand', LeftForeArm);
  makeBone('LeftHandTip', LeftHand);

  const RightShoulder = makeBone('RightShoulder', Chest);
  const RightForeArm = makeBone('RightForeArm', RightShoulder);
  const RightHand = makeBone('RightHand', RightForeArm);
  makeBone('RightHandTip', RightHand);

  const LeftUpLeg = makeBone('LeftUpLeg', Hips);
  const LeftLeg = makeBone('LeftLeg', LeftUpLeg);
  const LeftFoot = makeBone('LeftFoot', LeftLeg);
  makeBone('LeftToeBase', LeftFoot);

  const RightUpLeg = makeBone('RightUpLeg', Hips);
  const RightLeg = makeBone('RightLeg', RightUpLeg);
  const RightFoot = makeBone('RightFoot', RightLeg);
  makeBone('RightToeBase', RightFoot);

  Hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();
  return {
    rootBone: Hips,
    bones,
    byName,
    skeleton,
    joints,
    restHipsPos: joints.Hips.clone(),
    isFemale,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Lateral separation boundary separating torso/hips/thighs from upper-arm/forearm/hand in A-pose.
 */
function armSplitX(y: number, isFemale: boolean): number {
  const hf = isFemale ? 0.96 : 1.0;
  const yn = y / hf;
  if (yn <= 1.04) return 0.178;
  if (yn >= 1.38) return 0.142;
  const t = (yn - 1.04) / (1.38 - 1.04);
  return 0.178 + (0.142 - 0.178) * t;
}

const _vPos = new THREE.Vector3();

/**
 * Computes smooth anatomical linear-blend skinning weights (4 bone influences per vertex)
 * across any CT-derived human GLB mesh, preventing thigh<->hand bleed and pinching at joints.
 */
export function skinGeometryToBodySkeleton(
  geo: THREE.BufferGeometry,
  meshMatrixToBodyM: THREE.Matrix4,
  joints: BodyJointPositions,
  isFemale: boolean,
  partBoxes?: Record<string, number[]>,
) {
  const posAttr = geo.attributes.position;
  const partAttr = geo.attributes._part;
  if (!posAttr) return;

  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const spineY = joints.Spine.y;
  const chestY = joints.Chest.y;
  const neckY = joints.Neck.y;
  const headY = joints.Head.y;
  const hipY = joints.Hips.y;
  const kneeY = (joints.LeftLeg.y + joints.RightLeg.y) * 0.5;
  const ankleY = (joints.LeftFoot.y + joints.RightFoot.y) * 0.5;
  const elbowYL = joints.LeftForeArm.y;
  const elbowYR = joints.RightForeArm.y;
  const wristYL = joints.LeftHand.y;
  const wristYR = joints.RightHand.y;
  const toeZ = (joints.LeftToeBase.z + joints.RightToeBase.z) * 0.5;
  const midX = isFemale ? 0.004 : 0.0;

  const addInfluence = (
    vIdx: number,
    b0: number,
    w0: number,
    b1 = 0,
    w1 = 0,
    b2 = 0,
    w2 = 0,
    b3 = 0,
    w3 = 0,
  ) => {
    const sum = w0 + w1 + w2 + w3 || 1;
    const base = vIdx * 4;
    skinIndices[base] = b0;
    skinIndices[base + 1] = b1;
    skinIndices[base + 2] = b2;
    skinIndices[base + 3] = b3;
    skinWeights[base] = w0 / sum;
    skinWeights[base + 1] = w1 / sum;
    skinWeights[base + 2] = w2 / sum;
    skinWeights[base + 3] = w3 / sum;
  };

  for (let i = 0; i < count; i++) {
    _vPos.fromBufferAttribute(posAttr, i).applyMatrix4(meshMatrixToBodyM);
    const x = _vPos.x;
    const y = _vPos.y;
    const z = _vPos.z;
    const dx = x - midX;
    const absX = Math.abs(dx);

    // Check FMA part bounding box hint when available (strict arm vs thigh isolation!)
    let forcedChain: 'left_arm' | 'right_arm' | 'legs' | null = null;
    if (partBoxes && partAttr) {
      const pid = Math.round(partAttr.getX(i));
      const box = partBoxes[String(pid)];
      if (box) {
        const pcx = (box[0] + box[3]) * 0.5 - midX;
        const pcy = (box[1] + box[4]) * 0.5;
        const pMinX = Math.min(Math.abs(box[0] - midX), Math.abs(box[3] - midX));
        const pSplit = armSplitX(pcy, isFemale);
        if (pcy > 0.65 && pcy < 1.44 && Math.abs(pcx) > pSplit && pMinX > 0.115) {
          forcedChain = pcx > 0 ? 'left_arm' : 'right_arm';
        } else if (pcy < hipY + 0.04 && box[4] < hipY + 0.09 && box[3] - box[0] < 0.22 && pMinX < 0.16) {
          forcedChain = 'legs';
        }
      }
    }

    const split = armSplitX(y, isFemale);
    const isArmZone =
      forcedChain === 'left_arm' ||
      forcedChain === 'right_arm' ||
      (forcedChain !== 'legs' && y > 0.66 && y < 1.46 && absX > split - 0.028);

    if (isArmZone) {
      const isLeft = forcedChain === 'left_arm' || (forcedChain !== 'right_arm' && dx > 0);
      const bSh = isLeft ? BONE_INDEX.LeftShoulder : BONE_INDEX.RightShoulder;
      const bEl = isLeft ? BONE_INDEX.LeftForeArm : BONE_INDEX.RightForeArm;
      const bWr = isLeft ? BONE_INDEX.LeftHand : BONE_INDEX.RightHand;
      const elbY = isLeft ? elbowYL : elbowYR;
      const wrY = isLeft ? wristYL : wristYR;

      // Smooth shoulder-to-chest blend for pectoral / deltoid / latissimus bridge fibers
      const shoulderRatio =
        forcedChain === 'left_arm' || forcedChain === 'right_arm'
          ? 1.0
          : smoothstep(split - 0.028, split + 0.032, absX);

      // Compute elbow & wrist blend inside the arm
      const tElbow = smoothstep(elbY + 0.034, elbY - 0.034, y);
      const tWrist = smoothstep(wrY + 0.026, wrY - 0.026, y);

      if (tElbow <= 0.001) {
        addInfluence(i, bSh, shoulderRatio, BONE_INDEX.Chest, 1 - shoulderRatio);
      } else if (tElbow < 0.999) {
        const wArm = tElbow;
        const wUp = (1 - tElbow) * shoulderRatio;
        const wChest = (1 - tElbow) * (1 - shoulderRatio);
        addInfluence(i, bSh, wUp, bEl, wArm, BONE_INDEX.Chest, wChest);
      } else if (tWrist <= 0.001) {
        addInfluence(i, bEl, 1);
      } else {
        addInfluence(i, bEl, 1 - tWrist, bWr, tWrist);
      }
      continue;
    }

    // Lower body: Pelvis -> Thigh -> Shin -> Foot -> Toes
    if (y < hipY + 0.065) {
      const isLeftLeg = dx >= 0;
      const bUp = isLeftLeg ? BONE_INDEX.LeftUpLeg : BONE_INDEX.RightUpLeg;
      const bOppUp = isLeftLeg ? BONE_INDEX.RightUpLeg : BONE_INDEX.LeftUpLeg;
      const bLow = isLeftLeg ? BONE_INDEX.LeftLeg : BONE_INDEX.RightLeg;
      const bFoot = isLeftLeg ? BONE_INDEX.LeftFoot : BONE_INDEX.RightFoot;
      const bToe = isLeftLeg ? BONE_INDEX.LeftToeBase : BONE_INDEX.RightToeBase;

      const tHip = smoothstep(hipY + 0.055, hipY - 0.055, y);
      const tKnee = smoothstep(kneeY + 0.042, kneeY - 0.042, y);
      const tAnkle = smoothstep(ankleY + 0.028, ankleY - 0.024, y);
      const tToe = smoothstep(toeZ - 0.028, toeZ + 0.005, z) * smoothstep(ankleY + 0.025, ankleY - 0.02, y);

      if (tKnee <= 0.001) {
        // Pelvis/Upper thigh: cross-fade midline slightly so pelvic floor & glutes never tear
        const sideCross = smoothstep(-0.025, 0.025, Math.abs(dx));
        const wSelf = tHip * (0.5 + 0.5 * sideCross);
        const wOpp = tHip * (0.5 - 0.5 * sideCross);
        const wHips = 1 - tHip;
        addInfluence(i, bUp, wSelf, BONE_INDEX.Hips, wHips, bOppUp, wOpp);
      } else if (tKnee < 0.999) {
        addInfluence(i, bUp, 1 - tKnee, bLow, tKnee);
      } else if (tAnkle <= 0.001) {
        addInfluence(i, bLow, 1);
      } else if (tToe <= 0.001) {
        addInfluence(i, bLow, 1 - tAnkle, bFoot, tAnkle);
      } else {
        addInfluence(i, bFoot, 1 - tToe, bToe, tToe);
      }
      continue;
    }

    // Axial Trunk: Hips -> Spine -> Chest -> Neck -> Head
    const tSpine = smoothstep(spineY - 0.06, spineY + 0.06, y);
    const tChest = smoothstep(chestY - 0.075, chestY + 0.065, y);
    const tNeck = smoothstep(neckY - 0.04, neckY + 0.035, y);
    const tHead = smoothstep(headY - 0.035, headY + 0.035, y);

    if (tChest <= 0.001) {
      addInfluence(i, BONE_INDEX.Hips, 1 - tSpine, BONE_INDEX.Spine, tSpine);
    } else if (tNeck <= 0.001) {
      addInfluence(i, BONE_INDEX.Spine, 1 - tChest, BONE_INDEX.Chest, tChest);
    } else if (tHead <= 0.001) {
      addInfluence(i, BONE_INDEX.Chest, 1 - tNeck, BONE_INDEX.Neck, tNeck);
    } else {
      addInfluence(i, BONE_INDEX.Neck, 1 - tHead, BONE_INDEX.Head, tHead);
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

/**
 * Replaces static GLTF meshes with GPU-skinned THREE.SkinnedMesh instances bound to the shared Skeleton.
 */
export function convertGroupToSkinnedMeshes(
  gltfScene: THREE.Object3D,
  material: THREE.Material,
  castShadow: boolean,
  joints: BodyJointPositions,
  isFemale: boolean,
  sex: 'male' | 'female',
  collectMeshes?: THREE.Mesh[],
): THREE.SkinnedMesh[] {
  let partBoxes: Record<string, number[]> | undefined;
  gltfScene.traverse((obj) => {
    const hb = obj.userData?.humanBody;
    if (!partBoxes && hb?.boxes) {
      partBoxes = hb.boxes as Record<string, number[]>;
    }
  });

  gltfScene.updateMatrixWorld(true);
  const rootInv = gltfScene.matrixWorld.clone().invert();
  const toBodyMat = new THREE.Matrix4();

  const replacements: Array<{ oldMesh: THREE.Mesh; parent: THREE.Object3D; sm: THREE.SkinnedMesh }> = [];

  gltfScene.traverse((child) => {
    const parent = child.parent;
    if (!(child as THREE.Mesh).isMesh || !parent) return;
    const mesh = child as THREE.Mesh;
    toBodyMat.copy(rootInv).multiply(mesh.matrixWorld);
    skinGeometryToBodySkeleton(mesh.geometry, toBodyMat, joints, isFemale, partBoxes);

    const sm = new THREE.SkinnedMesh(mesh.geometry, material);
    sm.name = mesh.name;
    sm.position.copy(mesh.position);
    sm.quaternion.copy(mesh.quaternion);
    sm.scale.copy(mesh.scale);
    sm.castShadow = castShadow;
    sm.receiveShadow = true;
    sm.frustumCulled = false;
    sm.userData = { ...mesh.userData, sex };
    replacements.push({ oldMesh: mesh, parent, sm });
  });

  const out: THREE.SkinnedMesh[] = [];
  for (const { oldMesh, parent, sm } of replacements) {
    parent.remove(oldMesh);
    parent.add(sm);
    collectMeshes?.push(sm);
    out.push(sm);
  }
  return out;
}

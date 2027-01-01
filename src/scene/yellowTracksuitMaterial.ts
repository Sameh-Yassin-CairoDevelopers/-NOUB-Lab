import * as THREE from 'three';
import { AthleteDesignMeta } from '../types/sports';

export interface RigLandmarks {
  height: number;
  neckY: number;
  neckZ: number;
  chestZ: number;
  hipsY: number;
  ankleY: number;
  armPos: THREE.Vector3;
  forearmPos: THREE.Vector3;
  handPos: THREE.Vector3;
  thighPos: THREE.Vector3;
  calfPos: THREE.Vector3;
  footPos: THREE.Vector3;
}

function findNamedBone(root: THREE.Object3D, candidateNames: string[]): THREE.Object3D | null {
  for (const name of candidateNames) {
    const variants = [
      name,
      `mixamorig:${name}`,
      `mixamorig${name}`,
      name.replace(/ /g, '_'),
    ];
    for (const v of variants) {
      const obj = root.getObjectByName(v);
      if (obj) return obj;
    }
  }
  return null;
}

/**
 * Normalizes a loaded GLTF scene so feet rest flush at y = 0, centered on X/Z,
 * scaled proportionally to `meta.targetHeightM`, and returns anatomical bone coordinates.
 */
export function normalizeAthleteRoot(
  modelRoot: THREE.Object3D,
  meta: Pick<AthleteDesignMeta, 'targetHeightM'>,
  isSoftwareGl: boolean,
): RigLandmarks {
  modelRoot.position.set(0, 0, 0);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scale.set(1, 1, 1);
  modelRoot.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(modelRoot);
  const rawH = Math.max(0.4, rawBox.max.y - rawBox.min.y);
  const scale = meta.targetHeightM / rawH;
  modelRoot.scale.setScalar(scale);
  modelRoot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(modelRoot);
  const centerX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
  const centerZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;
  modelRoot.position.set(-centerX, -scaledBox.min.y, -centerZ);
  modelRoot.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(modelRoot);
  const height = finalBox.max.y - finalBox.min.y;

  const getBoneWorld = (
    names: string[],
    fallbackX: number,
    fallbackY: number,
    fallbackZ = 0,
  ): THREE.Vector3 => {
    const b = findNamedBone(modelRoot, names);
    if (!b) return new THREE.Vector3(fallbackX, fallbackY, fallbackZ);
    return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
  };

  const neck = getBoneWorld(['Neck', 'neck', 'Bip01 Neck'], 0, height * 0.83, -0.04);
  const chest = getBoneWorld(['Spine2', 'Bip01 Spine2', 'Bip01 Spine1'], 0, height * 0.72, -0.04);
  const hips = getBoneWorld(['Hips', 'hips', 'Bip01 Pelvis'], 0, height * 0.52, 0);

  const lArm = getBoneWorld(
    ['LeftArm', 'leftArm', 'Bip01 L UpperArm'],
    0.19,
    height * 0.79,
    -0.04,
  );
  const lForearm = getBoneWorld(
    ['LeftForeArm', 'leftForeArm', 'Bip01 L Forearm'],
    0.38,
    height * 0.68,
    -0.04,
  );
  const lHand = getBoneWorld(
    ['LeftHand', 'leftHand', 'Bip01 L Hand'],
    0.54,
    height * 0.59,
    0.05,
  );

  const lThigh = getBoneWorld(
    ['LeftUpLeg', 'leftUpLeg', 'Bip01 L Thigh'],
    0.087,
    hips.y,
    hips.z,
  );
  const lCalf = getBoneWorld(
    ['LeftLeg', 'leftLeg', 'Bip01 L Calf'],
    0.104,
    height * 0.28,
    0,
  );
  const lFoot = getBoneWorld(
    ['LeftFoot', 'leftFoot', 'Bip01 L Foot'],
    0.115,
    height * 0.057,
    -0.03,
  );

  lArm.x = Math.abs(lArm.x);
  lForearm.x = Math.abs(lForearm.x);
  lHand.x = Math.abs(lHand.x);
  lThigh.x = Math.abs(lThigh.x);
  lCalf.x = Math.abs(lCalf.x);
  lFoot.x = Math.abs(lFoot.x);

  modelRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      m.frustumCulled = false;
    }
  });

  return {
    height,
    neckY: neck.y,
    neckZ: neck.z,
    chestZ: chest.z,
    hipsY: hips.y,
    ankleY: Math.max(0.068, lFoot.y - 0.008),
    armPos: lArm,
    forearmPos: lForearm,
    handPos: lHand,
    thighPos: lThigh,
    calfPos: lCalf,
    footPos: lFoot,
  };
}

/**
 * Upgrades Kenji & Maya's natural GLB textures into physically-calibrated MeshPhysicalMaterial shaders:
 * - Natural warm skin tone micro-specular & balanced subsurface roughness on head/face/arms
 * - Woven cotton/athletic fabric sheen on apparel
 * - Crisp double-sided feathered hair card opacity & soft hair sheen
 * - Clean subtle IBL wrap reflections without altering natural clothing or skin colors.
 */
export function applyNaturalAthleteMaterials(
  modelRoot: THREE.Object3D,
  _meta: AthleteDesignMeta,
  track: <T extends { dispose: () => void }>(res: T) => T,
): void {
  modelRoot.updateMatrixWorld(true);

  modelRoot.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = mats.map((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) {
        const cloned = m.clone();
        track(cloned);
        return cloned;
      }

      const matName = (m.name || '').toLowerCase();
      const isHairCard = matName.includes('opacity') || matName.includes('hair') || matName.includes('lash');
      const isHead = matName.includes('head') || matName.includes('face') || matName.includes('skin');

      const phys = track(
        new THREE.MeshPhysicalMaterial({
          name: m.name,
          color: m.color.clone(),
          map: m.map,
          normalMap: m.normalMap,
          normalScale: m.normalScale ? m.normalScale.clone() : new THREE.Vector2(1, 1),
          roughnessMap: m.roughnessMap,
          metalnessMap: m.metalnessMap,
          aoMap: m.aoMap,
          aoMapIntensity: m.aoMapIntensity,
        }),
      );

      if (phys.map) {
        phys.map.colorSpace = THREE.SRGBColorSpace;
        phys.map.anisotropy = 8;
      }
      if (phys.normalMap) {
        phys.normalScale.set(1.12, 1.12);
      }

      if (isHairCard) {
        phys.alphaTest = 0.34;
        phys.transparent = true;
        phys.depthWrite = true;
        phys.side = THREE.DoubleSide;
        phys.roughness = 0.46;
        phys.metalness = 0.02;
        phys.sheen = 0.55;
        phys.sheenRoughness = 0.45;
        phys.sheenColor = new THREE.Color('#fff1dc');
        phys.envMapIntensity = 0.55;
      } else if (isHead) {
        // Warm natural human skin specular sheen & clear iris glint
        phys.roughness = 0.52;
        phys.metalness = 0.0;
        phys.sheen = 0.22;
        phys.sheenRoughness = 0.72;
        phys.sheenColor = new THREE.Color('#ffdfc9');
        phys.ior = 1.42;
        phys.envMapIntensity = 0.52;
      } else {
        // Woven athletic sportswear & skin arms/legs with natural satin fabric sheen
        phys.roughness = Math.max(0.56, m.roughness || 0.64);
        phys.metalness = Math.min(0.06, m.metalness || 0.02);
        phys.sheen = 0.42;
        phys.sheenRoughness = 0.68;
        phys.sheenColor = new THREE.Color('#e8eef7');
        phys.envMapIntensity = 0.56;
      }

      phys.needsUpdate = true;
      return phys;
    });

    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });
}

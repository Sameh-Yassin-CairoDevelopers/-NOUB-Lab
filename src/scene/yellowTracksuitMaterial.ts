import * as THREE from 'three';
import { AthleteDesignMeta } from '../types/sports';

export interface RigLandmarks {
  height: number;
  neckY: number;
  hipsY: number;
  ankleY: number;
  armX: number;
  armY: number;
  armZ: number;
  handX: number;
  handZ: number;
  footX: number;
  footZ: number;
}

const _v = new THREE.Vector3();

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
 * scaled proportionally to `meta.targetHeightM`, and returns anatomical landmarks in meters.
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

  const neck = getBoneWorld(['Neck', 'neck', 'Bip01 Neck'], 0, height * 0.82, 0);
  const hips = getBoneWorld(['Hips', 'hips', 'Bip01 Pelvis'], 0, height * 0.53, 0);
  const lFoot = getBoneWorld(['LeftFoot', 'leftFoot', 'Bip01 L Foot'], 0.11, height * 0.06, -0.02);
  const lHand = getBoneWorld(['LeftHand', 'leftHand', 'Bip01 L Hand'], 0.54, height * 0.62, 0.05);
  const lArm = getBoneWorld(
    ['LeftArm', 'leftArm', 'Bip01 L UpperArm'],
    0.18,
    height * 0.80,
    -0.02,
  );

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
    hipsY: hips.y,
    ankleY: Math.max(0.06, lFoot.y - 0.008),
    armX: Math.abs(lArm.x),
    armY: lArm.y,
    armZ: lArm.z,
    handX: Math.abs(lHand.x),
    handZ: lHand.z,
    footX: Math.abs(lFoot.x),
    footZ: lFoot.z,
  };
}

/**
 * Stamps true resting skinned body coordinates `aBodyPos` (meters relative to grounded athlete root)
 * onto every mesh geometry so shader stripes and outfit cutoffs stay locked across animations
 * even on KHR_mesh_quantization models.
 */
function stampRestBodyCoords(mesh: THREE.Mesh, modelRoot: THREE.Object3D): void {
  const geom = mesh.geometry;
  const posAttr = geom.getAttribute('position');
  if (!posAttr) return;

  const rootInv = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const meshToBody = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
  const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh) : null;
  const arr = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    if (skinned) {
      skinned.getVertexPosition(i, _v);
    } else {
      _v.fromBufferAttribute(posAttr, i);
    }
    _v.applyMatrix4(meshToBody);
    arr[i * 3] = _v.x;
    arr[i * 3 + 1] = _v.y;
    arr[i * 3 + 2] = _v.z;
  }

  geom.setAttribute('aBodyPos', new THREE.BufferAttribute(arr, 3));
}

function buildYellowTracksuitShader(
  mat: THREE.MeshStandardMaterial,
  zone: 'rocket_top' | 'rocket_pants' | 'rocket_shoes' | 'bip01_body' | 'full_tpose_body',
  meta: AthleteDesignMeta,
  landmarks: RigLandmarks,
): void {
  const yellow = new THREE.Color(meta.yellowHex);
  const stripe = new THREE.Color(meta.stripeHex);

  mat.metalness = 0.04;
  mat.roughness = zone === 'rocket_shoes' ? 0.44 : 0.62;
  mat.envMapIntensity = 0.62;
  mat.color.setHex(0xffffff);
  mat.customProgramCacheKey = () => `yellow_suit_v3_${meta.gender}_${meta.id}_${zone}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSuitYellow = { value: yellow };
    shader.uniforms.uSuitStripe = { value: stripe };
    shader.uniforms.uNeckY = { value: landmarks.neckY };
    shader.uniforms.uHipsY = { value: landmarks.hipsY };
    shader.uniforms.uAnkleY = { value: landmarks.ankleY };
    shader.uniforms.uArmX = { value: landmarks.armX };
    shader.uniforms.uArmZ = { value: landmarks.armZ };
    shader.uniforms.uHandX = { value: landmarks.handX };
    shader.uniforms.uHandZ = { value: landmarks.handZ };
    shader.uniforms.uFootX = { value: landmarks.footX };
    shader.uniforms.uFootZ = { value: landmarks.footZ };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aBodyPos;
        varying vec3 vBodyPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBodyPos = aBodyPos;`,
      );

    // Inject AFTER #include <map_fragment> so sampled texture luminance provides natural fabric folds
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSuitYellow;
        uniform vec3 uSuitStripe;
        uniform float uNeckY;
        uniform float uHipsY;
        uniform float uAnkleY;
        uniform float uArmX;
        uniform float uArmZ;
        uniform float uHandX;
        uniform float uHandZ;
        uniform float uFootX;
        uniform float uFootZ;
        varying vec3 vBodyPos;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 origCol = diffuseColor.rgb;
        float origLum = dot(origCol, vec3(0.299, 0.587, 0.114));
        float foldShade = clamp(0.76 + (origLum - 0.35) * 0.52, 0.58, 1.12);
        vec3 suitCol = uSuitYellow * foldShade;

        ${
          zone === 'rocket_top'
            ? `
          float armRatio = clamp((abs(vBodyPos.x) - uArmX) / max(0.06, uHandX - uArmX), 0.0, 1.0);
          float sleeveZ = mix(uArmZ, uHandZ, armRatio);
          float onArmStripe = smoothstep(0.036, 0.017, abs(vBodyPos.z - sleeveZ))
            * smoothstep(uArmX - 0.005, uArmX + 0.025, abs(vBodyPos.x));
          float onZipper = step(uArmZ + 0.035, vBodyPos.z)
            * smoothstep(0.009, 0.004, abs(vBodyPos.x))
            * step(uHipsY - 0.02, vBodyPos.y);
          float onCollar = smoothstep(uNeckY - 0.052, uNeckY - 0.018, vBodyPos.y)
            * step(abs(vBodyPos.x), 0.105);
          float blackMask = clamp(max(onArmStripe, max(onZipper, onCollar)), 0.0, 1.0);
          diffuseColor.rgb = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), blackMask);
          `
            : zone === 'rocket_pants'
              ? `
          float onLegStripe = smoothstep(0.025, 0.013, abs(vBodyPos.z - uFootZ))
            * smoothstep(uFootX + 0.014, uFootX + 0.036, abs(vBodyPos.x));
          diffuseColor.rgb = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), onLegStripe);
          `
              : zone === 'rocket_shoes'
                ? `
          if (vBodyPos.y < 0.022) {
            diffuseColor.rgb = vec3(0.86, 0.87, 0.89);
          } else {
            float shoeTrim = smoothstep(0.060, 0.044, vBodyPos.y) * smoothstep(0.024, 0.038, vBodyPos.y);
            diffuseColor.rgb = mix(vec3(0.07, 0.08, 0.10), uSuitYellow, shoeTrim * 0.78);
          }
          `
                : zone === 'bip01_body'
                  ? `
          // Unified Rocketbox Bip01 body mesh: keep bare hands natural Beyond wrist, style suit & sneakers cleanly
          float isHand = smoothstep(max(0.42, uHandX - 0.046), max(0.45, uHandX - 0.012), abs(vBodyPos.x));
          vec3 clothed = origCol;
          if (vBodyPos.y < uAnkleY - 0.008) {
            clothed = vBodyPos.y < 0.024
              ? vec3(0.86, 0.87, 0.89)
              : mix(vec3(0.07, 0.08, 0.10), uSuitYellow, smoothstep(0.026, 0.052, vBodyPos.y) * 0.75);
          } else if (vBodyPos.y < uHipsY + 0.025) {
            float onLegStripe = smoothstep(0.026, 0.014, abs(vBodyPos.z - uFootZ))
              * smoothstep(uFootX + 0.014, uFootX + 0.036, abs(vBodyPos.x));
            clothed = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), onLegStripe);
          } else {
            float armRatio = clamp((abs(vBodyPos.x) - uArmX) / max(0.06, uHandX - uArmX), 0.0, 1.0);
            float sleeveZ = mix(uArmZ, uHandZ, armRatio);
            float onArmStripe = smoothstep(0.036, 0.017, abs(vBodyPos.z - sleeveZ))
              * smoothstep(uArmX - 0.005, uArmX + 0.025, abs(vBodyPos.x));
            float onZipper = step(uArmZ + 0.035, vBodyPos.z)
              * smoothstep(0.009, 0.004, abs(vBodyPos.x));
            float onCollar = smoothstep(uNeckY - 0.052, uNeckY - 0.018, vBodyPos.y)
              * step(abs(vBodyPos.x), 0.11);
            float bMask = clamp(max(onArmStripe, max(onZipper, onCollar)), 0.0, 1.0);
            clothed = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), bMask);
          }
          diffuseColor.rgb = mix(clothed, origCol, isHand);
          `
                  : `
          // Combined RPM T-pose body mesh (Nova): preserve head, hair, neck throat, bare forearms/hands
          float isHead = step(uNeckY - 0.014, vBodyPos.y) * step(abs(vBodyPos.x), 0.22);
          float isHand = smoothstep(max(0.48, uHandX - 0.065), max(0.52, uHandX - 0.025), abs(vBodyPos.x));
          float isSkinTone = step(origCol.g * 1.12, origCol.r) * step(0.18, origCol.r);
          float isBareArm = step(0.24, abs(vBodyPos.x)) * step(uHipsY, vBodyPos.y) * isSkinTone;
          float isNeckSkin = step(uNeckY - 0.16, vBodyPos.y)
            * step(abs(vBodyPos.x), 0.095)
            * step(uArmZ + 0.015, vBodyPos.z)
            * isSkinTone;
          float keepNatural = clamp(max(max(isHead, isHand), max(isBareArm, isNeckSkin)), 0.0, 1.0);

          vec3 clothedCol = origCol;
          if (vBodyPos.y < uAnkleY - 0.008) {
            clothedCol = vBodyPos.y < 0.024
              ? vec3(0.86, 0.87, 0.89)
              : mix(vec3(0.07, 0.08, 0.10), uSuitYellow, smoothstep(0.026, 0.052, vBodyPos.y) * 0.72);
          } else if (vBodyPos.y < uHipsY - 0.02) {
            float onLegStripe = smoothstep(0.026, 0.014, abs(vBodyPos.z - uFootZ))
              * smoothstep(uFootX + 0.014, uFootX + 0.036, abs(vBodyPos.x));
            clothedCol = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), onLegStripe);
          } else {
            float armRatio = clamp((abs(vBodyPos.x) - uArmX) / max(0.06, uHandX - uArmX), 0.0, 1.0);
            float sleeveZ = mix(uArmZ, uHandZ, armRatio);
            float onArmStripe = smoothstep(0.036, 0.017, abs(vBodyPos.z - sleeveZ))
              * smoothstep(uArmX - 0.005, uArmX + 0.025, abs(vBodyPos.x));
            float onZipper = step(uArmZ + 0.035, vBodyPos.z)
              * smoothstep(0.009, 0.004, abs(vBodyPos.x));
            float onCollar = smoothstep(uNeckY - 0.052, uNeckY - 0.018, vBodyPos.y)
              * step(abs(vBodyPos.x), 0.11);
            float bMask = clamp(max(onArmStripe, max(onZipper, onCollar)), 0.0, 1.0);
            clothedCol = mix(suitCol, uSuitStripe * (0.78 + foldShade * 0.22), bMask);
          }

          diffuseColor.rgb = mix(clothedCol, origCol, keepNatural);
          `
        }
        `,
      );
  };
}

/**
 * Applies photoreal Yellow Tracksuit materials across all female and male athletes
 * while keeping real faces, eyes, alpha hair cards, and bare hands natural.
 */
export function applyYellowTracksuitToAthlete(
  modelRoot: THREE.Object3D,
  meta: AthleteDesignMeta,
  landmarks: RigLandmarks,
  track: <T extends { dispose: () => void }>(res: T) => T,
): void {
  modelRoot.updateMatrixWorld(true);

  modelRoot.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    stampRestBodyCoords(mesh, modelRoot);

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats = mats.map((m) => {
      let cloned: THREE.Material;
      const isBasic =
        m.type === 'MeshBasicMaterial' ||
        (m instanceof THREE.MeshBasicMaterial && !(m instanceof THREE.MeshStandardMaterial));

      if (isBasic) {
        const bm = m as THREE.MeshBasicMaterial;
        cloned = new THREE.MeshStandardMaterial({
          name: bm.name,
          map: bm.map,
          color: 0xffffff,
          roughness: 0.60,
          metalness: 0.04,
          transparent: bm.transparent,
          opacity: bm.opacity,
          alphaTest: bm.alphaTest,
          side: bm.side,
        });
      } else {
        cloned = m.clone();
      }
      track(cloned);

      if (cloned instanceof THREE.MeshStandardMaterial) {
        const nodeName = (mesh.name || '').toLowerCase();
        const matName = (cloned.name || '').toLowerCase();

        if (meta.family === 'rocketbox') {
          if (nodeName.includes('hair') || matName.includes('opacity')) {
            cloned.alphaTest = 0.32;
            cloned.transparent = true;
            cloned.depthWrite = true;
            cloned.side = THREE.DoubleSide;
            cloned.roughness = 0.56;
            cloned.metalness = 0.02;
            cloned.envMapIntensity = 0.38;
          } else if (nodeName.includes('body') || nodeName.includes('skin') || matName.includes('head')) {
            cloned.roughness = Math.max(0.48, cloned.roughness || 0.52);
            cloned.metalness = 0.0;
            cloned.envMapIntensity = 0.48;
          } else if (nodeName.includes('top') || matName.includes('top')) {
            buildYellowTracksuitShader(cloned, 'rocket_top', meta, landmarks);
          } else if (nodeName.includes('trouser') || matName.includes('trouser')) {
            buildYellowTracksuitShader(cloned, 'rocket_pants', meta, landmarks);
          } else if (nodeName.includes('shoe') || matName.includes('shoe')) {
            buildYellowTracksuitShader(cloned, 'rocket_shoes', meta, landmarks);
          }
        } else if (meta.family === 'dolores' || meta.family === 'bip01') {
          if (matName.includes('opacity')) {
            cloned.alphaTest = 0.32;
            cloned.transparent = true;
            cloned.depthWrite = true;
            cloned.side = THREE.DoubleSide;
            cloned.roughness = 0.56;
            cloned.metalness = 0.02;
            cloned.envMapIntensity = 0.38;
          } else if (matName.includes('head')) {
            cloned.roughness = Math.max(0.48, cloned.roughness || 0.52);
            cloned.metalness = 0.0;
            cloned.envMapIntensity = 0.48;
          } else {
            buildYellowTracksuitShader(cloned, 'bip01_body', meta, landmarks);
          }
        } else {
          buildYellowTracksuitShader(cloned, 'full_tpose_body', meta, landmarks);
        }

        cloned.needsUpdate = true;
      }

      return cloned;
    });

    mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
  });
}

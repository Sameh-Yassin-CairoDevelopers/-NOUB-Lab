import * as THREE from 'three';

/**
 * Performs 1-level Loop/Butterfly skinned subdivision on an indexed BufferGeometry while
 * smoothly interpolating positions, normals, UVs, and top-4 skeletal skin weights (`JOINTS_0`, `WEIGHTS_0`).
 * Raises vertex density 4x per pass so low/mid-poly canine glTF silhouettes render silky and anatomical.
 */
export function subdivideSkinnedGeometry(
  source: THREE.BufferGeometry,
  iterations = 1,
): THREE.BufferGeometry {
  let geo = source;
  for (let pass = 0; pass < iterations; pass++) {
    geo = runSingleSubdividePass(geo);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function runSingleSubdividePass(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const posAttr = src.getAttribute('position') as THREE.BufferAttribute | undefined;
  const idxAttr = src.getIndex();
  if (!posAttr || !idxAttr) {
    return src.clone();
  }

  const normAttr = src.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uvAttr = src.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const skinIdxAttr = src.getAttribute('skinIndex') as THREE.BufferAttribute | undefined;
  const skinWgtAttr = src.getAttribute('skinWeight') as THREE.BufferAttribute | undefined;

  const vCount = posAttr.count;
  const triCount = Math.floor(idxAttr.count / 3);

  // Build spatial vertex groups (by rounded XYZ) so UV-split seam vertices move identically in Loop smoothing!
  const spatialPos = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    spatialPos[i * 3] = posAttr.getX(i);
    spatialPos[i * 3 + 1] = posAttr.getY(i);
    spatialPos[i * 3 + 2] = posAttr.getZ(i);
  }

  const keyOf = (x: number, y: number, z: number) =>
    `${Math.round(x * 1e4)}_${Math.round(y * 1e4)}_${Math.round(z * 1e4)}`;

  const spatialId = new Int32Array(vCount);
  const spatialMap = new Map<string, number>();
  const spatialVerts: Array<{ x: number; y: number; z: number; members: number[] }> = [];

  for (let i = 0; i < vCount; i++) {
    const x = spatialPos[i * 3];
    const y = spatialPos[i * 3 + 1];
    const z = spatialPos[i * 3 + 2];
    const k = keyOf(x, y, z);
    let sid = spatialMap.get(k);
    if (sid === undefined) {
      sid = spatialVerts.length;
      spatialMap.set(k, sid);
      spatialVerts.push({ x, y, z, members: [i] });
    } else {
      spatialVerts[sid].members.push(i);
    }
    spatialId[i] = sid;
  }

  // Gather topological neighbors in spatial space for Loop vertex smoothing
  const neighbors: Set<number>[] = Array.from({ length: spatialVerts.length }, () => new Set<number>());
  // Also track opposite vertices on spatial edges for Loop midpoint rule (3/8*(v0+v1) + 1/8*(opp0+opp1))
  const edgeOpposites = new Map<string, number[]>();
  const edgeKeySpatial = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  for (let t = 0; t < triCount; t++) {
    const a = idxAttr.getX(t * 3);
    const b = idxAttr.getX(t * 3 + 1);
    const c = idxAttr.getX(t * 3 + 2);
    const sa = spatialId[a];
    const sb = spatialId[b];
    const sc = spatialId[c];
    neighbors[sa].add(sb).add(sc);
    neighbors[sb].add(sa).add(sc);
    neighbors[sc].add(sa).add(sb);

    for (const [u, v, opp] of [
      [sa, sb, sc],
      [sb, sc, sa],
      [sc, sa, sb],
    ] as const) {
      const ek = edgeKeySpatial(u, v);
      let arr = edgeOpposites.get(ek);
      if (!arr) {
        arr = [];
        edgeOpposites.set(ek, arr);
      }
      arr.push(opp);
    }
  }

  // Compute Loop-smoothed positions for existing vertices
  const newPositions: number[] = [];
  const newNormals: number[] = [];
  const newUvs: number[] = [];
  const newSkinIdx: number[] = [];
  const newSkinWgt: number[] = [];

  for (let i = 0; i < vCount; i++) {
    const sid = spatialId[i];
    const sv = spatialVerts[sid];
    const nbrs = neighbors[sid];
    const n = nbrs.size;
    // Detect boundary in spatial manifold (any incident edge with only 1 opposite)
    let isBoundary = false;
    for (const nb of nbrs) {
      const opps = edgeOpposites.get(edgeKeySpatial(sid, nb));
      if (!opps || opps.length < 2) {
        isBoundary = true;
        break;
      }
    }

    let sx = sv.x;
    let sy = sv.y;
    let sz = sv.z;
    if (!isBoundary && n >= 3) {
      const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;
      for (const nb of nbrs) {
        sumX += spatialVerts[nb].x;
        sumY += spatialVerts[nb].y;
        sumZ += spatialVerts[nb].z;
      }
      const keep = 1 - n * beta;
      sx = keep * sv.x + beta * sumX;
      sy = keep * sv.y + beta * sumY;
      sz = keep * sv.z + beta * sumZ;
    }

    newPositions.push(sx, sy, sz);
    if (normAttr) {
      newNormals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
    }
    if (uvAttr) {
      newUvs.push(uvAttr.getX(i), uvAttr.getY(i));
    }
    if (skinIdxAttr && skinWgtAttr) {
      newSkinIdx.push(
        skinIdxAttr.getX(i),
        skinIdxAttr.getY(i),
        skinIdxAttr.getZ(i),
        skinIdxAttr.getW(i),
      );
      newSkinWgt.push(
        skinWgtAttr.getX(i),
        skinWgtAttr.getY(i),
        skinWgtAttr.getZ(i),
        skinWgtAttr.getW(i),
      );
    }
  }

  // Blend top-4 skeletal skin weights cleanly between two parent vertices (i0, i1)
  const blendSkin = (i0: number, i1: number): [[number, number, number, number], [number, number, number, number]] => {
    if (!skinIdxAttr || !skinWgtAttr) {
      return [
        [0, 0, 0, 0],
        [1, 0, 0, 0],
      ];
    }
    const accum = new Map<number, number>();
    const addVert = (vi: number) => {
      const js = [
        skinIdxAttr.getX(vi),
        skinIdxAttr.getY(vi),
        skinIdxAttr.getZ(vi),
        skinIdxAttr.getW(vi),
      ];
      const ws = [
        skinWgtAttr.getX(vi),
        skinWgtAttr.getY(vi),
        skinWgtAttr.getZ(vi),
        skinWgtAttr.getW(vi),
      ];
      for (let k = 0; k < 4; k++) {
        if (ws[k] <= 0) continue;
        accum.set(js[k], (accum.get(js[k]) ?? 0) + ws[k] * 0.5);
      }
    };
    addVert(i0);
    addVert(i1);
    const sorted = Array.from(accum.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = sorted.reduce((acc, e) => acc + e[1], 0) || 1;
    const jOut: [number, number, number, number] = [0, 0, 0, 0];
    const wOut: [number, number, number, number] = [0, 0, 0, 0];
    for (let k = 0; k < sorted.length; k++) {
      jOut[k] = sorted[k][0];
      wOut[k] = sorted[k][1] / sum;
    }
    return [jOut, wOut];
  };

  // Create midpoint vertices keyed on attribute-vertex pairs (preserves UV islands without tearing!)
  // while using spatial Edge Opposite Rule for smooth organic position!
  const midpointCache = new Map<string, number>();
  const getMidpoint = (i0: number, i1: number): number => {
    const key = i0 < i1 ? `${i0}_${i1}` : `${i1}_${i0}`;
    const existing = midpointCache.get(key);
    if (existing !== undefined) return existing;

    const sa = spatialId[i0];
    const sb = spatialId[i1];
    const va = spatialVerts[sa];
    const vb = spatialVerts[sb];
    const opps = edgeOpposites.get(edgeKeySpatial(sa, sb));

    let mx: number;
    let my: number;
    let mz: number;
    if (opps && opps.length === 2) {
      const vo0 = spatialVerts[opps[0]];
      const vo1 = spatialVerts[opps[1]];
      mx = 0.375 * (va.x + vb.x) + 0.125 * (vo0.x + vo1.x);
      my = 0.375 * (va.y + vb.y) + 0.125 * (vo0.y + vo1.y);
      mz = 0.375 * (va.z + vb.z) + 0.125 * (vo0.z + vo1.z);
    } else {
      mx = 0.5 * (va.x + vb.x);
      my = 0.5 * (va.y + vb.y);
      mz = 0.5 * (va.z + vb.z);
    }

    const newIdx = newPositions.length / 3;
    newPositions.push(mx, my, mz);

    if (normAttr) {
      const nx = normAttr.getX(i0) + normAttr.getX(i1);
      const ny = normAttr.getY(i0) + normAttr.getY(i1);
      const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      newNormals.push(nx / len, ny / len, nz / len);
    }
    if (uvAttr) {
      newUvs.push(
        0.5 * (uvAttr.getX(i0) + uvAttr.getX(i1)),
        0.5 * (uvAttr.getY(i0) + uvAttr.getY(i1)),
      );
    }
    if (skinIdxAttr && skinWgtAttr) {
      const [js, ws] = blendSkin(i0, i1);
      newSkinIdx.push(js[0], js[1], js[2], js[3]);
      newSkinWgt.push(ws[0], ws[1], ws[2], ws[3]);
    }

    midpointCache.set(key, newIdx);
    return newIdx;
  };

  const newIndices: number[] = [];
  for (let t = 0; t < triCount; t++) {
    const a = idxAttr.getX(t * 3);
    const b = idxAttr.getX(t * 3 + 1);
    const c = idxAttr.getX(t * 3 + 2);
    const ab = getMidpoint(a, b);
    const bc = getMidpoint(b, c);
    const ca = getMidpoint(c, a);
    newIndices.push(a, ab, ca);
    newIndices.push(ab, b, bc);
    newIndices.push(ca, bc, c);
    newIndices.push(ab, bc, ca);
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(newPositions, 3));
  if (normAttr) {
    out.setAttribute('normal', new THREE.Float32BufferAttribute(newNormals, 3));
  }
  if (uvAttr) {
    out.setAttribute('uv', new THREE.Float32BufferAttribute(newUvs, 2));
  }
  if (skinIdxAttr && skinWgtAttr) {
    out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(newSkinIdx, 4));
    out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(newSkinWgt, 4));
  }
  out.setIndex(newIndices);
  return out;
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultDecorState } from './decorCatalog';
import {
  cloneDecorState,
  createDecorPreset,
  deleteDecorPreset,
  getPresetsForSet,
  isDefaultDecorState,
  loadActiveDecorForSet,
  loadDecorPresets,
  saveActiveDecorForSet,
  updateDecorPreset,
  type StorageAdapter,
} from './decorPresets';
import { assetUrl } from '../utils/assetUrl';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, val) => {
      map.set(key, val);
    },
  };
}

describe('decorPresets persistence & non-destructive versioning', () => {
  it('saves multiple named presets for one studio while keeping Original untouched', () => {
    const storage = createMemoryStorage();
    const original = createDefaultDecorState();
    assert.equal(isDefaultDecorState(original), true);

    const v1 = cloneDecorState(original);
    v1.visibility.plants = false;
    v1.addedItems = [
      {
        id: 'item-1',
        kind: 'ad_banner',
        zone: 'beside_desk_left',
        brandVariant: '4b',
      },
    ];
    v1.swaps.deskFinish = 'walnut';
    v1.swaps.wallTone = 'deep_teal';
    v1.swaps.floorFinish = 'warm_oak';
    v1.swaps.lightingMood = 'evening_dramatic';

    const v2 = cloneDecorState(original);
    v2.visibility.mugs = false;
    v2.swaps.deskShape = 'curved_news';
    v2.swaps.lightingMood = 'warm_golden';

    const res1 = createDecorPreset({ name: 'برنامج السيارات', setId: 'daylight_loft', decor: v1 }, storage);
    const res2 = createDecorPreset({ name: 'نشـرة التقنية', setId: 'daylight_loft', decor: v2 }, storage);

    const loftPresets = getPresetsForSet(res2.presets, 'daylight_loft');
    assert.equal(loftPresets.length, 2);
    assert.equal(isDefaultDecorState(createDefaultDecorState()), true);

    // Move item in v1 and update preset
    v1.addedItems[0].zone = 'right_front';
    const updatedList = updateDecorPreset(res1.created.id, { decor: v1 }, storage);
    const reloadedV1 = updatedList.find((p) => p.id === res1.created.id);
    assert.equal(reloadedV1?.decor.addedItems[0].zone, 'right_front');
    assert.equal(reloadedV1?.decor.visibility.plants, false);

    // Delete v2 keeps v1 intact
    const afterDelete = deleteDecorPreset(res2.created.id, storage);
    assert.equal(afterDelete.length, 1);
    assert.equal(loadDecorPresets(storage)[0].name, 'برنامج السيارات');
  });

  it('retains active decor modifications per studio across simulated page reload', () => {
    const storage = createMemoryStorage();
    const modified = createDefaultDecorState();
    modified.visibility.plants = false;
    modified.addedItems.push({
      id: 'dec-test-1',
      kind: 'armchair',
      zone: 'right_back',
    });
    modified.swaps.wallTone = 'warm_sand';
    modified.swaps.floorFinish = 'travertine';
    modified.swaps.lightingMood = 'crisp_commercial';

    saveActiveDecorForSet('brand_demo_stage', modified, storage);

    // Simulate reload reading from same persistent storage
    const reloadedBrandStage = loadActiveDecorForSet('brand_demo_stage', storage);
    assert.equal(reloadedBrandStage.visibility.plants, false);
    assert.equal(reloadedBrandStage.addedItems.length, 1);
    assert.equal(reloadedBrandStage.addedItems[0].kind, 'armchair');
    assert.equal(reloadedBrandStage.addedItems[0].zone, 'right_back');
    assert.equal(reloadedBrandStage.swaps.wallTone, 'warm_sand');
    assert.equal(reloadedBrandStage.swaps.floorFinish, 'travertine');

    // Other studios remain untouched at Original defaults
    const otherStudio = loadActiveDecorForSet('daylight_loft', storage);
    assert.equal(isDefaultDecorState(otherStudio), true);
  });

  it('preserves spaceMode and per-item scale, rotation, color, and visibility fields', () => {
    const storage = createMemoryStorage();
    const state = createDefaultDecorState();
    state.spaceMode = 'extended';
    state.addedItems.push({
      id: 'ext-item-1',
      componentId: 'light_softbox_stand',
      kind: 'lighting_unit',
      zone: 'extended_left',
      scale: 1.25,
      rotationOffsetDeg: -45,
      colorHex: '#fef3c7',
      visible: false,
    });

    saveActiveDecorForSet('extended_stage', state, storage);
    const reloaded = loadActiveDecorForSet('extended_stage', storage);
    assert.equal(reloaded.spaceMode, 'extended');
    assert.equal(reloaded.addedItems[0].componentId, 'light_softbox_stand');
    assert.equal(reloaded.addedItems[0].scale, 1.25);
    assert.equal(reloaded.addedItems[0].rotationOffsetDeg, -45);
    assert.equal(reloaded.addedItems[0].colorHex, '#fef3c7');
    assert.equal(reloaded.addedItems[0].visible, false);
  });

  it('resolves assetUrl cleanly without leading root slash leaks when base is relative', () => {
    const url = assetUrl('/models/anchors/business-male-01.glb');
    assert.equal(url.endsWith('models/anchors/business-male-01.glb'), true);
  });
});

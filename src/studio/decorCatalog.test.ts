import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultDecorState,
  getAllowedZonesForKind,
  getVisibleElementControlsForSet,
  resolveDecorPlacement,
  type ResolvedPlacement,
} from './decorCatalog.ts';
import { getStudioAnchorPlacements } from './showCatalog.ts';
import type { ActiveStudioSetId, StudioDecorItem } from '../types/studio.ts';

test('createDefaultDecorState starts fully visible with default swaps and zero added props', () => {
  const state = createDefaultDecorState();
  assert.equal(state.addedItems.length, 0);
  assert.equal(state.swaps.deskShape, 'studio_default');
  assert.equal(state.swaps.chairStyle, 'studio_default');
  assert.equal(state.swaps.lightingMood, 'default');
  assert.ok(Object.values(state.visibility).every((v) => v === true));
});

test('getVisibleElementControlsForSet filters set-specific built-in groups accurately', () => {
  const newsEls = getVisibleElementControlsForSet('curved_news').map((e) => e.key);
  assert.ok(newsEls.includes('desk'));
  assert.ok(!newsEls.includes('productStage'));

  const brandEls = getVisibleElementControlsForSet('brand_demo_stage').map((e) => e.key);
  assert.ok(brandEls.includes('productStage'));
  assert.ok(brandEls.includes('bookcase'));

  const extEls = getVisibleElementControlsForSet('extended_stage').map((e) => e.key);
  assert.ok(extEls.includes('desk'));
  assert.ok(extEls.includes('productStage'));
});

test('resolveDecorPlacement prevents prop overlaps with seats, center desk, and sibling props', () => {
  const sets: ActiveStudioSetId[] = ['curved_news', 'daylight_loft', 'brand_demo_stage', 'extended_stage'];

  for (const setId of sets) {
    const seats = getStudioAnchorPlacements(setId);
    const items: StudioDecorItem[] = [
      { id: '1', kind: 'ad_banner', zone: 'right_front', brandVariant: '4b' },
      { id: '2', kind: 'armchair', zone: 'right_front' },
      { id: '3', kind: 'plant', zone: 'left_back' },
      { id: '4', kind: 'product_display', zone: 'beside_desk_left' },
      { id: '5', kind: 'lighting_unit', zone: 'extended_left', scale: 1.15, rotationOffsetDeg: 35, visible: true },
      { id: '6', kind: 'shelving_unit', zone: 'extended_right', colorHex: '#3b2416' },
      { id: '7', kind: 'wall_panel', zone: 'left_back' },
    ];

    const resolved: ResolvedPlacement[] = [];
    for (const item of items) {
      assert.ok(getAllowedZonesForKind(item.kind).length > 0);
      const pos = resolveDecorPlacement(item, resolved, setId);

      // Must keep safe distance from Host A & Host B
      assert.ok(Math.hypot(pos.x - seats.A.position[0], pos.z - seats.A.position[2]) >= 0.72);
      assert.ok(Math.hypot(pos.x - seats.B.position[0], pos.z - seats.B.position[2]) >= 0.72);

      // Must not overlap previously placed custom items
      for (const prev of resolved) {
        assert.ok(Math.hypot(pos.x - prev.x, pos.z - prev.z) >= 0.65);
      }

      resolved.push(pos);
    }
  }
});

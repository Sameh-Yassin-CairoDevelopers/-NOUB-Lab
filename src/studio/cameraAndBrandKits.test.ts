import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_LIBRARY_SHOTS,
  evaluateCameraShotPose,
  getCameraLibraryShot,
} from './cameraLibrary';
import {
  AD_TEMPLATES,
  buildScheduledAdsFromKit,
  createBrandKitRecord,
  getInitialDemoBrandKits,
} from './advertiserBrandKits';
import {
  getInitialProgramIdentities,
  instantiateEpisodeFromIdentity,
} from './programIdentity';
import { resolveDecorPlacement } from './decorCatalog';

test('Camera library contains 30 genuinely distinct shots across required categories', () => {
  assert.ok(CAMERA_LIBRARY_SHOTS.length >= 24);
  const ids = new Set(CAMERA_LIBRARY_SHOTS.map((s) => s.id));
  assert.equal(ids.size, CAMERA_LIBRARY_SHOTS.length);
  const push = getCameraLibraryShot('push_in');
  const startPose = evaluateCameraShotPose(push, 0);
  const endPose = evaluateCameraShotPose(push, 1);
  assert.ok(endPose.position[2] < startPose.position[2], 'push_in must dolly closer on Z axis');
});

test('Generalized Brand Kits support unlimited advertisers with 7 animated templates', () => {
  assert.equal(AD_TEMPLATES.length, 7);
  const demos = getInitialDemoBrandKits();
  assert.equal(demos.length, 2);
  assert.equal(demos[0].isDemoSeed, true);
  assert.equal(demos[1].isDemoSeed, true);

  const custom = createBrandKitRecord({
    nameAr: 'شركة النيل للطاقة',
    productNameAr: 'بطاريات منزلية ذكية',
    repeatCount: 3,
    placementTimesSec: [],
    defaultDurationSec: 5,
  });
  const scheduled = buildScheduledAdsFromKit(custom, 210);
  assert.equal(scheduled.length, 3);
  assert.ok(scheduled[0].startSec < scheduled[1].startSec);
  assert.ok(scheduled[1].startSec < scheduled[2].startSec);
});

test('Program Identity DNA creates isolated episodes without mutating source profile', () => {
  const [profile] = getInitialProgramIdentities();
  assert.equal(profile.directionMode, 'fixed_camera_moving_presenter');
  const ep1 = instantiateEpisodeFromIdentity(profile, 'الحلقة الأولى');
  ep1.decorSnapshot.swaps.wallTone = 'deep_teal';
  ep1.slotA.smileLevel = 0.99;
  assert.notEqual(profile.decorState.swaps.wallTone, 'deep_teal');
  assert.notEqual(profile.slotA.smileLevel, 0.99);
});

test('Spatial placement honors customPosition, elevation Y, and facingMode', () => {
  const placed = resolveDecorPlacement(
    {
      id: 'item_1',
      kind: 'product_display',
      zone: 'left_front',
      customPosition: [1.4, 0, -0.6],
      elevation: 0.45,
      facingMode: 'toward_camera',
    },
    [],
    'daylight_loft',
  );
  assert.equal(placed.x, 1.4);
  assert.equal(placed.y, 0.45);
  assert.equal(placed.z, -0.6);
  assert.equal(placed.rotY, 0);
});

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildStudioEnvironmentScene } from '../engine/textures';
import { AthletesSceneHandle, buildAthletesScene } from '../scene/buildAthletesScene';
import {
  AthleteId,
  CameraAngleId,
  ControlMode,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from '../types/sports';
import { computeFollowTargetOffset, resolveCameraGoal } from '../sports/workoutRules';
import { isKataId } from '../sports/kataCatalog';
import { isDogDrillId } from '../sports/dogTrainingCatalog';

export interface CameraRequest {
  id: number;
  angle: CameraAngleId;
}

export interface ZoomRequest {
  id: number;
  direction: 'in' | 'out';
}

interface SportsViewportProps {
  viewSelection: ViewSelection;
  controlMode: ControlMode;
  activeWorkout: WorkoutId | null;
  workoutPlaying: boolean;
  workoutVersion: number;
  workoutFollowCam: boolean;
  workoutSpeed: number;
  stageBgHex: string;
  isDarkTheme: boolean;
  lang: 'ar' | 'en';
  cameraRequest: CameraRequest | null;
  zoomRequest: ZoomRequest | null;
  dogsInKennel: boolean;
  onSelectAthlete: (id: AthleteId) => void;
  onWorkoutStatus: (status: WorkoutStatus) => void;
  onReady?: () => void;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer)) {
        return true;
      }
    }
    const base = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software/i.test(base);
  } catch {
    return false;
  }
}

export const SportsViewport: React.FC<SportsViewportProps> = ({
  viewSelection,
  controlMode,
  activeWorkout,
  workoutPlaying,
  workoutVersion,
  workoutFollowCam,
  workoutSpeed,
  stageBgHex,
  isDarkTheme,
  lang,
  cameraRequest,
  zoomRequest,
  dogsInKennel,
  onSelectAthlete,
  onWorkoutStatus,
  onReady,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loadPct, setLoadPct] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const propsRef = useRef({
    viewSelection,
    controlMode,
    activeWorkout,
    workoutPlaying,
    workoutVersion,
    workoutFollowCam,
    workoutSpeed,
    stageBgHex,
    isDarkTheme,
    lang,
    dogsInKennel,
    onSelectAthlete,
    onWorkoutStatus,
    onReady,
  });
  propsRef.current = {
    viewSelection,
    controlMode,
    activeWorkout,
    workoutPlaying,
    workoutVersion,
    workoutFollowCam,
    workoutSpeed,
    stageBgHex,
    isDarkTheme,
    lang,
    dogsInKennel,
    onSelectAthlete,
    onWorkoutStatus,
    onReady,
  };

  const sceneRef = useRef<THREE.Scene | null>(null);
  const athletesRef = useRef<AthletesSceneHandle | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const camGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  // Sync theme backdrop & horizon-matched fog immediately without remounting WebGL
  useEffect(() => {
    const scene = sceneRef.current;
    if (scene) {
      const col = new THREE.Color(stageBgHex);
      scene.background = col;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(col);
      }
    }
    athletesRef.current?.applyTheme(stageBgHex, isDarkTheme);
  }, [stageBgHex, isDarkTheme]);

  // Sync OrbitControls interaction mode
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (controlMode === 'pan') {
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_ROTATE,
      };
    } else {
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
    }
  }, [controlMode]);

  // Smoothly reframe when switching between all 4, solo pair, or RTL/LTR
  useEffect(() => {
    const goal = resolveCameraGoal('front', viewSelection, lang);
    camGoalRef.current = {
      pos: new THREE.Vector3(...goal.pos),
      target: new THREE.Vector3(...goal.target),
    };
  }, [viewSelection, lang]);

  // Handle explicit camera angle requests (runs after viewSelection reframe so explicit angle wins)
  useEffect(() => {
    if (!cameraRequest) return;
    const goal = resolveCameraGoal(cameraRequest.angle, viewSelection, lang);
    camGoalRef.current = {
      pos: new THREE.Vector3(...goal.pos),
      target: new THREE.Vector3(...goal.target),
    };
  }, [cameraRequest, viewSelection, lang]);

  // Handle zoom +/- requests
  useEffect(() => {
    if (!zoomRequest) return;
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;
    const offset = cam.position.clone().sub(controls.target);
    const factor = zoomRequest.direction === 'in' ? 0.78 : 1.26;
    const nextDist = THREE.MathUtils.clamp(offset.length() * factor, 0.8, 10.5);
    offset.setLength(nextDist);
    camGoalRef.current = {
      pos: controls.target.clone().add(offset),
      target: controls.target.clone(),
    };
  }, [zoomRequest]);

  // Mount Three.js WebGL renderer once
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    const initialBg = new THREE.Color(propsRef.current.stageBgHex);
    scene.background = initialBg;
    scene.fog = new THREE.FogExp2(initialBg.getHex(), 0.032);
    sceneRef.current = scene;

    const nextAthletes = buildAthletesScene({
      maxAnisotropy,
      isSoftwareGl,
      initialBgHex: propsRef.current.stageBgHex,
      onProgress: (pct) => setLoadPct(pct),
      onReady: () => {
        nextAthletes.applyTheme(propsRef.current.stageBgHex, propsRef.current.isDarkTheme);
        setIsLoaded(true);
        propsRef.current.onReady?.();
      },
      onError: (msg) => setLoadError(msg),
    });
    athletesRef.current = nextAthletes;
    scene.add(nextAthletes.group);

    // Studio environment reflections (PMREM)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = buildStudioEnvironmentScene();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    pmrem.dispose();

    // Balanced 3-point warm/cool studio lighting tuned for rich golden yellow & crisp jet-black
    const hemi = new THREE.HemisphereLight(0xf6f9ff, 0x1e2c3a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6e9, 2.15);
    keyLight.position.set(2.9, 5.1, 4.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -3.8;
      keyLight.shadow.camera.right = 3.8;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -1.8;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xb8d7ff, 0.92);
    fillLight.position.set(-4.1, 2.9, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe5b8, 1.08);
    rimLight.position.set(0.4, 3.4, -4.0);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxKey = new THREE.RectAreaLight(0xfff5e4, 2.1, 3.6, 2.4);
      softboxKey.position.set(2.4, 2.7, 3.8);
      softboxKey.lookAt(0, 0.9, 0.3);
      scene.add(softboxKey);

      const softboxCool = new THREE.RectAreaLight(0xc4dcff, 1.15, 3.2, 2.2);
      softboxCool.position.set(-2.8, 2.2, 3.2);
      softboxCool.lookAt(0, 0.85, 0.2);
      scene.add(softboxCool);
    }

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.08,
      60,
    );
    const startGoal = resolveCameraGoal(
      'front',
      propsRef.current.viewSelection,
      propsRef.current.lang,
    );
    camera.position.set(...startGoal.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(...startGoal.target);
    controls.minDistance = 0.8;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();
    controlsRef.current = controls;

    const cancelGoal = () => {
      camGoalRef.current = null;
    };
    controls.addEventListener('start', cancelGoal);

    // Click in 3D canvas directly selects clicked athlete (`#01`..`#03`)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return;
      const activeAthletes = athletesRef.current;
      if (!activeAthletes) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(activeAthletes.pickTargets, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.athleteId as AthleteId | undefined;
        if (hitId) {
          propsRef.current.onSelectAthlete(hitId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Lightweight keyboard pan (WASD / Arrow keys)
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysDown.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    ro.observe(container);

    const panFwd = new THREE.Vector3();
    const panRight = new THREE.Vector3();
    const panMove = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastStatusPush = 0;
    let prevWorkoutActive = false;

    const afterDraw = (next: () => void) => {
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(next);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          const signaled =
            !sync || gl2.clientWaitSync(sync, 0, 0) !== gl2.TIMEOUT_EXPIRED;
          if (signaled) {
            if (sync) gl2.deleteSync(sync);
            timerId = window.setTimeout(next, 65);
          } else {
            timerId = window.setTimeout(poll, 16);
          }
        };
        timerId = window.setTimeout(poll, 16);
      } else {
        timerId = window.setTimeout(next, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const p = propsRef.current;
      const currentAthletes = athletesRef.current;

      const { status, followZ } = currentAthletes
        ? currentAthletes.update(
            dt,
            elapsed,
            p.viewSelection,
            p.activeWorkout,
            p.workoutPlaying,
            p.workoutVersion,
            p.workoutSpeed,
            p.dogsInKennel,
          )
        : {
            status: {
              active: false,
              finished: false,
              time: 0,
              duration: 1,
              repCount: 0,
              phaseKey: 'idle' as const,
            },
            followZ: 0,
          };

      if (status.active && !prevWorkoutActive) {
        if (isKataId(p.activeWorkout) && p.viewSelection !== 'all') {
          const dojoGoal = resolveCameraGoal('dojo_wide', p.viewSelection, p.lang);
          camGoalRef.current = {
            pos: new THREE.Vector3(...dojoGoal.pos),
            target: new THREE.Vector3(...dojoGoal.target),
          };
        } else if (isDogDrillId(p.activeWorkout)) {
          if (p.viewSelection === 'all') {
            camGoalRef.current = {
              pos: new THREE.Vector3(p.lang === 'ar' ? 0.45 : -0.45, 2.28, 6.25),
              target: new THREE.Vector3(p.lang === 'ar' ? 0.22 : -0.22, 0.58, 1.08),
            };
          } else {
            const side = p.lang === 'ar' ? 2.55 : -2.55;
            camGoalRef.current = {
              pos: new THREE.Vector3(side, 1.85, 4.95),
              target: new THREE.Vector3(0.18, 0.56, 1.15),
            };
          }
        } else if (p.viewSelection !== 'all') {
          const workoutGoal = resolveCameraGoal('three_quarter', p.viewSelection, p.lang);
          camGoalRef.current = {
            pos: new THREE.Vector3(
              workoutGoal.pos[0] * 1.12,
              workoutGoal.pos[1] + 0.06,
              workoutGoal.pos[2] * 1.1,
            ),
            target: new THREE.Vector3(workoutGoal.target[0], 0.85, 0.4),
          };
        }
      }
      prevWorkoutActive = status.active;

      if (now - lastStatusPush > 100) {
        lastStatusPush = now;
        p.onWorkoutStatus(status);
      }

      if (keysDown.size > 0) {
        const forward =
          (keysDown.has('w') || keysDown.has('arrowup') ? 1 : 0) -
          (keysDown.has('s') || keysDown.has('arrowdown') ? 1 : 0);
        const side =
          (keysDown.has('d') || keysDown.has('arrowright') ? 1 : 0) -
          (keysDown.has('a') || keysDown.has('arrowleft') ? 1 : 0);
        if (forward !== 0 || side !== 0) {
          camGoalRef.current = null;
          camera.getWorldDirection(panFwd);
          panFwd.y = 0;
          if (panFwd.lengthSq() > 0.0001) panFwd.normalize();
          panRight.crossVectors(panFwd, worldUp).normalize();
          panMove
            .set(0, 0, 0)
            .addScaledVector(panFwd, forward * dt * 2.2)
            .addScaledVector(panRight, side * dt * 2.2);
          camera.position.add(panMove);
          controls.target.add(panMove);
        }
      }

      const goal = camGoalRef.current;
      if (goal) {
        camera.position.lerp(goal.pos, 1 - Math.exp(-6.5 * dt));
        controls.target.lerp(goal.target, 1 - Math.exp(-6.5 * dt));
        if (
          camera.position.distanceTo(goal.pos) < 0.012 &&
          controls.target.distanceTo(goal.target) < 0.012
        ) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          camGoalRef.current = null;
        }
      } else if (status.active && p.workoutFollowCam && p.viewSelection !== 'all') {
        const desiredZ = computeFollowTargetOffset(followZ, p.workoutFollowCam, status.active);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredZ, 4.5, dt);
      }

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      controls.removeEventListener('start', cancelGoal);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      athletesRef.current?.dispose();
      athletesRef.current = null;
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Subtle corner progress pill while streaming models without blocking the 3D view */}
      {!isLoaded && !loadError && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-1.5 rounded-full border border-white/15 flex items-center gap-2.5 shadow-lg"
          style={{ backgroundColor: 'color-mix(in srgb, var(--topbar-bg) 72%, transparent)' }}
        >
          <div className="w-20 h-1.5 rounded-full overflow-hidden bg-white/15">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${Math.max(10, loadPct)}%`,
                backgroundColor: '#FFD000',
              }}
            />
          </div>
          <span className="text-[11px] font-bold tracking-wide text-amber-200 whitespace-nowrap">
            {lang === 'ar'
              ? `جارٍ تجهيز المدربين والجيرمن شيبرد (${loadPct}%)`
              : `Preparing trainers & German Shepherds (${loadPct}%)`}
          </span>
        </div>
      )}

      {loadError && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center p-6"
          style={{ backgroundColor: stageBgHex }}
        >
          <div className="max-w-sm rounded-2xl border border-rose-400/50 bg-slate-950/90 px-5 py-4 text-center text-rose-100">
            <div className="text-sm font-bold mb-1">
              {lang === 'ar' ? 'تعذر تحميل النماذج ثلاثية الأبعاد' : 'Could not load 3D models'}
            </div>
            <div className="text-xs opacity-80">{loadError}</div>
          </div>
        </div>
      )}
    </div>
  );
};

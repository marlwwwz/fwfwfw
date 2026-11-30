import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DEFAULT_CHICKEN_3D_MODEL_URL } from '../data/caseAssets';

interface ThreeChickenBackdropProps {
  visible: boolean;
}

const HANGAR_IMG_W = 4875;
const HANGAR_IMG_H = 2740;
const HANGAR_IMG_RATIO = HANGAR_IMG_W / HANGAR_IMG_H;

// Anchor centered on the wooden forklift pallet deck inside bg_warehouse_hangar_1795779349665.webp
const PALLET_ANCHOR_X = 0.522;
const PALLET_ANCHOR_Y = 0.618;
const PALLET_BOX_W_RATIO = 0.145;
const PALLET_BOX_H_RATIO = 0.19;

const bundledChickenModels = import.meta.glob('/src/assets/models/*.{glb,gltf}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function findAnimationClip(
  clips: THREE.AnimationClip[],
  patterns: string[]
): THREE.AnimationClip | null {
  for (const pat of patterns) {
    const exact = clips.find((c) => c.name.toLowerCase() === pat.toLowerCase());
    if (exact) return exact;
  }
  for (const pat of patterns) {
    const partial = clips.find((c) => c.name.toLowerCase().includes(pat.toLowerCase()));
    if (partial) return partial;
  }
  return null;
}

function computePalletOverlayRect(viewportW: number, viewportH: number) {
  let renderW: number;
  let renderH: number;
  let offsetX = 0;
  let offsetY = 0;

  if (viewportW / Math.max(1, viewportH) > HANGAR_IMG_RATIO) {
    renderW = viewportW;
    renderH = viewportW / HANGAR_IMG_RATIO;
    offsetY = (viewportH - renderH) / 2;
  } else {
    renderH = viewportH;
    renderW = viewportH * HANGAR_IMG_RATIO;
    offsetX = (viewportW - renderW) / 2;
  }

  const width = Math.max(150, Math.round(renderW * PALLET_BOX_W_RATIO));
  const height = Math.max(140, Math.round(renderH * PALLET_BOX_H_RATIO));
  const left = Math.round(offsetX + renderW * PALLET_ANCHOR_X - width / 2);
  const top = Math.round(offsetY + renderH * PALLET_ANCHOR_Y - height / 2);

  return { left, top, width, height };
}

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mats = mesh.material;
    if (Array.isArray(mats)) {
      mats.forEach((m) => disposeMaterialTextures(m));
    } else if (mats) {
      disposeMaterialTextures(mats);
    }
  });
}

function disposeMaterialTextures(mat: THREE.Material) {
  const rec = mat as unknown as Record<string, unknown>;
  for (const key of Object.keys(rec)) {
    const val = rec[key];
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
  mat.dispose();
}

export function ThreeChickenBackdrop({ visible }: ThreeChickenBackdropProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const visibleRef = useRef<boolean>(visible);
  visibleRef.current = visible;

  const [modelUrl, setModelUrl] = useState<string | null>(() => {
    if (DEFAULT_CHICKEN_3D_MODEL_URL) return DEFAULT_CHICKEN_3D_MODEL_URL;
    const bundledEntries = Object.entries(bundledChickenModels);
    if (bundledEntries.length > 0) {
      const preferred =
        bundledEntries.find(([p]) => /chicken/i.test(p)) ?? bundledEntries[0];
      return preferred[1];
    }
    return null;
  });
  const [modelLoaded, setModelLoaded] = useState(false);
  const [rect, setRect] = useState(() =>
    typeof window !== 'undefined'
      ? computePalletOverlayRect(window.innerWidth, window.innerHeight)
      : { left: 660, top: 440, width: 220, height: 180 }
  );

  // Discover chicken model from /api/models/chicken when not bundled in src/assets/models
  useEffect(() => {
    if (modelUrl) return;
    let cancelled = false;
    fetch('/api/models/chicken')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { url?: string | null } | null) => {
        if (!cancelled && data?.url) {
          setModelUrl(data.url);
        }
      })
      .catch(() => {
        // Silent fallback when model is not yet uploaded
      });
    return () => {
      cancelled = true;
    };
  }, [modelUrl]);

  // Keep pallet anchor aligned to the exact 16:9 object-cover crop of the hangar backdrop
  useEffect(() => {
    const syncRect = () => {
      const w = hostRef.current?.clientWidth || window.innerWidth;
      const h = hostRef.current?.clientHeight || window.innerHeight;
      setRect(computePalletOverlayRect(w, h));
    };
    syncRect();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && hostRef.current) {
      ro = new ResizeObserver(syncRect);
      ro.observe(hostRef.current);
    }
    window.addEventListener('resize', syncRect);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncRect);
    };
  }, []);

  // Mount Three.js scene once a chicken GLB/GLTF URL is available
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container || !modelUrl) return;

    let disposed = false;
    let frameId = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let squatAction: THREE.AnimationAction | null = null;
    let scaredAction: THREE.AnimationAction | null = null;
    let isScaredPlaying = false;
    let loadedModel: THREE.Object3D | null = null;
    let envTexture: THREE.Texture | null = null;
    let isContextLost = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const initW = Math.max(150, container.clientWidth);
    const initH = Math.max(140, container.clientHeight);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, initW / initH, 0.1, 30);
    camera.position.set(1.18, 1.06, 3.22);
    camera.lookAt(0, 0.34, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3-Point Warehouse Hangar Lighting calibrated to the dim hangar scene
    const hemi = new THREE.HemisphereLight(0x95adc6, 0x22252b, 0.82);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe9d0, 1.55);
    keyLight.position.set(2.4, 4.2, 2.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 1.6;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4d8, 0.95);
    rimLight.position.set(-2.5, 2.0, -3.0);
    scene.add(rimLight);

    // Contact shadow disc + real ShadowMaterial catcher flush on pallet planks (y = 0)
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(8, 10, 14, 0.74)');
    grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.36)');
    grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const contactShadowGeo = new THREE.PlaneGeometry(1.55, 1.25);
    const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadowMesh.rotation.x = -Math.PI / 2;
    contactShadowMesh.position.y = 0.002;
    scene.add(contactShadowMesh);

    const shadowPlaneGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.36 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const renderSingleFrame = () => {
      if (disposed || isContextLost) return;
      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed || isContextLost) return;
      if (!visibleRef.current || document.hidden) {
        frameId = window.setTimeout(() => {
          if (!disposed) frameId = requestAnimationFrame(tick);
        }, 200);
        return;
      }

      const delta = Math.min(clock.getDelta(), 0.1);
      if (mixer && !prefersReducedMotion) {
        mixer.update(delta);
      }

      renderer.render(scene, camera);

      if (prefersReducedMotion) return;

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const onMixerFinished = (e: { action: THREE.AnimationAction }) => {
      if (scaredAction && e.action === scaredAction && squatAction) {
        squatAction.reset();
        squatAction.setEffectiveTimeScale(1);
        squatAction.setEffectiveWeight(1);
        squatAction.play();
        scaredAction.crossFadeTo(squatAction, 0.24, true);
        isScaredPlaying = false;
      }
    };

    // Click detection on the 3D chicken mesh via raycasting without blocking foreground UI cards
    const onWindowPointerDown = (e: PointerEvent) => {
      if (
        disposed ||
        !visibleRef.current ||
        !loadedModel ||
        !scaredAction ||
        !squatAction ||
        isScaredPlaying ||
        prefersReducedMotion
      ) {
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl?.closest(
          'button, a, input, select, textarea, [role="button"], [role="dialog"]'
        )
      ) {
        return;
      }

      const canvasRect = renderer.domElement.getBoundingClientRect();
      if (
        canvasRect.width <= 0 ||
        canvasRect.height <= 0 ||
        e.clientX < canvasRect.left ||
        e.clientX > canvasRect.right ||
        e.clientY < canvasRect.top ||
        e.clientY > canvasRect.bottom
      ) {
        return;
      }

      _pointer.x = ((e.clientX - canvasRect.left) / canvasRect.width) * 2 - 1;
      _pointer.y = -((e.clientY - canvasRect.top) / canvasRect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      const hits = _raycaster.intersectObject(loadedModel, true);
      if (hits.length > 0) {
        isScaredPlaying = true;
        scaredAction.reset();
        scaredAction.setEffectiveTimeScale(1);
        scaredAction.setEffectiveWeight(1);
        scaredAction.play();
        squatAction.crossFadeTo(scaredAction, 0.12, true);
      }
    };

    window.addEventListener('pointerdown', onWindowPointerDown);

    gltfLoader.load(
      modelUrl,
      (gltf) => {
        if (disposed) {
          disposeObjectSubtree(gltf.scene);
          return;
        }

        const model = gltf.scene;

        // Strip auxiliary roasted-chicken mesh bundled in CS2 studio GLBs so only the live chicken renders
        const toRemove: THREE.Object3D[] = [];
        model.traverse((child) => {
          if (/roasted/i.test(child.name)) {
            toRemove.push(child);
          }
        });
        toRemove.forEach((node) => {
          node.parent?.remove(node);
          disposeObjectSubtree(node);
        });

        loadedModel = model;

        model.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if (m && 'envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 0.72;
              }
            });
          }
        });

        // Normalize scale & anchor bottom-center onto y = 0 (wooden pallet surface)
        _box.setFromObject(model);
        _box.getSize(_size);
        const maxDim = Math.max(_size.x, _size.y, _size.z, 0.001);
        const targetScale = 0.98 / maxDim;
        model.scale.multiplyScalar(targetScale);
        model.updateMatrixWorld(true);

        _box.setFromObject(model);
        _box.getCenter(_center);
        model.position.x -= _center.x;
        model.position.z -= _center.z;
        model.position.y -= _box.min.y;
        model.rotation.y = -0.25;

        scene.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
          const activeMixer = new THREE.AnimationMixer(model);
          mixer = activeMixer;
          activeMixer.addEventListener('finished', onMixerFinished);

          const squatClip =
            findAnimationClip(gltf.animations, [
              'chicken_squat_cycle01',
              'squat_cycle',
              'squat',
              'idle',
              'stand',
            ]) ?? gltf.animations[0];

          const scaredClip = findAnimationClip(gltf.animations, [
            'chicken_scared01',
            'scared01',
            'scared',
          ]);

          squatAction = activeMixer.clipAction(squatClip);
          squatAction.setLoop(THREE.LoopRepeat, Infinity);
          squatAction.play();

          if (scaredClip) {
            scaredAction = activeMixer.clipAction(scaredClip);
            scaredAction.setLoop(THREE.LoopOnce, 1);
            scaredAction.clampWhenFinished = true;
          }

          if (prefersReducedMotion) {
            activeMixer.update(0);
          }
        }

        setModelLoaded(true);
        clock.getDelta();
        renderSingleFrame();
        if (!prefersReducedMotion) {
          tick();
        }
      },
      undefined,
      () => {
        if (!disposed) setModelLoaded(false);
      }
    );

    const onContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => {
      isContextLost = false;
      clock.getDelta();
      renderSingleFrame();
      if (!prefersReducedMotion) {
        tick();
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(160, container.clientWidth);
      const h = Math.max(160, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderSingleFrame();
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointerdown', onWindowPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      mixer?.removeEventListener('finished', onMixerFinished);
      mixer?.stopAllAction();
      if (loadedModel) {
        disposeObjectSubtree(loadedModel);
      }
      dracoLoader.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      envTexture?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`hidden xl:block absolute inset-0 pointer-events-none transition-opacity duration-500 ${
        visible && modelLoaded ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        ref={canvasMountRef}
        data-testid="three-chicken-pallet"
        style={{
          position: 'absolute',
          left: `${rect.left}px`,
          top: `${rect.top}px`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
        }}
      />
    </div>
  );
}

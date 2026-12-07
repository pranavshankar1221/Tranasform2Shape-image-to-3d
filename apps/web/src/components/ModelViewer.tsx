import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  CameraViewMode,
  DisplayMode,
  MeshTelemetry,
  ViewportEnvironment,
} from '../types/workspace';

export type ModelViewerHandle = {
  frameModel: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setCameraView: (view: CameraViewMode) => void;
  recalculateNormals: () => void;
};

type Props = {
  src?: string;
  presetKind?: 'sneaker' | 'chair' | 'fox' | 'mug';
  displayMode?: DisplayMode;
  environment?: ViewportEnvironment;
  lightingIntensity?: number;
  showGrid?: boolean;
  showBounds?: boolean;
  cameraView?: CameraViewMode;
  autoRotate?: boolean;
  onTelemetry?: (telemetry: MeshTelemetry) => void;
};

function buildSampleModel(kind: 'sneaker' | 'chair' | 'fox' | 'mug'): THREE.Group {
  const group = new THREE.Group();
  const addMesh = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
    rotation: [number, number, number] = [0, 0, 0]
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  if (kind === 'chair') {
    const leather = new THREE.MeshStandardMaterial({ color: '#9c5228', roughness: 0.45, metalness: 0.05 });
    const wood = new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 0.55 });
    addMesh(new THREE.BoxGeometry(1.3, 0.24, 1.2), leather, [0, 0.05, 0]);
    addMesh(new THREE.BoxGeometry(1.3, 1.05, 0.24), leather, [0, 0.62, -0.52], [1, 1, 1], [-0.14, 0, 0]);
    addMesh(new THREE.BoxGeometry(0.2, 0.55, 1.1), leather, [-0.62, 0.35, -0.02]);
    addMesh(new THREE.BoxGeometry(0.2, 0.55, 1.1), leather, [0.62, 0.35, -0.02]);
    const legGeo = new THREE.CylinderGeometry(0.05, 0.035, 0.72, 16);
    addMesh(legGeo, wood, [-0.52, -0.4, 0.45], [1, 1, 1], [0.1, 0, 0.08]);
    addMesh(legGeo, wood, [0.52, -0.4, 0.45], [1, 1, 1], [0.1, 0, -0.08]);
    addMesh(legGeo, wood, [-0.52, -0.4, -0.45], [1, 1, 1], [-0.1, 0, 0.08]);
    addMesh(legGeo, wood, [0.52, -0.4, -0.45], [1, 1, 1], [-0.1, 0, -0.08]);
    return group;
  }

  if (kind === 'mug') {
    const ceramic = new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.35, metalness: 0.04 });
    addMesh(new THREE.CylinderGeometry(0.55, 0.52, 1.15, 48), ceramic, [0, 0, 0]);
    addMesh(new THREE.TorusGeometry(0.32, 0.075, 20, 40, Math.PI), ceramic, [0.52, 0.02, 0], [1, 1.1, 1], [0, 0, -Math.PI / 2]);
    return group;
  }

  if (kind === 'fox') {
    const fur = new THREE.MeshStandardMaterial({ color: '#d96b27', roughness: 0.52 });
    const suit = new THREE.MeshStandardMaterial({ color: '#e8ece6', roughness: 0.42 });
    const visor = new THREE.MeshStandardMaterial({ color: '#1b2024', roughness: 0.12, metalness: 0.65 });
    addMesh(new THREE.CylinderGeometry(0.36, 0.44, 0.85, 24), suit, [0, -0.15, 0]);
    addMesh(new THREE.SphereGeometry(0.42, 32, 24), fur, [0, 0.52, 0]);
    addMesh(new THREE.SphereGeometry(0.3, 24, 18), visor, [0.22, 0.48, 0.14], [0.85, 0.72, 0.9]);
    addMesh(new THREE.ConeGeometry(0.14, 0.34, 16), fur, [-0.18, 0.92, -0.16], [1, 1, 1], [0, 0, 0.25]);
    addMesh(new THREE.ConeGeometry(0.14, 0.34, 16), fur, [0.18, 0.92, 0.16], [1, 1, 1], [0, 0, -0.25]);
    addMesh(new THREE.SphereGeometry(0.28, 20, 16), fur, [-0.46, -0.28, -0.22], [1.4, 0.68, 0.7], [0, 0.4, 0.45]);
    return group;
  }

  // Default: Sneaker study matching Figma hero/editor proportions
  const black = new THREE.MeshStandardMaterial({ color: '#222624', roughness: 0.46, metalness: 0.05 });
  const cream = new THREE.MeshStandardMaterial({ color: '#e6e3d8', roughness: 0.62 });
  const lime = new THREE.MeshStandardMaterial({ color: '#86c643', roughness: 0.42 });
  const greenSole = new THREE.MeshStandardMaterial({ color: '#1e4226', roughness: 0.7 });
  const lace = new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.6 });

  addMesh(new THREE.BoxGeometry(2.2, 0.12, 0.88), greenSole, [0, -0.38, 0]);
  addMesh(new THREE.BoxGeometry(2.16, 0.16, 0.86), cream, [0, -0.25, 0]);
  addMesh(new THREE.SphereGeometry(0.5, 36, 24), cream, [0.54, -0.02, 0], [0.92, 0.48, 0.82]);
  addMesh(new THREE.SphereGeometry(0.5, 36, 24), black, [-0.05, 0.08, 0], [1.62, 0.76, 0.8]);
  addMesh(new THREE.SphereGeometry(0.5, 36, 24), cream, [0.06, 0.12, 0], [0.96, 0.62, 0.82]);
  addMesh(new THREE.SphereGeometry(0.46, 32, 20), lime, [-0.66, 0.12, 0], [0.55, 0.72, 0.78]);
  addMesh(new THREE.BoxGeometry(0.86, 0.14, 0.85), lime, [-0.14, 0.04, 0], [1, 1, 1], [0, 0, 0.24]);
  addMesh(new THREE.BoxGeometry(0.48, 0.56, 0.22), cream, [-0.08, 0.36, 0], [1, 1, 1], [0, 0, 0.2]);
  for (let i = 0; i < 4; i += 1) {
    addMesh(
      new THREE.BoxGeometry(0.28, 0.032, 0.42),
      lace,
      [0.2 - i * 0.11, 0.17 + i * 0.065, 0],
      [1, 1, 1],
      [0, 0, -0.22]
    );
  }
  group.position.y = 0.04;
  return group;
}

const ENV_PRESETS: Record<
  ViewportEnvironment,
  { bg: string | null; keyColor: number; keyIntensity: number; fillColor: number; groundColor: number; fillIntensity: number; rimColor: number; envIntensity: number }
> = {
  studio_softbox: {
    bg: '#141718',
    keyColor: 0xffffff,
    keyIntensity: 2.35,
    fillColor: 0xf4f8f2,
    groundColor: 0x3b443c,
    fillIntensity: 1.25,
    rimColor: 0xa7ef59,
    envIntensity: 0.9,
  },
  outdoor_hdri: {
    bg: '#1c2329',
    keyColor: 0xfff3df,
    keyIntensity: 2.6,
    fillColor: 0x9ec7ff,
    groundColor: 0x4b5848,
    fillIntensity: 1.45,
    rimColor: 0xd4e8ff,
    envIntensity: 1.05,
  },
  neutral_studio: {
    bg: '#232629',
    keyColor: 0xffffff,
    keyIntensity: 2.0,
    fillColor: 0xe9ecf0,
    groundColor: 0x52575c,
    fillIntensity: 1.3,
    rimColor: 0xffffff,
    envIntensity: 0.8,
  },
  dark_studio: {
    bg: '#0b0d0e',
    keyColor: 0xf6f8f4,
    keyIntensity: 2.1,
    fillColor: 0x627368,
    groundColor: 0x181c1a,
    fillIntensity: 0.75,
    rimColor: 0xa7ef59,
    envIntensity: 0.55,
  },
};

function computeGeometryTelemetry(group: THREE.Group, fallbackSizeLabel = '2.4 MB'): MeshTelemetry {
  let vertices = 0;
  let triangles = 0;
  const materialSet = new Set<THREE.Material>();

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const geo = child.geometry;
      const pos = geo.getAttribute('position');
      if (pos) vertices += pos.count;
      if (geo.index) triangles += Math.round(geo.index.count / 3);
      else if (pos) triangles += Math.round(pos.count / 3);

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => materialSet.add(m));
    }
  });

  const bounds = new THREE.Box3().setFromObject(group);
  const size = bounds.getSize(new THREE.Vector3());
  return {
    vertices,
    triangles,
    materials: Math.max(1, materialSet.size),
    assetSizeLabel: fallbackSizeLabel,
    boundsMm: {
      x: Math.max(1, Math.round(size.x * 130)),
      y: Math.max(1, Math.round(size.y * 130)),
      z: Math.max(1, Math.round(size.z * 130)),
    },
  };
}

const ModelViewer = forwardRef<ModelViewerHandle, Props>(function ModelViewer(
  {
    src,
    presetKind = 'sneaker',
    displayMode = 'material',
    environment = 'studio_softbox',
    lightingIntensity = 70,
    showGrid = true,
    showBounds = false,
    cameraView = 'perspective',
    autoRotate = false,
    onTelemetry,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneModelRef = useRef<THREE.Group | null>(null);
  const originalMaterialsRef = useRef(new Map<THREE.Mesh, THREE.Material | THREE.Material[]>());
  const boundsHelperRef = useRef<THREE.Box3Helper | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const lightsRef = useRef<{
    key?: THREE.DirectionalLight;
    fill?: THREE.HemisphereLight;
    rim?: THREE.DirectionalLight;
  }>({});

  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);

  const displayModeRef = useRef(displayMode);
  displayModeRef.current = displayMode;
  const lightingIntensityRef = useRef(lightingIntensity);
  lightingIntensityRef.current = lightingIntensity;
  const environmentRef = useRef(environment);
  environmentRef.current = environment;

  const setCameraPreset = (view: CameraViewMode) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const radius = 4.6;
    if (view === 'front') camera.position.set(0, 0.3, radius);
    else if (view === 'side') camera.position.set(radius, 0.35, 0);
    else if (view === 'back') camera.position.set(0, 0.3, -radius);
    else if (view === 'top') camera.position.set(0, radius, 0.01);
    else camera.position.set(2.9, 1.9, 3.8);
    controls.target.set(0, 0, 0);
    camera.lookAt(0, 0, 0);
    controls.update();
  };

  useImperativeHandle(ref, () => ({
    frameModel: () => setCameraPreset('perspective'),
    zoomIn: () => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const dir = camera.position.clone().sub(controls.target).multiplyScalar(0.82);
      if (dir.length() > 1.4) {
        camera.position.copy(controls.target).add(dir);
        controls.update();
      }
    },
    zoomOut: () => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const dir = camera.position.clone().sub(controls.target).multiplyScalar(1.22);
      if (dir.length() < 14) {
        camera.position.copy(controls.target).add(dir);
        controls.update();
      }
    },
    setCameraView: setCameraPreset,
    recalculateNormals: () => {
      sceneModelRef.current?.traverse((child) => {
        if (child instanceof THREE.Mesh && child.geometry) {
          child.geometry.computeVertexNormals();
        }
      });
    },
  }));

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let disposed = false;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(2.9, 1.9, 3.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    room.dispose();
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.85;
    controlsRef.current = controls;

    const fillLight = new THREE.HemisphereLight(0xf4f8f2, 0x3b443c, 1.25);
    scene.add(fillLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xa7ef59, 1.1);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);
    lightsRef.current = { key: keyLight, fill: fillLight, rim: rimLight };

    const grid = new THREE.GridHelper(8, 16, 0x425243, 0x262d28);
    grid.position.y = -0.78;
    grid.visible = showGrid;
    gridRef.current = grid;
    scene.add(grid);

    const resize = () => {
      const width = el.clientWidth || 1;
      const height = el.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const applyShadingToGroup = (group: THREE.Group, mode: DisplayMode) => {
      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const original = originalMaterialsRef.current.get(child);
        if (!original) return;
        if (mode === 'clay') {
          const clayMat = new THREE.MeshStandardMaterial({
            color: '#b4bcb1',
            roughness: 0.78,
            metalness: 0.02,
          });
          child.material = Array.isArray(original) ? original.map(() => clayMat.clone()) : clayMat;
        } else if (mode === 'solid') {
          const solidMat = new THREE.MeshStandardMaterial({
            color: '#d8ded6',
            roughness: 0.55,
            metalness: 0.08,
          });
          child.material = Array.isArray(original) ? original.map(() => solidMat.clone()) : solidMat;
        } else if (mode === 'wireframe') {
          const wireMat = new THREE.MeshStandardMaterial({
            color: '#a7ef59',
            roughness: 0.4,
            wireframe: true,
          });
          child.material = Array.isArray(original) ? original.map(() => wireMat.clone()) : wireMat;
        } else {
          child.material = original;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if ('wireframe' in m) m.wireframe = false;
          });
        }
      });
    };

    const mountModel = (model: THREE.Group, isLoadedGlb: boolean) => {
      if (disposed) return;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const scale = 2.2 / Math.max(size.x, size.y, size.z, 0.001);
      model.scale.setScalar(scale);

      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          originalMaterialsRef.current.set(child, child.material);
        }
      });

      applyShadingToGroup(model, displayModeRef.current);
      sceneModelRef.current = model;
      scene.add(model);

      const box = new THREE.Box3().setFromObject(model);
      const helper = new THREE.Box3Helper(box, 0xa7ef59);
      helper.visible = showBounds;
      boundsHelperRef.current = helper;
      scene.add(helper);

      if (isLoadedGlb && onTelemetry) {
        onTelemetry(computeGeometryTelemetry(model));
      }
      setCameraPreset(cameraView);
      setLoading(false);
      setLoadError('');
    };

    if (src) {
      setLoading(true);
      new GLTFLoader().load(
        src,
        (gltf) => mountModel(gltf.scene, true),
        undefined,
        () => {
          if (disposed) return;
          if (src === '/fixtures/sample.glb') {
            mountModel(buildSampleModel(presetKind), false);
          } else {
            setLoading(false);
            setLoadError('Model file could not be loaded from storage.');
          }
        }
      );
    } else {
      mountModel(buildSampleModel(presetKind), false);
    }

    let raf = 0;
    const renderLoop = () => {
      raf = requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneModelRef.current = null;
      boundsHelperRef.current = null;
      gridRef.current = null;
      originalMaterialsRef.current.clear();
      lightsRef.current = {};
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [src, presetKind]);

  // Update shading / display mode
  useEffect(() => {
    const group = sceneModelRef.current;
    if (!group) return;
    group.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const original = originalMaterialsRef.current.get(child);
      if (!original) return;
      if (displayMode === 'clay') {
        const clayMat = new THREE.MeshStandardMaterial({ color: '#b4bcb1', roughness: 0.78, metalness: 0.02 });
        child.material = Array.isArray(original) ? original.map(() => clayMat.clone()) : clayMat;
      } else if (displayMode === 'solid') {
        const solidMat = new THREE.MeshStandardMaterial({ color: '#d8ded6', roughness: 0.55, metalness: 0.08 });
        child.material = Array.isArray(original) ? original.map(() => solidMat.clone()) : solidMat;
      } else if (displayMode === 'wireframe') {
        const wireMat = new THREE.MeshStandardMaterial({ color: '#a7ef59', roughness: 0.4, wireframe: true });
        child.material = Array.isArray(original) ? original.map(() => wireMat.clone()) : wireMat;
      } else {
        child.material = original;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if ('wireframe' in m) m.wireframe = false;
        });
      }
    });
  }, [displayMode]);

  // Update environment & lighting intensity
  useEffect(() => {
    const preset = ENV_PRESETS[environment];
    const factor = Math.max(0.15, lightingIntensity / 70);
    if (sceneRef.current) {
      sceneRef.current.background = preset.bg ? new THREE.Color(preset.bg) : null;
      sceneRef.current.environmentIntensity = preset.envIntensity * factor;
    }
    if (lightsRef.current.key) {
      lightsRef.current.key.color.setHex(preset.keyColor);
      lightsRef.current.key.intensity = preset.keyIntensity * factor;
    }
    if (lightsRef.current.fill) {
      lightsRef.current.fill.color.setHex(preset.fillColor);
      lightsRef.current.fill.groundColor.setHex(preset.groundColor);
      lightsRef.current.fill.intensity = preset.fillIntensity * factor;
    }
    if (lightsRef.current.rim) {
      lightsRef.current.rim.color.setHex(preset.rimColor);
    }
  }, [environment, lightingIntensity]);

  // Update grid, bounds, autoRotate, cameraView
  useEffect(() => {
    if (gridRef.current) gridRef.current.visible = showGrid;
  }, [showGrid]);

  useEffect(() => {
    if (boundsHelperRef.current) boundsHelperRef.current.visible = showBounds;
  }, [showBounds]);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    setCameraPreset(cameraView);
  }, [cameraView]);

  return (
    <div className="viewport-canvas-host" ref={hostRef} aria-label="Interactive 3D viewport">
      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            color: '#adb7b3',
            fontSize: 12,
            pointerEvents: 'none',
          }}
        >
          Loading 3D mesh…
        </div>
      )}
      {loadError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            textAlign: 'center',
            color: '#ffb0ab',
            fontSize: 12,
            pointerEvents: 'none',
          }}
        >
          {loadError}
        </div>
      )}
    </div>
  );
});

export default ModelViewer;

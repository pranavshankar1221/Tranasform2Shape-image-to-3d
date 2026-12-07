import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCcw, Sun } from 'lucide-react';

type Props = { src?: string; className?: string; showControls?: boolean; engine?: string };

function makePreviewShoe(): THREE.Group {
  const group = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: '#202522', roughness: 0.42, metalness: 0.03 });
  const white = new THREE.MeshStandardMaterial({ color: '#e4e8df', roughness: 0.68 });
  const green = new THREE.MeshStandardMaterial({ color: '#88d84e', roughness: 0.46 });
  const lace = new THREE.MeshStandardMaterial({ color: '#f6f7ef', roughness: 0.62 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], scale: [number, number, number]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(2.15, 0.14, 0.86), black, [0, -0.35, 0], [1, 1, 1]);
  add(new THREE.BoxGeometry(2.1, 0.12, 0.84), green, [0, -0.25, 0], [1, 1, 1]);
  add(new THREE.BoxGeometry(2.05, 0.15, 0.82), white, [0, -0.14, 0], [1, 1, 1]);
  add(new THREE.SphereGeometry(0.5, 32, 20), black, [-0.08, 0.04, 0], [1.58, 0.74, 0.78]);
  add(new THREE.SphereGeometry(0.5, 32, 20), white, [0.53, 0.02, 0], [0.78, 0.48, 0.8]);
  add(new THREE.SphereGeometry(0.5, 32, 20), green, [-0.54, 0.08, 0], [0.48, 0.7, 0.78]);
  add(new THREE.BoxGeometry(0.48, 0.56, 0.12), white, [-0.08, 0.36, 0], [1, 1, 1]);
  for (let index = 0; index < 4; index += 1) {
    const x = -0.25 + index * 0.16;
    add(new THREE.BoxGeometry(0.23, 0.025, 0.025), lace, [x, 0.23 - index * 0.025, 0.03], [1, 1, 1]).rotation.z = -0.18;
  }
  group.position.y = 0.06;
  return group;
}

export default function ModelViewer({ src = '/fixtures/sample.glb', className = '', showControls = false, engine }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const sceneModel = useRef<THREE.Group | null>(null);
  const originalMaterials = useRef(new Map<THREE.Mesh, THREE.Material | THREE.Material[]>());
  const cameraPreset = useRef<((preset: 'front' | 'side' | 'back' | 'reset') => void) | null>(null);
  const [error, setError] = useState('');
  const [clay, setClay] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [lightLevel, setLightLevel] = useState(1);
  const clayRef = useRef(clay);
  const wireframeRef = useRef(wireframe);
  clayRef.current = clay;
  wireframeRef.current = wireframe;
  const lightRefs = useRef<{ key?: THREE.DirectionalLight; fill?: THREE.HemisphereLight }>({});

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = null;
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const defaultPosition = new THREE.Vector3(3, 2.4, 4.5);
    camera.position.copy(defaultPosition);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environmentTarget = pmremGenerator.fromScene(room, 0.04);
    scene.environment = environmentTarget.texture;
    scene.environmentIntensity = 0.85;
    room.dispose();
    pmremGenerator.dispose();
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = !showControls;
    controls.autoRotateSpeed = 0.8;
    const fillLight = new THREE.HemisphereLight(0xffffff, 0x5d665c, 1.25);
    scene.add(fillLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    lightRefs.current = { key: keyLight, fill: fillLight };
    const rimLight = new THREE.DirectionalLight(0x9ad86a, 1.2);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);
    const floor = new THREE.GridHelper(8, 16, 0x435044, 0x252d27);
    floor.position.y = -1.15;
    scene.add(floor);
    let frame = 0;

    cameraPreset.current = preset => {
      const radius = 5.8;
      if (preset === 'front') camera.position.set(0, 0, radius);
      else if (preset === 'side') camera.position.set(radius, 0, 0);
      else if (preset === 'back') camera.position.set(0, 0, -radius);
      else camera.position.copy(defaultPosition);
      controls.target.set(0, 0, 0);
      camera.lookAt(0, 0, 0);
      controls.update();
    };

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

    new GLTFLoader().load(src, gltf => {
      if (disposed) return;
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const scale = 2.1 / Math.max(size.x, size.y, size.z, 0.001);
      model.scale.setScalar(scale);
      model.traverse(child => {
        if (child instanceof THREE.Mesh) {
          originalMaterials.current.set(child, child.material);
          if (clayRef.current) child.material = Array.isArray(child.material)
            ? child.material.map(() => new THREE.MeshStandardMaterial({ color: '#a8b0a3', roughness: 0.78, metalness: 0, wireframe: wireframeRef.current }))
            : new THREE.MeshStandardMaterial({ color: '#a8b0a3', roughness: 0.78, metalness: 0, wireframe: wireframeRef.current });
          else {
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            for (const material of materials) if ('wireframe' in material) material.wireframe = wireframeRef.current;
          }
        }
      });
      sceneModel.current = model;
      scene.add(model);
      cameraPreset.current?.('reset');
      setError('');
    }, undefined, () => {
      if (disposed) return;
      if (src === '/fixtures/sample.glb') {
        const sample = makePreviewShoe();
        sample.traverse(child => {
          if (child instanceof THREE.Mesh) originalMaterials.current.set(child, child.material);
        });
        sceneModel.current = sample;
        scene.add(sample);
        cameraPreset.current?.('reset');
        setError('');
      } else {
        setError('The model could not be loaded. Check that the GLB asset is available.');
      }
    });

    const animate = () => { frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
    animate();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      environmentTarget.dispose();
      lightRefs.current = {};
      renderer.dispose();
      renderer.domElement.remove();
      sceneModel.current = null;
      originalMaterials.current.clear();
      cameraPreset.current = null;
    };
  }, [src, showControls]);

  useEffect(() => {
    sceneModel.current?.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const original = originalMaterials.current.get(child);
      if (!original) return;
      const clayMaterial = new THREE.MeshStandardMaterial({ color: '#a8b0a3', roughness: 0.78, metalness: 0 });
      if (clay) {
        child.material = Array.isArray(original) ? original.map(() => clayMaterial.clone()) : clayMaterial;
      } else {
        child.material = original;
      }
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) if ('wireframe' in material) material.wireframe = wireframe;
    });
  }, [clay, wireframe, src]);

  useEffect(() => {
    if (lightRefs.current.key) lightRefs.current.key.intensity = 2.4 * lightLevel;
    if (lightRefs.current.fill) lightRefs.current.fill.intensity = 1.25 * lightLevel;
  }, [lightLevel, src]);

  return <div className={`viewer ${className}`} ref={host} aria-label="Interactive 3D model viewer">
    {engine && <span className="engine-badge">{engine === 'tripo_api_v3' ? 'Tripo v3.5 API' : 'Local TripoSR T4'}</span>}
    {showControls && <div className="viewer-toolbar" aria-label="3D viewer controls">
      <div className="material-toggle"><button className={!clay ? 'active' : ''} onClick={() => setClay(false)}>Textured</button><button className={clay ? 'active' : ''} onClick={() => setClay(true)}>Clay</button></div>
      <div className="camera-presets"><button onClick={() => cameraPreset.current?.('front')}>Front</button><button onClick={() => cameraPreset.current?.('side')}>Side</button><button onClick={() => cameraPreset.current?.('back')}>Back</button><button className="reset-camera" aria-label="Reset camera" onClick={() => cameraPreset.current?.('reset')}><RotateCcw size={12}/>Reset</button><button className={wireframe ? 'active' : ''} onClick={() => setWireframe(value => !value)}>Wireframe</button></div>
      <label className="lighting-control"><Sun size={12}/><input aria-label="Viewport lighting intensity" type="range" min="0.5" max="1.5" step="0.05" value={lightLevel} onChange={event => setLightLevel(Number(event.target.value))}/></label>
    </div>}
    {error && <div className="viewer-empty"><span className="viewer-empty-icon">◇</span><span>{error}</span></div>}
  </div>;
}

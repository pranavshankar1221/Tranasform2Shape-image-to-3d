import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw } from 'lucide-react';

type Props = { src?: string; className?: string; showControls?: boolean; engine?: string };

export default function ModelViewer({ src = '/fixtures/sample.glb', className = '', showControls = false, engine }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const sceneModel = useRef<THREE.Group | null>(null);
  const originalMaterials = useRef(new Map<THREE.Mesh, THREE.Material | THREE.Material[]>());
  const cameraPreset = useRef<((preset: 'front' | 'side' | 'back' | 'reset') => void) | null>(null);
  const clayRef = useRef(clay);
  clayRef.current = clay;
  const [error, setError] = useState('');
  const [clay, setClay] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f0f1ed');
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const defaultPosition = new THREE.Vector3(3, 2.4, 4.5);
    camera.position.copy(defaultPosition);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = !showControls;
    controls.autoRotateSpeed = 0.8;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaaa99f, 2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const floor = new THREE.GridHelper(8, 16, 0xc9ccc5, 0xdfe1dc);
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
            ? child.material.map(() => new THREE.MeshStandardMaterial({ color: '#b7b9b1', roughness: 0.9, metalness: 0 }))
            : new THREE.MeshStandardMaterial({ color: '#b7b9b1', roughness: 0.9, metalness: 0 });
        }
      });
      sceneModel.current = model;
      scene.add(model);
      cameraPreset.current?.('reset');
      setError('');
    }, undefined, () => {
      if (!disposed) setError('The model could not be loaded. Check that the GLB asset is available.');
    });

    const animate = () => { frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
    animate();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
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
      const clayMaterial = new THREE.MeshStandardMaterial({ color: '#b7b9b1', roughness: 0.9, metalness: 0 });
      if (clay) {
        child.material = Array.isArray(original) ? original.map(() => clayMaterial) : clayMaterial;
      } else {
        child.material = original;
      }
    });
  }, [clay, src]);

  return <div className={`viewer ${className}`} ref={host} aria-label="Interactive 3D model viewer">
    {engine && <span className="engine-badge">{engine === 'tripo_api_v3' ? 'Tripo v3.5 API' : 'Local TripoSR T4'}</span>}
    {showControls && <div className="viewer-toolbar" aria-label="3D viewer controls">
      <div className="material-toggle"><button className={!clay ? 'active' : ''} onClick={() => setClay(false)}>Textured</button><button className={clay ? 'active' : ''} onClick={() => setClay(true)}>Clay</button></div>
      <div className="camera-presets"><button onClick={() => cameraPreset.current?.('front')}>Front</button><button onClick={() => cameraPreset.current?.('side')}>Side</button><button onClick={() => cameraPreset.current?.('back')}>Back</button><button className="reset-camera" aria-label="Reset camera" onClick={() => cameraPreset.current?.('reset')}><RotateCcw size={12}/>Reset</button></div>
    </div>}
    {error && <div className="viewer-empty"><span className="viewer-empty-icon">◇</span><span>{error}</span></div>}
  </div>;
}

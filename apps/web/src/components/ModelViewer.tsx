import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

type Props = { src?: string; className?: string };

export default function ModelViewer({ src = '/fixtures/sample.glb', className = '' }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f0f1ed');
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(3, 2.4, 4.5);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaaa99f, 2));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 6, 5);
    scene.add(key);
    const floor = new THREE.GridHelper(8, 16, 0xc9ccc5, 0xdfe1dc);
    floor.position.y = -1.15;
    scene.add(floor);
    let frame = 0;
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
    new GLTFLoader().load(src, (gltf) => {
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const scale = 2.1 / Math.max(size.x, size.y, size.z, 0.001);
      model.scale.setScalar(scale);
      model.position.y -= (bounds.min.y + bounds.max.y) * 0.5 * scale;
      scene.add(model);
      controls.target.set(0, 0, 0);
      controls.update();
      setError('');
    }, undefined, () => setError('Add a GLB fixture at public/fixtures/sample.glb to preview your model here.'));
    const animate = () => { frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
    animate();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, [src]);
  return <div className={`viewer ${className}`} ref={host} aria-label="Interactive 3D model viewer">{error && <div className="viewer-empty"><span className="viewer-empty-icon">◇</span><span>{error}</span></div>}</div>;
}

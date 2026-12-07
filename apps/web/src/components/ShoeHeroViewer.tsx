import { useRef, useState, type PointerEvent } from 'react';

export default function ShoeHeroViewer() {
  const host = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState({ x: -2, y: 0 });

  const trackPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    setRotation({ x: -y * 10, y: x * 14 });
  };

  return <div ref={host} role="img" className="shoe-hero-viewer" onPointerMove={trackPointer} onPointerLeave={() => setRotation({ x: -2, y: 0 })} aria-label="Interactive perspective preview of the Neon Green Air Force sneaker">
    <div className="shoe-hero-image" style={{ transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)` }}>
      <img src="/images/neon-green-air-force-sneaker.webp" alt="Neon green, black, and white Air Force style sneaker render" draggable={false}/>
    </div>
    <span className="shoe-hero-hint">Move pointer to explore</span>
  </div>;
}

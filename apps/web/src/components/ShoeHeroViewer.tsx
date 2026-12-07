import { useState, type PointerEvent } from 'react';
import { figmaImages } from '../assets/figmaAssets';

type Props = {
  onOpenEditor?: () => void;
};

export default function ShoeHeroViewer({ onOpenEditor }: Props) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * 7,
      ry: nx * 10,
      tx: nx * 8,
      ty: ny * 6,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, tx: 0, ty: 0 });

  return (
    <div
      className="lp-showcase"
      role="button"
      tabIndex={0}
      aria-label="Open Sneaker Study in 3D Editor"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onClick={onOpenEditor}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenEditor?.();
        }
      }}
    >
      <div className="lp-showcase-glow" aria-hidden="true" />
      <span className="lp-bracket lp-bracket-tl" aria-hidden="true" />
      <span className="lp-bracket lp-bracket-tr" aria-hidden="true" />
      <span className="lp-bracket lp-bracket-bl" aria-hidden="true" />
      <span className="lp-bracket lp-bracket-br" aria-hidden="true" />

      <div
        className="lp-showcase-media"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, 0) scale(1.02)`,
        }}
      >
        <img
          className="lp-showcase-img"
          src={figmaImages.sneakerShowcase}
          alt="3D sneaker study with neon green orbit rings"
          draggable={false}
        />
      </div>

      <div className="lp-showcase-badge">
        <span className="t2s-dot t2s-dot-pulse" aria-hidden="true" />
        <span>LIVE MODEL PREVIEW</span>
      </div>

      <div className="lp-showcase-caption">01 / SNEAKER STUDY</div>
      <div className="lp-showcase-open">Open in 3D editor ↗</div>
    </div>
  );
}

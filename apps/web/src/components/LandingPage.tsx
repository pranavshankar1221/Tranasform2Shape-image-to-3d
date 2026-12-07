import { useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  CloudUpload,
  Download,
  Layers3,
  Menu,
  Move3D,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogoMark, SunThemeIcon } from '../assets/figmaAssets';
import type { ResolvedTheme } from '../types/workspace';
import ShoeHeroViewer from './ShoeHeroViewer';

type LandingPageProps = {
  theme: ResolvedTheme;
  isAuthenticated: boolean;
  userLabel?: string;
  onToggleTheme: () => void;
  onStartUpload: () => void;
  onOpenProjects: () => void;
  onOpenSneakerEditor: () => void;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
};

const featureCards = [
  {
    eyebrow: '↑   INPUT',
    title: 'Upload & generate',
    description: 'Start with a JPG, PNG, multiple angles, or a prompt and turn it into a textured mesh.',
    icon: CloudUpload,
    tone: 'lime',
  },
  {
    eyebrow: '◇   VIEWPORT',
    title: 'Explore & inspect',
    description: 'Check the model with orbit controls, studio lighting, and watertight mesh diagnostics.',
    icon: Move3D,
    tone: 'sky',
  },
  {
    eyebrow: '↓   OUTPUT',
    title: 'Export freely',
    description: 'Choose GLB, OBJ, or scaled STL for web delivery, editing, or 3D printing.',
    icon: Download,
    tone: 'amber',
  },
];

const workflowCards = [
  {
    eyebrow: '01',
    title: 'Add an image',
    description: 'Use a clean product shot, upload multiple views, or start with a sample.',
  },
  {
    eyebrow: '02',
    title: 'Generate a model',
    description: 'Confirm AI object recognition, choose an engine, and follow every pipeline stage.',
  },
  {
    eyebrow: '03',
    title: 'Review and export',
    description: 'Inspect the mesh in 3D, calibrate millimeter dimensions, and download or send to OctoPrint.',
  },
];

const formatCards = [
  {
    eyebrow: 'GLB',
    title: 'Web & real-time',
    description: 'A compact single-file package with PBR mesh geometry and embedded textures.',
    icon: Box,
  },
  {
    eyebrow: 'OBJ',
    title: 'Editing & handoff',
    description: 'Standard geometry paired with material definitions and separate texture maps.',
    icon: Layers3,
  },
  {
    eyebrow: 'STL',
    title: '3D printing',
    description: 'Dimension-scaled and optionally repaired geometry ready for slicers and OctoPrint.',
    icon: Printer,
  },
];

const faqItems = [
  {
    question: 'What can I create with Transform2Shape?',
    answer:
      'Transform2Shape is built for product objects, footwear, furniture, collectibles, and studio prototypes. You can generate from a single photo, 2–4 multi-angle photos, or a descriptive text prompt.',
  },
  {
    question: 'Can I make a 3D-printable file?',
    answer:
      'Yes. You can inspect watertightness and disconnected shells in Model Inspection, enter real-world millimeter dimensions, run a hole-filled repair pass, and export a scaled STL or upload directly to OctoPrint.',
  },
  {
    question: 'Which file formats can I export?',
    answer:
      'Every finished model supports GLB for web and real-time engines, OBJ packages with materials and textures for 3D editors, and millimeter-scaled STL for slicing and 3D printing.',
  },
  {
    question: 'How is my workspace protected?',
    answer:
      'Workspaces are protected by Firebase Authentication (Google or Email & Password) with automatic inactivity timeouts, per-user project isolation, and private signed asset URLs.',
  },
];

export default function LandingPage({
  theme,
  isAuthenticated,
  userLabel,
  onToggleTheme,
  onStartUpload,
  onOpenProjects,
  onOpenSneakerEditor,
  onOpenSignIn,
  onOpenSignUp,
}: LandingPageProps) {
  const [activeNav, setActiveNav] = useState<'home' | 'features' | 'workflow' | 'about' | 'formats' | 'faq'>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const scrollToSection = (id: 'home' | 'features' | 'workflow' | 'about' | 'formats' | 'faq') => {
    setActiveNav(id);
    setMobileMenuOpen(false);
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="lp-shell" id="home">
      {/* Top Navigation Bar */}
      <header className="lp-nav">
        <button
          type="button"
          className="lp-brand"
          onClick={() => scrollToSection('home')}
        >
          <BrandLogoMark variant="landing" />
          <span>
            Transform<span className="lp-brand-accent">2</span>Shape
          </span>
        </button>

        <nav className="lp-links" aria-label="Landing sections">
          {(
            [
              ['home', 'Home'],
              ['features', 'Features'],
              ['workflow', 'Workflow'],
              ['about', 'Studio'],
              ['formats', 'Formats'],
              ['faq', 'FAQ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={activeNav === id ? 'is-active' : ''}
              onClick={() => scrollToSection(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="lp-nav-actions">
          <button
            type="button"
            className="lp-theme-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            <SunThemeIcon size={15} />
            <span className="lp-hide-xs">{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>

          {isAuthenticated ? (
            <button type="button" className="lp-cta-btn lp-pill-cta" onClick={onStartUpload}>
              <span>{userLabel ? `${userLabel} · Workspace` : 'Open Workspace'}</span>
              <span aria-hidden="true">→</span>
            </button>
          ) : (
            <>
              <button type="button" className="lp-signin-btn lp-hide-sm" onClick={onOpenSignIn}>
                Sign In
              </button>
              <button type="button" className="lp-cta-btn lp-pill-cta" onClick={onOpenSignUp}>
                <span>Get Started</span>
                <span aria-hidden="true">→</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="lp-mobile-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lp-mobile-menu">
            {(
              [
                ['home', 'Home'],
                ['features', 'Features'],
                ['workflow', 'Workflow'],
                ['about', 'Studio'],
                ['formats', 'Formats'],
                ['faq', 'FAQ'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={activeNav === id ? 'is-active' : ''}
                onClick={() => scrollToSection(id)}
              >
                {label}
              </button>
            ))}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSignIn();
                }}
              >
                Sign In
              </button>
            )}
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="lp-hero-wrap">
        <div className="lp-hero-ambient-glow" aria-hidden="true" />
        <img
          src="/images/neon-green-air-force-sneaker.webp"
          alt=""
          className="lp-bg-sneaker-float"
          aria-hidden="true"
        />

        <div className="lp-hero">
          <div className="lp-hero-copy">
            <div className="lp-kicker">
              <span className="t2s-dot t2s-dot-pulse" aria-hidden="true" />
              <span>IMAGE-TO-3D WORKSPACE</span>
            </div>

            <h1 className="lp-hero-title">
              <span className="lp-hero-line">From Image</span>
              <span className="lp-hero-line">
                To <span className="lp-hero-title-accent">3D</span> Reality.
              </span>
            </h1>

            <p className="lp-hero-subtitle">
              Turn a single product photo into an editable 3D model. Inspect it from every angle,
              refine the result, and export it in the format you need.
            </p>

            <div className="lp-hero-actions">
              <button type="button" className="lp-cta-btn lp-pill-cta" onClick={onStartUpload}>
                <span>Upload Your Image</span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="lp-secondary-hero-btn lp-pill-btn"
                onClick={() => scrollToSection('workflow')}
              >
                <span>See how it works</span>
                <span aria-hidden="true">↓</span>
              </button>
            </div>

            <div className="lp-format-summary">
              <span>JPG / PNG</span>
              <span className="lp-format-summary-arrow" aria-hidden="true">
                →
              </span>
              <span>GLB / OBJ / STL</span>
            </div>
          </div>

          <ShoeHeroViewer onOpenEditor={onOpenSneakerEditor} />
        </div>
      </section>

      {/* 01 / Features */}
      <section className="lp-band" id="features">
        <div className="lp-band-inner">
          <div className="lp-section-head">
            <div>
              <div className="lp-kicker">01 / BUILT FOR PRODUCT TEAMS</div>
              <h2 className="lp-section-title">One workspace, from photo to mesh</h2>
            </div>
            <p className="lp-section-lead">
              Go beyond one-click generation. Transform2Shape gives you interactive inspection,
              diagnostics, and calibrated export in one studio.
            </p>
          </div>

          <div className="lp-cards-grid">
            {featureCards.map((card) => {
              const Icon = card.icon;
              return (
                <article className="lp-card lp-card-elevated" key={card.title}>
                  <div className="lp-card-top">
                    <span className={`lp-card-iconbox lp-tone-${card.tone}`}>
                      <Icon size={18} />
                    </span>
                    <span className="lp-card-eyebrow">{card.eyebrow}</span>
                  </div>
                  <h3 className="lp-card-title">{card.title}</h3>
                  <p className="lp-card-desc">{card.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Cat Mascot Showcase Section (#about) */}
      <section className="lp-band lp-band-shell" id="about">
        <div className="lp-band-inner">
          <div className="lp-mascot-section">
            <div className="lp-mascot-copy">
              <div className="lp-kicker">
                <span className="t2s-dot" aria-hidden="true" />
                <span>YOUR OBJECT, IN ITS ELEMENT</span>
              </div>
              <h2 className="lp-section-title">
                A friendly face
                <br />
                for your 3D studio.
              </h2>
              <p className="lp-mascot-desc">
                Meet Shape, your workspace companion. From your first upload to your final export,
                every project starts with clarity, precision, and real-time 3D feedback.
              </p>

              <ul className="lp-mascot-list">
                <li>
                  <span className="lp-check-badge">
                    <Check size={13} />
                  </span>
                  <span>Start with a single photo, multi-angle set, or prompt</span>
                </li>
                <li>
                  <span className="lp-check-badge">
                    <Check size={13} />
                  </span>
                  <span>Explore your model in the interactive 3D editor</span>
                </li>
                <li>
                  <span className="lp-check-badge">
                    <Check size={13} />
                  </span>
                  <span>Export GLB, OBJ, or print-ready STL with confidence</span>
                </li>
              </ul>

              <div>
                <button type="button" className="lp-cta-btn lp-pill-cta" onClick={onStartUpload}>
                  <span>Open the workspace</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            <div className="lp-mascot-window">
              <div className="lp-window-bar">
                <span>
                  <i className="lp-window-dot" />
                  TRANSFORM2SHAPE / YOUR STUDIO
                </span>
                <span>CREATIVE COMPANION</span>
              </div>

              <div className="lp-mascot-stage">
                <div className="lp-mascot-halo" aria-hidden="true" />
                <img
                  src="/images/cat-mascot.webp"
                  alt="Shape, the Transform2Shape 3D studio mascot"
                  className="lp-mascot-img"
                  draggable={false}
                />
                <span className="lp-mascot-badge">
                  <Sparkles size={13} />
                  <span>Shape · Studio companion</span>
                </span>
              </div>

              <div className="lp-window-footer">
                <span>
                  <CloudUpload size={13} /> Upload
                </span>
                <span>
                  <Layers3 size={13} /> Explore
                </span>
                <span>
                  <Download size={13} /> Export
                </span>
                <span className="lp-window-ready">
                  <span className="t2s-dot t2s-dot-pulse" /> READY
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / The Workflow */}
      <section className="lp-band" id="workflow">
        <div className="lp-band-inner">
          <div className="lp-section-head">
            <div>
              <div className="lp-kicker">02 / THE WORKFLOW</div>
              <h2 className="lp-section-title">From source image to export in three steps</h2>
            </div>
            <button
              type="button"
              className="lp-secondary-hero-btn lp-pill-btn"
              onClick={onStartUpload}
            >
              <span>Start a project</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <div className="lp-cards-grid">
            {workflowCards.map((card) => (
              <article className="lp-card lp-card-elevated" key={card.title}>
                <div className="lp-step-num">{card.eyebrow}</div>
                <h3 className="lp-card-title">{card.title}</h3>
                <p className="lp-card-desc">{card.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 03 / Open Formats */}
      <section className="lp-band lp-band-shell" id="formats">
        <div className="lp-band-inner">
          <div className="lp-kicker">03 / OPEN FORMATS</div>
          <h2 className="lp-section-title">Take your model wherever you work</h2>
          <div className="lp-cards-grid">
            {formatCards.map((card) => {
              const Icon = card.icon;
              return (
                <article className="lp-card lp-card-elevated" key={card.title}>
                  <div className="lp-card-top">
                    <span className="lp-card-iconbox lp-tone-lime">
                      <Icon size={18} />
                    </span>
                    <span className="lp-card-eyebrow">{card.eyebrow}</span>
                  </div>
                  <h3 className="lp-card-title">{card.title}</h3>
                  <p className="lp-card-desc">{card.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 04 / Professional FAQ Dropdown Section */}
      <section className="lp-band" id="faq">
        <div className="lp-band-inner">
          <div className="lp-faq-grid">
            <div className="lp-faq-intro">
              <div className="lp-kicker">
                <span className="t2s-dot" aria-hidden="true" />
                <span>GOOD TO KNOW</span>
              </div>
              <h2 className="lp-section-title">
                Questions before
                <br />
                you dive in?
              </h2>
              <p className="lp-section-lead">
                Helpful answers on supported inputs, print-ready repairs, export formats, and
                account security.
              </p>
            </div>

            <div className="lp-faq-list">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.question} className={`lp-faq-item ${isOpen ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="lp-faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    >
                      <span>{item.question}</span>
                      <ChevronDown size={17} className="lp-faq-chevron" />
                    </button>
                    {isOpen && <div className="lp-faq-answer">{item.answer}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final Emerald Glow CTA Card with subtle floating sneaker background */}
      <section className="lp-band">
        <div className="lp-band-inner" style={{ paddingTop: 12, paddingBottom: 56 }}>
          <div className="lp-final-cta">
            <img
              src="/images/neon-green-air-force-sneaker.webp"
              alt=""
              className="lp-final-cta-bg-sneaker"
              aria-hidden="true"
            />
            <div className="lp-final-cta-inner">
              <div className="lp-kicker" style={{ justifyContent: 'center' }}>
                <span className="t2s-dot t2s-dot-pulse" aria-hidden="true" />
                <span>YOUR NEXT IDEA IS READY</span>
              </div>
              <h2 className="lp-final-cta-title">
                Make something
                <br />
                <span className="lp-hero-title-accent">you can turn around.</span>
              </h2>
              <p className="lp-final-cta-sub">
                Start with a photo, an idea, or a few different angles.
              </p>
              <div className="lp-final-cta-actions">
                <button type="button" className="lp-cta-btn lp-pill-cta" onClick={onStartUpload}>
                  <span>Get started</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button type="button" className="lp-cta-text-link" onClick={onOpenProjects}>
                  Explore your projects
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <button
            type="button"
            className="lp-brand"
            onClick={() => scrollToSection('home')}
          >
            <BrandLogoMark variant="landing" />
            <span>
              Transform<span className="lp-brand-accent">2</span>Shape
            </span>
          </button>

          <span className="lp-footer-copy">© 2026 Transform2Shape</span>
          <span className="lp-footer-tagline">Create &nbsp;·&nbsp; Inspect &nbsp;·&nbsp; Export</span>
        </div>
      </footer>
    </div>
  );
}

import { ArrowDown, ArrowRight, Box, Check, ChevronDown, CloudUpload, Download, Layers3, Move3D, Printer, ShieldCheck, Sparkles, WandSparkles } from 'lucide-react';
import ShoeHeroViewer from './ShoeHeroViewer';
import './landing.css';

type Props = { onCreate: () => void; onProjects: () => void };

const highlights = [
  { icon: <CloudUpload/>, title: 'Start with what you have', copy: 'Upload one product photo, add multiple angles, or describe a fresh idea in words.' },
  { icon: <Move3D/>, title: 'Inspect in a real 3D space', copy: 'Orbit, zoom, switch materials, and understand your model before you export.' },
  { icon: <Layers3/>, title: 'Know what is inside', copy: 'Review mesh statistics, disconnected parts, and watertightness at a glance.' },
  { icon: <Download/>, title: 'Take your model anywhere', copy: 'Export GLB, OBJ, or a repaired, dimension-scaled STL for your next step.' },
];

const steps = [
  ['01', 'Bring an idea', 'Drop in a clear photo, share several views, or describe the object you want to make.'],
  ['02', 'Build the shape', 'Choose a quick draft or a detailed studio generation and follow its progress.'],
  ['03', 'Explore & export', 'Inspect the result in 3D, set real-world dimensions, then download or send it to OctoPrint.'],
];

const faqs = [
  ['What can I create?', 'Transform2Shape is designed for product objects and concepts such as footwear, decor, toys, and accessories. Results depend on the photo coverage and object complexity.'],
  ['Can I make a 3D-printable file?', 'You can export STL and review mesh readiness. A repair pass is available where supported; always check scale, wall thickness, and print settings in your slicer.'],
  ['Which files can I export?', 'The workspace supports GLB for web and 3D apps, OBJ packages for textured workflows, and STL for 3D printing.'],
];

export default function LandingPage({ onCreate, onProjects }: Props) {
  return <div className="landing-home" id="home">
    <section className="lp-hero">
      <div className="lp-hero-copy">
        <span className="lp-kicker"><i/> IMAGE TO 3D · MADE EXPLORABLE</span>
        <h1>From image<br/>to <em>3D reality.</em></h1>
        <p>Turn a product photo or an idea into an editable 3D asset. Shape the details, inspect every angle, and export with confidence.</p>
        <div className="lp-actions"><button className="primary-button" onClick={onCreate}>Create your 3D model <ArrowRight size={17}/></button><button className="lp-link" onClick={() => document.querySelector('#how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>See how it works <ArrowDown size={14}/></button></div>
        <div className="lp-proof"><span><Check/> Private project storage</span><span><Check/> GLB · OBJ · STL</span><span><Check/> Interactive 3D viewer</span></div>
      </div>
      <div className="lp-stage"><div className="lp-stage-glow"/><div className="lp-orbit lp-orbit-a"/><div className="lp-orbit lp-orbit-b"/><ShoeHeroViewer/><div className="lp-stage-corner lp-corner-tl"/><div className="lp-stage-corner lp-corner-br"/><div className="lp-stage-label"><span className="lp-mini-logo"><Box size={16}/></span><span><b>Neon Green Air Force</b><small>Move pointer · Interactive perspective</small></span><span className="lp-ready"><i/> VIEW</span></div></div>
      <div className="lp-hero-foot"><span>BUILT FOR CREATORS, DESIGNERS & MAKERS</span><span>01 — 03</span></div>
    </section>

    <section className="lp-trust-strip" aria-label="Platform capabilities"><span><ShieldCheck/> Private by design</span><i/><span><WandSparkles/> AI-assisted creation</span><i/><span><Printer/> Print workflow ready</span><i/><span><Layers3/> Multiple export formats</span></section>

    <section className="lp-section lp-features" id="features"><div className="lp-section-heading"><div><span className="lp-kicker"><i/> A COMPLETE CREATION WORKSPACE</span><h2>Everything between<br/>the photo and the file.</h2></div><p>Go beyond a one-click generation. Transform2Shape gives you the tools to create, understand, and use each model.</p></div><div className="lp-feature-grid">{highlights.map((item, index) => <article className="lp-feature-card" key={item.title}><span className="lp-feature-index">0{index + 1}</span><span className="lp-feature-icon">{item.icon}</span><h3>{item.title}</h3><p>{item.copy}</p><ArrowRight className="lp-feature-arrow" size={16}/></article>)}</div></section>

    <section className="lp-showcase" id="about"><div className="lp-showcase-copy"><span className="lp-kicker"><i/> YOUR OBJECT, IN ITS ELEMENT</span><h2>A friendly face<br/>for your 3D studio.</h2><p>Meet Shape, your workspace companion. From your first upload to your final export, every project starts with a little curiosity.</p><ul><li><Check/> Start with a photo or idea</li><li><Check/> Explore your model in the 3D workspace</li><li><Check/> Export GLB, OBJ, or STL</li></ul><button className="secondary-button" onClick={onCreate}>Open the workspace <ArrowRight size={15}/></button></div><div className="lp-showcase-window"><div className="lp-window-bar"><span><i/> TRANSFORM2SHAPE / YOUR STUDIO</span><span>CREATIVE COMPANION</span></div><div className="lp-mascot-stage"><div className="lp-mascot-glow"/><img src="/images/cat-mascot.webp" alt="Shape, the Transform2Shape mascot"/><span className="lp-mascot-badge"><Sparkles size={13}/> Shape · Studio companion</span></div><div className="lp-window-controls"><span><CloudUpload/> Upload</span><span><Layers3/> Explore</span><span><Download/> Export</span><span className="lp-control-status"><i/> READY</span></div></div></section>

    <section className="lp-section lp-process" id="how-it-works"><div className="lp-section-heading"><div><span className="lp-kicker"><i/> THREE STEPS TO SOMETHING REAL</span><h2>Simple to start.<br/>Powerful to finish.</h2></div><button className="secondary-button" onClick={onCreate}>Start a project <ArrowRight size={15}/></button></div><div className="lp-steps">{steps.map(([number, title, copy]) => <article className="lp-step" key={number}><span>{number}</span><div><h3>{title}</h3><p>{copy}</p></div><ArrowRight size={17}/></article>)}</div></section>

    <section className="lp-export-band"><div className="lp-export-art"><div className="lp-export-orbit"/><div className="lp-cube"><Box size={78} strokeWidth={1}/></div><span className="lp-format lp-format-glb">GLB</span><span className="lp-format lp-format-obj">OBJ</span><span className="lp-format lp-format-stl">STL</span></div><div className="lp-export-copy"><span className="lp-kicker"><i/> READY FOR WHAT'S NEXT</span><h2>One model.<br/><em>More possibilities.</em></h2><p>Move from a browser preview into a 3D design tool, share a lightweight GLB, or prepare an STL for your slicer and printer.</p><div className="lp-export-chips"><span><Box/> GLB · Web & apps</span><span><Layers3/> OBJ · Textures</span><span><Printer/> STL · 3D print</span></div></div></section>

    <section className="lp-section lp-faq" id="faq"><div className="lp-faq-intro"><span className="lp-kicker"><i/> GOOD TO KNOW</span><h2>Questions before<br/>you dive in?</h2><p>Some useful details to help set expectations for your first model.</p></div><div className="lp-faq-list">{faqs.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={17}/></summary><p>{answer}</p></details>)}</div></section>

    <section className="lp-final-cta"><span className="lp-kicker"><i/> YOUR NEXT IDEA IS READY</span><h2>Make something<br/><em>you can turn around.</em></h2><p>Start with a photo, an idea, or a few different angles.</p><button className="primary-button" onClick={onCreate}>Get started <ArrowRight size={17}/></button><button className="lp-cta-projects" onClick={onProjects}>Explore your projects</button></section>
  </div>;
}

export function AxisGizmo() {
  return <div className="axis-gizmo" aria-label="3D axes: X red, Y green, Z blue"><svg viewBox="0 0 94 92" role="img" aria-hidden="true"><defs><marker id="axis-arrow-x" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5Z" fill="#ff665d"/></marker><marker id="axis-arrow-y" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5Z" fill="#79e393"/></marker><marker id="axis-arrow-z" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5Z" fill="#67a7ff"/></marker></defs><circle cx="46" cy="48" r="3" fill="#e8eee6"/><line x1="46" y1="48" x2="79" y2="64" stroke="#ff665d" strokeWidth="2" markerEnd="url(#axis-arrow-x)"/><line x1="46" y1="48" x2="14" y2="65" stroke="#79e393" strokeWidth="2" markerEnd="url(#axis-arrow-y)"/><line x1="46" y1="48" x2="46" y2="10" stroke="#67a7ff" strokeWidth="2" markerEnd="url(#axis-arrow-z)"/><text x="81" y="70" fill="#ff8b84">X</text><text x="5" y="74" fill="#92efaa">Y</text><text x="43" y="9" fill="#8ebcff">Z</text></svg></div>;
}

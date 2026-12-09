<div align="center">
  <img src="apps/web/public/transform2shape-logo.svg" width="92" height="92" alt="Transform2Shape Logo" />
  <h1>Transform2Shape</h1>
  <p><strong>Turn a product photo, multi-angle set, or text prompt into an editable, 3D-printable asset.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Three.js-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React + Three.js" />
    <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js + Express" />
    <img src="https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB Atlas" />
    <img src="https://img.shields.io/badge/Storage-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/GPU%20Worker-Python%20%2B%20PyTorch-EE4C2C?style=flat-square&logo=pytorch&logoColor=white" alt="PyTorch GPU Worker" />
  </p>

  <img src="docs/pipeline.svg" alt="Transform2Shape 4-Stage Pipeline" width="100%" />
</div>

---

## Overview

**Transform2Shape (CS-02)** is a full-stack AI 3D reconstruction platform. Users can upload a single JPG/PNG photo, upload 2–4 multi-view angles, or enter a text prompt, inspect the resulting textured 3D model in an interactive Three.js studio, and export production-ready **GLB**, **OBJ+MTL (ZIP)**, **STL**, or **automatically repaired watertight STL** files—with direct **OctoPrint** 3D-printer upload support.

### Key Capabilities

| Feature | Implementation |
| :--- | :--- |
| **Hybrid 3D Engines** | **TRELLIS** (single & multi-image), **NVIDIA NIM `microsoft/trellis`** (text-to-3D + FLUX fallback), **Local TripoSR** on Colab/Kaggle T4 GPU (unlimited free draft fallback), and **Tripo v3 API** auto-fallback |
| **CV Preprocessing & QA** | EXIF orientation fix, `rembg` (`u2net`) background removal, ~15% square cutout padding, and OpenCV checks (blur, border cropping, mask area) |
| **AI Object Recognition** | **Gemini Vision** identifies the object, suggests photo tips, estimates real-world dimensions (`L × W × H` in mm), and translates mesh diagnostics |
| **Interactive 3D Studio** | Three.js `OrbitControls` with `RoomEnvironment` PBR lighting, **Material / Solid / Clay / Wireframe** modes, camera presets, and lighting exposure controls |
| **Mesh Repair & 3D Printing** | `trimesh` validation (`triangles`, `components`, `isWatertight`), non-destructive STL repair (`fill_holes`, `fix_winding`, `fix_normals`, largest component), mm scaling, and **OctoPrint** integration |
| **Auth & Cloud Storage** | Firebase Authentication (`userId` job isolation), MongoDB Atlas job queue with atomic worker leases, and private Supabase Storage signed URLs |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client ["React Web App (Vercel · Vite + Three.js)"]
        UI[Upload / Multi-View / Text UI]
        Viewer[Three.js PBR Inspector<br/>Material · Clay · Wireframe]
    end

    subgraph Backend ["Node.js + Express API (Render)"]
        API[REST API<br/>/api/jobs + Firebase Auth]
        AI[Gemini Vision Assistant<br/>Object + Size Estimation]
        Fallback[Auto-Fallback Watcher<br/>Tripo v3 API]
    end

    subgraph Data ["Managed Cloud Services"]
        DB[(MongoDB Atlas<br/>Jobs + Worker Leases)]
        Store[(Supabase Storage<br/>Private Signed Assets)]
    end

    subgraph Worker ["GPU Worker (Colab / Kaggle T4)"]
        CV[CV Pipeline<br/>Pillow + OpenCV + rembg]
        Gen[3D Engines<br/>TRELLIS · TripoSR · NVIDIA NIM]
        Mesh[Trimesh QA & Repair<br/>GLB / OBJ ZIP / STL / Repaired STL]
    end

    UI -->|1. Upload / Prompt| API
    API -->|2. Store Source| Store
    API -->|3. Identify + Est. Size| AI
    API -->|4. Queue Job| DB

    Worker -->|5a. Atomic Claim + Lease| DB
    Store -->|6a. Download Input| CV
    CV --> Gen --> Mesh
    Mesh -->|7a. Upload Outputs| Store
    Mesh -->|8a. Mark READY| DB

    Fallback -.->|5b. If Unclaimed >15s| DB
    Fallback -.->|6b. Generate & Store| Store

    UI -->|9. Poll Status & Signed URLs| API
    Store -->|10. Stream GLB / STL| Viewer
```

---

## Repository Structure

```text
Tranasform2Shape-image-to-3d/
├── .github/workflows/
│   ├── ci.yml                     # Automated builds for web, api, and worker syntax checks
│   └── deploy.yml                 # Automated Vercel (web) + Render (api) deployment
├── apps/
│   ├── web/                       # React + Vite + TypeScript + Three.js frontend
│   └── api/                       # Express + Mongoose + Supabase + Gemini + Tripo backend
├── workers/
│   └── reconstruction/            # Python GPU worker (TRELLIS, TripoSR, NVIDIA NIM, Trimesh)
│       ├── colab_worker.ipynb     # Ready-to-run Colab & Kaggle T4 notebook
│       ├── worker.py              # MongoDB polling loop + 30s lease heartbeat
│       ├── requirements.txt       # Python dependencies
│       └── pipeline/              # preprocess.py, reconstruct.py, validate.py, export.py
├── contracts/
│   └── job.schema.json            # Shared MongoDB job contract
├── benchmarks/
│   ├── manifest.csv               # Test object manifest
│   └── results.csv                # Latency & quality benchmark log
└── docs/
    └── pipeline.svg               # README pipeline diagram
```

---

## Local Development

### Prerequisites
- **Node.js 20+**
- **MongoDB Atlas** cluster (allow `0.0.0.0/0` in Network Access if connecting from Colab/Kaggle)
- **Supabase** project with a private Storage bucket
- **Firebase** project (Authentication enabled for Email/Password and Google)
- Optional keys: `GEMINI_API_KEY`, `HF_TOKEN`, `NVIDIA_API_KEY`, `TRIPO_API_KEY`

### 1. Backend (`apps/api`)
```bash
cd apps/api
cp .env.example .env
# Fill in MONGODB_URI, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET,
# FIREBASE_PROJECT_ID, GEMINI_API_KEY, and TRIPO_API_KEY
npm install
npm run dev
```
The API listens on `http://localhost:4000`.

### 2. Frontend (`apps/web`)
```bash
cd apps/web
cp .env.example .env
# Fill in VITE_API_URL=http://localhost:4000 and your VITE_FIREBASE_* config
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. GPU Worker (`workers/reconstruction/colab_worker.ipynb`)
1. Open [colab_worker.ipynb](workers/reconstruction/colab_worker.ipynb) in **Google Colab** or **Kaggle** with a **T4 GPU** runtime.
2. Add your secrets (`MONGODB_URI`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, `HF_TOKEN`, `NVIDIA_API_KEY`).
3. Run **Step 1 → Step 2 → Step 6** (`worker.py` polls `transform2shape.jobs` every 2 seconds).

---

## Production Deployment (Vercel + Render)

### Frontend on Vercel (`apps/web`)
1. Import this repository in [Vercel](https://vercel.com/).
2. Set **Root Directory** to `apps/web`.
3. Configure build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add Environment Variables:
   - `VITE_API_URL` = `https://<your-render-api>.onrender.com`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`

### Backend on Render (`apps/api`)
1. Create a **New Web Service** on [Render](https://render.com/) connected to this repository.
2. Set **Root Directory** to `apps/api`.
3. Configure build & start commands:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
4. Add Environment Variables:
   - `NODE_ENV=production`
   - `PORT=4000`
   - `WEB_ORIGIN=https://<your-vercel-app>.vercel.app`
   - `MONGODB_URI`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`
   - `FIREBASE_PROJECT_ID`, `GEMINI_API_KEY`, `TRIPO_API_KEY`, `COLAB_FALLBACK_TIMEOUT_MS=15000`

### Automated GitHub Actions (`.github/workflows/`)
- **[ci.yml](.github/workflows/ci.yml)** runs on every push/PR to `main` to verify `apps/web`, `apps/api`, and `workers/reconstruction/` build/compile cleanly.
- **[deploy.yml](.github/workflows/deploy.yml)** automatically deploys to Vercel and triggers Render on push to `main` once you add these GitHub Repository Secrets:
  - `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
  - `RENDER_DEPLOY_HOOK_URL`

---

<div align="center">
  <sub>Built for the SimplyOne Hackathon (CS-02) · From pixels to possibilities.</sub>
</div>

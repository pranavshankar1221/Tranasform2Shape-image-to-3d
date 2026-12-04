# Transform2Shape (CS-02)

> **Turn a product photo into an editable 3D asset. Inspect it from every angle before you export.**

Transform2Shape is an AI-powered web application built for the **SimplyOne Hackathon (CS-02)**. It converts a single JPG/PNG photo of an object into a textured, interactive 3D asset with side-by-side inspection, AI object recognition, mesh diagnostics, and multi-format exports (GLB, OBJ, STL).

## Key Features
- **Hybrid 3D Engine:** Runs self-hosted **TripoSR** on a Google Colab T4 GPU for fast drafts (~3–5s), with automatic failover and Studio/Text-to-3D/Multi-View support via **Tripo API v2.5**.
- **Computer Vision Pipeline:** Automated EXIF normalization, `rembg` foreground isolation, and OpenCV input quality checks (edge cropping, mask area, blur).
- **AI Recognition & Estimation:** Uses Gemini/Groq Vision to identify the object, estimate real-world dimensions, and translate mesh diagnostics into plain-English advice.
- **Interactive 3D Inspector:** Side-by-side comparison of the original photo against the 3D mesh with **Textured / Clay** toggles and **Front / Side / Back** camera presets.
- **Mesh Diagnostics & Exports:** Powered by `Trimesh` to inspect triangle count, components, and watertightness. Exports **GLB**, **OBJ+MTL (ZIP)**, and user-scaled **STL** (with optional mesh repair).

## Architecture
- **Web (`apps/web`):** React, TypeScript, Vite, Three.js
- **API (`apps/api`):** Node.js, Express, MongoDB Atlas, Supabase Storage
- **GPU Worker (`workers/reconstruction`):** Python, PyTorch + CUDA, TripoSR, `rembg`, OpenCV, `Trimesh`

## Quick Start

### 1. Prerequisites
- Node.js 18+
- MongoDB Atlas cluster & Supabase private storage bucket
- Google Colab account (T4 GPU runtime)
- API Keys: Tripo API (fallback/bonus), Gemini or Groq API (recognition)

### 2. Configure Environment
Copy `.env.example` into `apps/api/.env` and `apps/web/.env` and fill in your credentials.

### 3. Run the Web App & API
```bash
# Terminal 1 — Express API
cd apps/api
npm install
npm run dev

# Terminal 2 — React Frontend
cd apps/web
npm install
npm run dev
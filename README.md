# Transform2Shape (CS-02)

> Turn a product photo into an editable 3D asset. Inspect it from every angle before you export.

Transform2Shape turns product photos into editable 3D assets. The project is split between the React product experience and API (`apps/`) and the reconstruction worker (`workers/reconstruction/`).

## Run the web and API

Requirements: Node.js 18+, a MongoDB database, and a Supabase project with a **private** bucket named `transform2shape-assets` (or set another bucket name in the API environment).

1. Copy `apps/api/.env.example` to `apps/api/.env` and set `MONGODB_URI`, `SUPABASE_URL`, the server-only `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `TRIPO_API_KEY`. The API loads `apps/api/.env` first and then fills missing values from the repository root `.env`. Gemini powers object recognition and mesh advice (`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`); Tripo powers Studio generation and the queued-job fallback.
2. In one terminal:

   ```bash
   cd apps/api
   npm install
   npm run dev
   ```

3. In another terminal:

   ```bash
   cd apps/web
   npm install
   npm run dev
   ```

The API listens on port 4000 by default; the web app uses `http://localhost:4000`. Override the frontend URL with `VITE_API_URL` in `apps/web/.env`. The API accepts a multipart JPG or PNG image in the `image` field at `POST /api/jobs`. Draft jobs are claimed by Colab; Studio jobs start Tripo v3.5 immediately. Gemini recognition is returned as `recognition` in the `202` response. Poll `GET /api/jobs/:id` for job state, warnings, mesh metrics, a plain-English readiness summary, and expiring signed asset URLs. Draft jobs still `QUEUED` and unclaimed after 15 seconds are atomically switched to Tripo. If Gemini is unavailable, generation continues and the API supplies a fallback mesh summary. `GET /health` is a basic process health check.

The Upload screen supports single-image Draft/Studio generation, text prompts, and 2–4 labeled image angles. The Three.js viewer includes a PBR-friendly room environment, ACES tone mapping, Clay and wireframe views, camera presets, and adjustable lighting. My Projects keeps the most recent job IDs in the current browser; it is not a cross-device account library.

The Inspect workspace offers GLB, OBJ ZIP, base STL, and (when provided by the worker) repaired STL exports. STL coordinates are scaled to the edited length, width, and height in millimeters; STL itself does not encode units. Current Tripo Studio/text/multi-image generation returns GLB only, so STL and OctoPrint actions are available for worker jobs that have an STL asset.

To send a worker STL to OctoPrint, choose **Send to OctoPrint** from Inspect and enter the printer's base URL and API key. The API uploads a repaired STL when available, otherwise the base STL, through OctoPrint's `/api/files/local` endpoint. The request never selects or starts a print, the key is not stored, and for safety the API only connects to private network addresses. The OctoPrint server must be reachable from the machine running the API. Use a test printer or non-production API key when first connecting.

The landing page includes a procedural 3D shoe preview when the optional `/fixtures/sample.glb` fixture is not present.

## Architecture

- **Web (`apps/web`)**: React, TypeScript, Vite, Tailwind CSS, Three.js (`GLTFLoader`, `OrbitControls`).
- **API (`apps/api`)**: Node.js, Express, TypeScript, Mongoose, Supabase private object storage.
- **Reconstruction (`workers/reconstruction`)**: Member B's Python worker and 3D processing pipeline.
- **Shared contract (`contracts/job.schema.json`)**: job states, engine/mode values, assets, diagnostics, and worker lease.

The shared API contract currently defines `triposr_colab` and `tripo_api_v3`. Core upload/generation/inspection, recognition, diagnostics, exports, viewer controls, fallback routing, text/multi-image generation, project history, settings, and OctoPrint STL upload are implemented. See `PLAN.md` for remaining cross-device, hardware, and demo verification tasks.

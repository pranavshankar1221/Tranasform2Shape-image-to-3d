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

The Inspect export menu downloads GLB and OBJ ZIP assets through the API. For local Colab jobs, it can also download an STL scaled to the edited length, width, and height in millimeters. The STL endpoint rescales the worker mesh to the requested bounding dimensions; STL itself does not encode its units. Tripo-generated Studio/fallback jobs currently provide GLB only.

The Three.js viewer loads `/fixtures/sample.glb`. Put a Member B sample at `apps/web/public/fixtures/sample.glb` to preview it. The current workspace does not include that fixture yet; the viewer displays a clear placeholder until it is added.

## Architecture

- **Web (`apps/web`)**: React, TypeScript, Vite, Tailwind CSS, Three.js (`GLTFLoader`, `OrbitControls`).
- **API (`apps/api`)**: Node.js, Express, TypeScript, Mongoose, Supabase private object storage.
- **Reconstruction (`workers/reconstruction`)**: Member B's Python worker and 3D processing pipeline.
- **Shared contract (`contracts/job.schema.json`)**: job states, engine/mode values, assets, diagnostics, and worker lease.

The shared API contract currently defines `triposr_colab` and `tripo_api_v3`. The Phase 1–4 foundation, upload/generation/inspection flow, object recognition, mesh diagnostics, viewer controls, exports, and queued-job provider fallback are implemented.

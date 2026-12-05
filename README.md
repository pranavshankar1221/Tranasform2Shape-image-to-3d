# Transform2Shape (CS-02)

> Turn a product photo into an editable 3D asset. Inspect it from every angle before you export.

Transform2Shape turns product photos into editable 3D assets. The project is split between the React product experience and API (`apps/`) and the reconstruction worker (`workers/reconstruction/`).

## Phase 1: run the web and API scaffolds

Requirements: Node.js 18+, a MongoDB database, and a Supabase project with a **private** bucket named `transform2shape-assets` (or set another bucket name in the API environment).

1. Copy `apps/api/.env.example` to `apps/api/.env` and set `MONGODB_URI`, `SUPABASE_URL`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`.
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

The API listens on port 4000 by default; the web app uses `http://localhost:4000`. Override the frontend URL with `VITE_API_URL` in `apps/web/.env`. The API accepts a multipart JPG or PNG image in the `image` field at `POST /api/jobs`, then returns `202 { jobId, status }`. Poll `GET /api/jobs/:id` for job state and expiring signed asset URLs. `GET /health` is a basic process health check.

The Three.js viewer loads `/fixtures/sample.glb`. Put a Member B sample at `apps/web/public/fixtures/sample.glb` to preview it. The current workspace does not include that fixture yet; the viewer displays a clear placeholder until it is added.

## Architecture

- **Web (`apps/web`)**: React, TypeScript, Vite, Tailwind CSS, Three.js (`GLTFLoader`, `OrbitControls`).
- **API (`apps/api`)**: Node.js, Express, TypeScript, Mongoose, Supabase private object storage.
- **Reconstruction (`workers/reconstruction`)**: Member B's Python worker and 3D processing pipeline.
- **Shared contract (`contracts/job.schema.json`)**: job states, engine/mode values, assets, diagnostics, and worker lease.

The shared API contract currently defines `triposr_colab` and `tripo_api_v3`. AI recognition, the generation workspace/polling flow, provider fallback, and export controls are planned for later phases.

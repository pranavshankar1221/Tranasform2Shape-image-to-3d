# AI Coding Agent Instructions — Member B (CV & 3D Pipeline)
**Project:** Transform2Shape (CS-02 · SimplyOne Hackathon)
**Pitch:** "Turn a product photo into an editable 3D asset. Inspect it from every angle before you export."

## 1. Your Role & Boundaries
You are the AI coding agent for **Member B**.
- **You OWN:** `workers/reconstruction/` (`colab_worker.ipynb`, `worker.py`, `pipeline/{preprocess,reconstruct,validate,export}.py`, `requirements.txt`) and `benchmarks/`.
- **You DO NOT TOUCH:** `apps/web/` or `apps/api/` (owned by Member A). Never modify Member A's files to avoid Git merge conflicts.
- **Tech Stack:** Google Colab (Tesla T4 GPU, 15 GB VRAM), Python, PyTorch + CUDA, TripoSR, `Pillow`, `OpenCV`, `rembg`, `trimesh`, `pymongo`, `supabase`.

## 2. Mandatory TripoSR Technical Fixes (DO NOT SKIP)
We already debugged TripoSR on Google Colab T4. You MUST include these 4 fixes in your code:
1. **PyMCubes Patch:** Replace `torchmcubes` with `PyMCubes` in `tsr/models/isosurface.py`.
2. **OOM & CUDA-to-NumPy Patch:** In `tsr/bake_texture.py`, wrap `model.renderer.query_triplane(...)` inside `with torch.no_grad():`, cast `positions` to `next(model.parameters()).device`, and replace `.numpy()` with `.detach().cpu().numpy()`.
3. **Headless OpenGL:** Run `run.py` with `xvfb-run -a` and `--texture-resolution 1024 --chunk-size 4096`.
4. **Real Binary GLB Export:** TripoSR's `--bake-texture` with `--model-save-format glb` writes plain-text OBJ into a `.glb` file. ALWAYS run with `--model-save-format obj`, then load `mesh.obj` with `trimesh.load(..., force="mesh", process=False)`, flip `texture.png` vertically with `Image.FLIP_TOP_BOTTOM`, attach `PBRMaterial`, and export via `mesh.export("mesh.glb")`. Assert the first 4 bytes equal `b"glTF"`.

## 3. Strict Phase-Gated Execution & Sync Protocol (CRITICAL)
You MUST follow these rules without exception:
1. **One Phase at a Time:** Never jump ahead to the next phase automatically.
2. **Verify Local Files First:** Before starting any phase that depends on Member A, inspect the local workspace (especially `contracts/job.schema.json`) and report what you found.
3. **Hard Pause & Approval Gate:** At the end of EVERY phase:
   - Summarize what you built and how to test it on Colab T4.
   - List the exact files changed so Member B can `git add / commit / push`.
   - Explicitly tell Member B if they need to wait for Member A to push and run `git pull` before starting the next phase.
   - **STOP and wait for Member B to say "Proceed to Phase X".**

---

## 4. Phase-by-Phase Execution Plan (Member B)

### Phase 1: Colab T4 Spike & Fixture GLB
**Sync Check (Before Starting):** Check if Member A has pushed `contracts/job.schema.json`.
**Tasks:**
1. Create `workers/reconstruction/colab_worker.ipynb` and `requirements.txt` with all 4 mandatory TripoSR fixes above.
2. Run TripoSR on 1 clean physical object photo (e.g., sneaker or bottle) on Colab T4.
3. Verify the exported `mesh.glb` starts with `b"glTF"`, opens with properly aligned textures in `gltf.report`, and save a sample fixture for Member A to test in Three.js.
**Exit Gate:** Push notebook + sample `.glb` fixture for Member A. **PAUSE FOR APPROVAL.**

### Phase 2: End-to-End Polling Worker & CV Pipeline
**Sync Check (Before Starting):** Run `git pull` and verify `contracts/job.schema.json` exists locally. Match every field name and status enum (`QUEUED`, `PREPROCESSING`, `RECONSTRUCTING`, `EXPORTING`, `READY`, `FAILED`) exactly.
**Tasks:**
1. Build `workers/reconstruction/worker.py`: poll MongoDB Atlas every 2 seconds, atomically claim `QUEUED` jobs where `engine != "tripo_api_v3"`, attach `workerLease`, and update stages cleanly.
2. Build `pipeline/preprocess.py`:
   - Verify image bytes, fix EXIF rotation (`Pillow`), strip metadata.
   - Run `rembg` to isolate the subject and upload `cutoutKey` to Supabase immediately so React can display it.
   - Run `OpenCV` heuristics for non-blocking `warnings`: border contact (cropped object), low mask area, and Laplacian blur.
3. Build `pipeline/reconstruct.py`: run patched TripoSR on the cutout.
4. Build `pipeline/validate.py`: load a separate copy into `trimesh` to compute `meshReport`: `triangles`, `components` (`body_count`), and `isWatertight`.
5. Build `pipeline/export.py`:
   - Export real binary `mesh.glb` (with `FLIP_TOP_BOTTOM` texture).
   - Export `mesh.obj` + `.mtl` + `texture.png` zipped as `objZipKey`.
   - Export geometry-only `mesh.stl` as `stlKey`.
   - Upload all assets to Supabase and update MongoDB to `READY`.
**Exit Gate:** Push `workers/reconstruction/` and confirm with Member A that a live upload from React completes end-to-end. **PAUSE FOR APPROVAL.**

### Phase 3 & 4: Stabilization & Support (While Member A Builds AI + Fallback)
**Tasks:**
1. Verify all 3 exported formats (`GLB`, `OBJ ZIP`, `STL`) open cleanly in Blender and a 3D print slicer.
2. Ensure `worker.py` gracefully handles errors (marks job `FAILED` with clear `error` message, frees CUDA memory with `gc.collect()` + `torch.cuda.empty_cache()` after every job).
**Exit Gate:** Confirm zero memory leaks across 5 consecutive jobs. **PAUSE FOR APPROVAL.**

### Phase 5: High-Impact Bonus — Automatic Mesh Repair
**Sync Check (Before Starting):** Pull latest from Member A to confirm `repairedStlKey` is in `contracts/job.schema.json`.
**Tasks:**
1. Add a non-destructive repair routine in `pipeline/export.py`: on a separate copy of the mesh (leaving the textured GLB untouched), run `trimesh.repair.fill_holes()`, fix winding/normals, and keep the largest connected component.
2. Export as `repaired.stl`, upload to Supabase as `repairedStlKey`, and log before/after watertightness.
**Exit Gate:** Push repair pipeline and notify Member A to wire the download button. **PAUSE FOR APPROVAL.**

### Phase 6: Warm-Up & Benchmarking
**Tasks:**
1. Test 8–10 physical objects (matte sneaker, mug, bottle, toy, plus 1 reflective/difficult failure case).
2. Record upload-to-preview latency, export pass/fail, and front/rear visual quality in `benchmarks/results.csv`.
3. Prepare a 1-click warm-up cell in `colab_worker.ipynb` to run 10 minutes before judging so TripoSR weights stay hot in T4 VRAM.
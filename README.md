# Texture Studio — development preview

## Current main audit evidence — 2026-12-04

PR #96 merged at 375ebc0c7dba3ab2e5332e49813c0b70ef0e8b40; all four main push jobs passed [47270542413](https://github.com/garrison2025/Texture_PBR/actions/runs/47270542413), including online source revision and 52 HTML paths. Preview tag `preview-v2.3-20261204-r2` was verified by 47270866635; no Cloudflare production rollback implied. Actual main monthly retry [47270888317](https://github.com/garrison2025/Texture_PBR/actions/runs/47270888317): validate, browser-smoke (50 features), material 512px (84 recipes), dependency audit, online all PASS. Report artifact 15810378937; budget WITHIN_RUN_TARGET; main UNPROTECTED; report intentionally failed and [existing issue updated](https://github.com/garrison2025/Texture_PBR/issues/95#issuecomment-7401981897). Account-wide quotas, protection rules and next scheduled run remain unverified. This supersedes earlier cancelled-run status. No gate relaxed.

## Current status — 2026-12-04 (supersedes historical development notes)

Baseline verified main: `9ee20e0b81ff9ed2239afe484bad6e76dd75c5a6`, [Validate preview #598](https://github.com/garrison2025/Texture_PBR/actions/runs/47269075942): validate, browser-smoke (including accessibility and local cross-origin isolation), material-quality and online-preview succeeded. The online job verified all 52 HTML paths, source assets, 8 guide PNGs and 84 material manifest records. Production is **not approved**; the public preview remains ad-free and noindex.

| Gate | Current evidence |
|---|---|
| Frozen scope | 50 capability IDs, 40 product routes, 84 recipes, 364 original keyword rows; representative tests, not exhaustive device certification |
| Materials | 336 numerical cases and 12 category 4K packages passed (47239752539); independent alignment 47242628564; 84/84 six-axis competitor-assisted AI review passed under the operator-approved policy, not measured physical scale |
| Output rights | Operator-approved exact fingerprint b34ba8b68755db496524f079273934196506346ef3f45eefc35ed3c9b8f73a03; latest CI release gate did not report a rights blocker. Not independent legal certification. |
| US search | 0/108 dated device-specific ordered SERPs approved; all 40 final index decisions remain HOLD, preliminary mappings retained. Direct Google/Bing US query access unsuccessful on 2026-12-04. |
| Competitors | 36 same-input normal cases/216 PNGs, seam and PBR supplemental evidence, but complete named-competitor and controlled self-made photo acceptance BLOCKED |
| Device/performance | CI diagnostics and local GPU context recovery passed; actual physical mobile/desktop/GPU acceptance NOT_RUN, mandatory production gate unchanged |
| Engines | Eight representative export payload contracts passed in current CI; Unity Standard/URP/HDRP and Unreal real editor imports NOT_RUN (P1 advisory by operator amendment) |
| Maintenance | Branch rehearsal passed; main manual run 47266361926 cancelled during Playwright installation, reporting job failed as intended on unhealthy state and uploaded status artifact 15808404796. Main reported UNPROTECTED. No successful current full main monthly cycle claimed. |
| Production | Formal domain, contact, dual-origin HTTPS isolation, rollback, crawl approvals and ads remain blocked. |

Current evidence: [release-evidence.json](reports/release-evidence.json); operational handoff: [operator-release-handoff.md](docs/operator-release-handoff.md). Historic observations below are retained for traceability, **not current gate status**.

## Historical development notes (superseded where inconsistent)

V2.3 target: 50 capability IDs, 40 product routes, 84 material recipes. The source catalog is derived from the confirmed plan; the numeric SEO evidence remains in the user's plan, not exposed on this public repository. This is **not a release**. The 84 recipe records are not 84 accepted algorithms. No ads or public indexing.

## Run

Node 22+: `npm test`, `npm run build`, `npm run preview` (localhost:4173). No runtime or build package dependencies. Cloudflare Pages preview build command `npm run build`, output `dist`. The dependency-free static generator is an implementation choice for this development branch rather than the planned Astro stack; reassess before release.

## UI references

- Adobe Substance 3D Sampler workspace and panels (official documentation updated 2026): https://experienceleague.adobe.com/en/docs/substance-3d-sampler/using/interface/interface
- Substance 3D Designer workspace, September 2026: https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/interface
- Architextures viewport workflow: https://stories.architextures.org/post/editor-quickstart/
- Browser material editor reference: https://normalmapai.com/app

Original dark visual system, canvas-led layout, split result views, local samples, responsive controls, local processing and CPU worker. No borrowed competitor images.

## Release gates still open

Advanced photometric reconstruction, true 16-bit decoding/encoding, professional seamless graph-cut/patch synthesis, distinct 84-recipe quality, true PBR GPU renderer, full project DAG/ZIP, robust codecs, MaxRects/multi-atlas, batch queue, engine import validation, all 50 feature contracts, SEO/SERP and 364-keyword execution, images, accessibility, device/performance and ad isolation. Do not enable ads until a separately verified isolated workspace exists. CI tests cover initial engine invariants and route generation, not the complete V2.3 acceptance suite. No final domain or deployment configured.

## Incremental development evidence

The 364-keyword route map preserves exact words and source categories (search-volume/CPC evidence remains in the supplied V2.3 plan). All targets are pending SERP and content review. Added true grayscale 16-bit PNG codec (non-interlaced grayscale subset), four-light reconstruction under explicitly calibrated equal 45-degree illumination with confidence diagnostics, local uncompressed ZIP, bounded sequential image conversion, and single-page MaxRects. These are not full format, photometric calibration, multi-page packing, PBR, or production acceptance contracts. 

A diagnostic WebGL2 GGX viewer uses base color, normal, roughness, metalness and AO with sphere/plane/cylinder controls. Full geometry and actual device validation remain open. Pinned Playwright is used only in CI for browser checks, not in production. Browser screenshots are saved as a short-lived artifact.

## Increment: material project and overlap repair

Added independent base/height/normal/roughness/metallic/AO slot import, locking, revision dependencies and stale-map blocking for complete ZIP export on the PBR generator. Current project is in memory; safe project restoration, undo of map edits and persistence are still pending. Added minimum-cost monotone overlap paths, gradient-weighted candidates, crop-aware results and border heatmap. These are not general graph-cut/patch synthesis. Aligned repair primitive is tested; multi-map editor UI and perceptual competitor tests remain pending.

## Structured wood and masonry previews

20 wood/brick recipe variants have dedicated structural branches, including planks, end grain, knots, parquet, chevron-style, staggered floors and brick bond variants. Nominal size and joint controls are quantized to a repeat cell; output is a procedural approximation. Distinct pixel/seed tests are not proof of realistic wood, correct professional bond geometry, or perceptual quality. The other 64 recipe contracts are still open. Imported unlocked PBR maps now survive generic regeneration unless explicitly recalculated.

## Remaining recipe structures

All 84 named recipes now have explicit structural branches and six derived map outputs; the 64 new variants include mineral veins, oxide masks, fabric interlacing, leaf and pile patterns, tile joints, aggregate and molded surfaces. Pixel diversity and deterministic tests are not visual or professional geometry acceptance. The physical controls are approximations; exact periodic geometry, perceptual checks and high resolution performance are still open.

## Local project recovery

PBR Studio can explicitly save and reopen its own bounded, uncompressed ZIP project format. It preserves map bytes, Float32 height fields, revision graph, locks and stale state; CRC and strict entry/schema/size checks reject malformed archives. No arbitrary ZIP import or script execution. This is manual file recovery, not automatic IndexedDB recovery or cross-tool persistence. Project ZIPs contain user images and are never uploaded.

## Desktop texture format subsets

TGA import: uncompressed/RLE true-color 24/32-bit and 8-bit gray, explicit origin and alpha. TGA export: uncompressed 32-bit top-origin. BMP: BI_RGB 24/32-bit, opaque high byte. TIFF: classic single-page strips, unsigned 8-bit RGB/unassociated RGBA or grayscale 8/16-bit, uncompressed/Deflate, no tiles/ICC/predictor/rotated orientation. Unsupported variants reject rather than masquerade as compatible. Synthetic fixture tests and browser TGA roundtrip are included; external real-file and engine validation remain open.

## Material gallery and atlas improvements

Build generates 168 original 192px procedural flat and approximate shaded-color previews from 84 recipes. Category galleries expose recipe selection and sample download without adding routes. Atlas export now supports alpha trimming, exact duplicate detection, bounded multipage MaxRects, extrusion and ZIP frame metadata. Rotation and engine-specific format import remain pending. Sprite grid adds a basic FPS play/pause preview; no frame reordering yet. Preview images and distinct hashes are not visual-quality certification.

## Shared-route advanced functions

Added Sobel/Scharr/clamp or periodic gradients, bounded smoothing and de-lighting, normal normalization/Z reconstruction/detail blending/curvature/edge mask, approximate normal integration with residual, scalar remapping, roughness/smoothness, metallic presets, multiscale AO, colored emission, local lighting suppression, multi-layer and masked blend, color correction, periodic simplex/gradient Perlin and fractal modes, transformed tiling and channel splitting/ORM/RMA. This expands existing routes only. Physical calibration, perceptual quality, complete color management, engine import, and all feature contracts remain subject to release gates.

Local draft storage is opt-in for the ad-free preview: IndexedDB stores bounded validated project archives, explicit recovery/clear controls and one user-selected result for cross-tool handoff. Private material data must move to an isolated origin before any ad script is enabled; this same-origin preview is not an ad-isolation acceptance. No external persistence or background service.

Added bounded s-t graph-cut on periodic overlap, shared graph masks for aligned data/normal maps, best-offset search, and bounded interior patch matching. The 8-bit flat normal integration fixture now uses 1/255 quantization tolerance; measured residual is not suppressed. Perceptual seam quality, full-resolution patch refinement, user-controlled color/alpha semantics, and real samples still require acceptance. 

Added independent map slots to the 3D viewer, analytic cube preview, screenshot export, explicit unverified engine channel layouts (generic, Blender, Unity Standard/URP/HDRP, Unreal, Godot, glTF), output CRCs, and opt-in atlas rotation/POT. Actual external engine imports are NOT certified. The same-origin preview remains ad-free.

## Separate-origin build contract (not deployed)

`npm run build` remains ad-free and noindex. `BUILD_ROLE=outer|workspace OUTER_ORIGIN=https://<main> WORKSPACE_ORIGIN=https://<studio> npm run build:isolated` generates dist-outer or dist-workspace from one commit. Outer has no editor/storage modules and embeds a sandboxed cross-origin editor; workspace uses a static catalog module and connect-src none, no advertising shell. No cross-origin messages are needed; explicit handoff remains in workspace-origin storage. This requires two actual origins and real online browser security/CMP tests; no ads are enabled by any role. Test artifact separation uses localhost only. No paid dependencies.

Added Voronoi field/metric choices, configurable camouflage palette, grid color/line width/alpha/rotation, specular tint and dielectric/metal proxies; added original static usage instructions for 40 product routes and 3 guide pages matching the plan's content topics. Image manifest records generated file dimensions, seed, origin and byte counts. Actual high-value US SERP, external engine imports, original material visual scoring, full physical scale and 4K/8K contracts remain open; noindex remains active.

Full-resolution material export uses original procedural sampling in 32-row strips with halo rows and incremental PNG compression (including 16-bit height), not enlarged previews. 4K is available for export; 8K remains explicitly disabled pending device tests. Exact rectangular geometry is opt-in for selected tile/brick recipes, records adjusted coverage, pitch and mm/px. Other layouts remain approximations. Full 336-case and 12-class 4K acceptance is not yet certified.

Sprite sheet frame ordering, fixed grid columns and cell dimensions, single/loop playback and step controls now implemented; ZIP atlas adds a Phaser-style multiatlas JSON alongside generic metadata. Phaser import is unverified. High resolution remains limited to procedural materials and exact scale applies only to selected rectangular layouts.

Independent preview/export height controls support non-square material images, and mobile panel navigation improves access to canvas, settings and export. The material-quality CI job generates numerical evidence for 84 recipes at two seeds (128 px) and one full-resolution six-map 4K tile export on code changes, not on the monthly schedule. It does not certify the planned 336 high-resolution cases, 12-category 4K results, human visual score or real-device performance. Combined compressed map buffer is capped at 200 MiB. 8K remains disabled.

The one-time category acceptance workflow runs 84 recipes at two seeds and 512/2048, produces per-recipe flat/sphere/tile evidence, and tests one 4K six-map export per category. Human quality scores are intentionally blank until review. It is not a monthly workload. Standard raster dimensions are now checked before browser bitmap decode, and failed worker computations invalidate previous export results.

Added a real Chromium localhost two-origin test with CSP and local database checks. Batch conversion has explicit precision/alpha loss permission, preservation of unchanged 16-bit grayscale PNG, and conversion manifest. Production HTTPS, external software and manual visual review remain separate gates. See docs/release-gates.md.

Competitor capability follow-up: batch height-map conversion emits normal, 16-bit height, AO and specular sets; seamless preprocessing supports explicit crop and lighting equalization, with the same crop for aligned maps. These are independently implemented modes, not claims of same-input competitor quality parity. Source references: https://cpetry.github.io/NormalMap-Online/ and https://www.imgonline.com.ua/eng/make-seamless-texture.php.

Initial visual inspection of 84 generated sheets identified overly regular grain, inaccurate herringbone structure and low grass/leather recognizability. This patch introduces true normalized orthogonal herringbone cells, irregular fiber and local blade/warped pore fields. Exact physical geometry and full visual acceptance remain open. See docs/material-visual-audit.md.

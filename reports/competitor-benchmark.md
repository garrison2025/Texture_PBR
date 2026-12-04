# V2.3 §10.3 competitor evidence ledger

## Current task disposition — 2026-12-04 (supersedes earlier NOT_RUN rows)

| Task | Verified observation | Remaining gate |
|---|---|---|
| Height → normal | 36 cases / 216 actual outputs, run 47253520231; calibrated P95 lower in 17/24 held-out cases | Unequal parameters and validity masks; not whole-material equivalence |
| Four-light | Two pinned real-photo objects, 3 repetitions per product, run 47256873222; coverage 87.38%/85.43%, local P95 41.84°/37.43° | Actual independently calibrated self-made near-planar capture and matched model pending |
| Photograph seam repair | IMGonline and GEGL supplemental matched crops, run 47260626745, 45 verified PNGs | Broader structural/appearance tests and restricted reference comparisons remain incomplete |
| Tiling / detection | Exact transparent non-square tiling and controlled broken-edge detection | No universal visual seam guarantee |
| Wood layout | Independent exact geometry / strip tests | Architextures direct automation restricted |
| Brick/tile layout | Independent exact geometry tests | Architextures direct automation restricted |
| PBR | Vextrude 1 reference ZIP, independent Materialize CLI run 47255801089 (108 PNGs) | Vextrude repetitions and original Materialize comparison incomplete |
| Normal editing | Local numeric/browser contracts | ShaderMap free license noncommercial; no equivalent permitted comparison |
| Batch | 19 valid + 1 corrupt input, three repeats; local 76 valid outputs per repeat | Reference UI downloads and parameters differ |
| Atlas/sprites | Independent Free Texture Packer, exact 20-frame reconstruction; Phaser runtime compatibility | Commercial TexturePacker comparison not authorized |

The current `coreCompetitors` state remains BLOCKED. Material visual 84/84 PASS under the operator-approved competitor-assisted review is separate from this gate. Do not bypass reference access or license restrictions. Older entries below remain historical.

Official public product pages were revisited on 2026-12-02. These describe capabilities, not equal-input test results, performance, asset rights or US search positions.

| Task | Official reference | Current evidence and status |
|---|---|---|
| Height → normal | https://cpetry.github.io/NormalMap-Online/ | Same-input benchmark script with 5 original fixtures and 3 runs each; awaiting results. NOT_RUN until result evidence is present. |
| Four-light reconstruction | https://cpetry.github.io/NormalMap-Online/ | Four-photo workflow documented. Equal-input photos and actual comparison NOT_RUN. |
| Complex photograph seam repair | https://www.imgonline.com.ua/eng/make-seamless-texture.php ; https://normalmap.ai/seamless-texture/ | Reference tools confirm seam repair; 5 legal photo inputs and equal-output comparison NOT_RUN. |
| Tiling / detection | https://www.imgonline.com.ua/eng/check-texture-tiling.php | Tiling/seam detection documented. Equal-input comparison NOT_RUN. |
| Wood layout | https://architextures.org/create | Physical layout and herringbone available; equal wood dimensions and rendered output comparison NOT_RUN. |
| Brick / tile layout | https://stories.architextures.org/post/editor-quickstart/ | Exact-layout workflow documented; our geometry fixtures pass, equal-input competitor outputs NOT_RUN. |
| PBR | https://vextrude.com/normal_map ; https://boundingboxsoftware.com/materialize/ | Map generation documented. Actual Blender/Godot imports independently passed; equal-input competitor PBR workflow NOT_RUN. |
| Normal editing | https://shadermap.com/docs/quick_start_using_normal_editor.html | Vector painting/editor reference. Equal-input competitor editing NOT_RUN. |
| Batch | https://cpetry.github.io/NormalMap-Online/ | Multiple height maps supported. Our 20-item bad-file regression under verification; actual equivalent competitor batch NOT_RUN. |
| Atlas/sprites | https://www.codeandweb.com/texturepacker/documentation/commandline/parameters | Multipack, trim, metadata documented. Equal-input comparison and Phaser runtime import NOT_RUN. |

The reference screenshots and original synthetic inputs must accompany benchmark results. A public webpage inspection is not a same-input benchmark. 36 core material comparisons remain individually pending; do not convert these to PASS from the numeric material workflow.


## Core normal comparison (36/36 observed)

Run 46844769954, commit 4ed65b8. Identical original height PNG inputs on both tools; 3 valid repetitions each, 216 outputs. All per-product repeated outputs stable. Median end-to-end times include browser interaction and CI scheduling overhead; parameters and slope conventions are not equivalent. Thirty of 36 own medians were lower, six were not. Full appearance comparisons are not certified. Changed recipe inputs in d75f019 require rerun before final acceptance. Persistent raw result summaries: `reports/core-normal-benchmark-4ed65b8.json`.

| Recipe | Own median (ms) | Reference median (ms) |
|---|---:|---:|
| asphalt-01 | 755 | 7565 |
| asphalt-02 | 7630 | 6971 |
| asphalt-03 | 1067 | 7287 |
| brick-01 | 879 | 6369 |
| brick-02 | 7340 | 6809 |
| brick-03 | 7349 | 6587 |
| carpet-01 | 7489 | 7894 |
| carpet-02 | 752 | 6836 |
| carpet-03 | 761 | 7730 |
| concrete-01 | 550 | 6044 |
| concrete-02 | 573 | 5553 |
| concrete-03 | 547 | 7172 |
| fabric-01 | 7996 | 8904 |
| fabric-02 | 7621 | 8276 |
| fabric-03 | 7961 | 9245 |
| grass-01 | 7429 | 7062 |
| grass-02 | 7410 | 6802 |
| grass-03 | 819 | 6598 |
| leather-01 | 910 | 7138 |
| leather-02 | 952 | 7057 |
| leather-03 | 961 | 7039 |
| metal-01 | 666 | 5793 |
| metal-02 | 652 | 6253 |
| metal-03 | 795 | 6522 |
| plastic-01 | 637 | 6980 |
| plastic-02 | 799 | 6551 |
| plastic-03 | 849 | 6862 |
| stone-01 | 879 | 6009 |
| stone-02 | 739 | 5791 |
| stone-03 | 1232 | 5861 |
| tile-01 | 543 | 6269 |
| tile-02 | 575 | 6006 |
| tile-03 | 783 | 6201 |
| wood-01 | 7286 | 6356 |
| wood-02 | 566 | 6005 |
| wood-03 | 858 | 6471 |

## Actual IMGonline retry: 6/6 observations

Run 46854392934. Three executions each. Original synthetic crops; not photo fixtures. No visual superiority or equivalent algorithm claim. Equal-size balanced blend vs default reference first output:

| Category | Balanced edge difference | Reference edge difference |
|---|---:|---:|
| stone | 1.00% | 0.98% |
| wood | 3.01% | 2.07% |
| fabric | 1.22% | 0.94% |
| brick | 0.19% | 0.38% |
| grass | 1.69% | 1.28% |

Transparent non-square tiling: exact raw RGBA samples, zero mismatched components on all 3 runs of both tools. Earlier actual run 46853591661: own median 290 ms; reference median 2751 ms. 84-recipe visual signoff remains separate.

Architextures terms (https://architextures.org/terms) prohibit automated use and competing reuse of content. Exact wood paving is independently verified, but competitor runs remain BLOCKED. TexturePacker Essential free mode is noncommercial (https://www.codeandweb.com/texturepacker/knowledgebase/is-texturepacker-free); do not use commercial CI evaluation without permission. Do not use paid license workarounds. Original fixture checks remain required.

## Supplemental open-source atlas comparison (actual)

Run 46858152905, 30b84f0; Free Texture Packer core 0.5.0 (MIT); 20 identical original PNGs, two repeated images, upright trim and duplicate detection, 512px maximum, padding 2, no extrusion. Three valid executions each. Both recovered all 20 originals byte-exactly on each run; 18 unique frames, two pages, stable output hashes. Own area 341350 px (83.19% utilization), reference area 361418 px (78.57%); medians 96 ms vs 47 ms. Timing is Node benchmark, not browser UI timing. No claim of commercial TexturePacker certification. Source evidence: reports/atlas-benchmark-30b84f0.json. Vextrude retry 46857254753: all three own six-map ZIP/lock tests passed, reference download event timed out, no comparable output.

## Actual 20-file same-input batch comparison

Run 46862087210, commit 1642af7. 19 distinct, non-square original height PNGs plus one corrupt PNG at position 10. Four channels per valid source, three repetitions. Actual own ZIP entries, CRC, source shape, failure manifest and cancel/recovery verified. Reference used its public batch UI and observed existing batch promise; collected individual browser downloads.

| Run | Own valid maps | Ref valid-size named maps | Ref bad-input-name maps | Ref download events |
|---:|---:|---:|---:|---:|
| 1 | 76 | 66 | 4 | 70 |
| 2 | 76 | 66 | 4 | 70 |
| 3 | 76 | 64 | 2 | 66 |

Own 76/76 valid maps each, no bad-file map; cancel/recovery passed each. Reference emitted fewer download events and some output named after the malformed input. Missing events cannot be attributed solely to reference algorithm (browser individual downloads differ). No equivalent workload speed claim. The original output observations are stored at reports/batch-benchmark-1642af7.json. No new production dependencies.

## Vextrude actual public ZIP, partial observation

Run 46862197791, original archive artifact 15593179832, source report reports/vextrude-benchmark-partial-e6b20ca.json. Own six-map ZIP + normal slot lock passed 3/3; reference all-map ZIP 1/3. Eight actual 257×263 PNGs in archive. Common normal, displacement, AO, roughness and metallic outputs viewed side-by-side. Own height 16-bit grayscale versus reference RGBA8; default parameter differences prevent calibrated equivalence. Corrected loose ORM filename selection by independently opening original archive. Reference allowance decreased 5 to 4, second UI click blocked by overlay, no third attempt. No paid or access restrictions circumvented. Original benchmark requires 3 valid reference runs; retain incomplete state. Materialize and ShaderMap original comparisons not performed; ShaderMap free license is noncommercial.

## Current comparison evidence, 2026-12-03

| Task | Observed | Remaining scope |
| --- | --- | --- |
| Height to normal | [36 originals, 216 exports](./core-calibrated-summary-20261203.json). A signed slope calibration used 12 fixtures and evaluated 24 held-out fixtures. The reference excluded 184,918 sampled pixels and the local result excluded zero. | Report both coverage and error. The test uses fitted post-processing coefficients. Matching UI settings and appearance need a separate comparison. |
| Photograph seam repair | [Five matched photo-derived crops](./adaptive-edge-balance-20261203.json) reduced measured wrap error below the historic reference result. Alpha and central pixels were preserved. | The reference was recorded in an earlier run. Interior continuity and visible joins still need assessment. |
| Four-light photograph reconstruction | [DIR plaster sample](./dir-real-photo-summary-20261203.json) used four licensed photographs and a scanned normal reference. Linear interpretation covered 73.6% of the valid reference, with 38.31° P95. | Additional controlled captures with measured lighting and matched reference output are still needed. |
| PBR map bundle | [Saved Vextrude evidence](./vextrude-benchmark-partial-e6b20ca.json) contains one valid reference bundle and three local runs. | Additional permitted repetitions and appearance checks are pending. |

## 2026-12-03 current-recipe subset (prior to subsequent grain changes)

Run [47068252342](https://github.com/garrison2025/Texture_PBR/actions/runs/47068252342), tested commit `0dc7ef5ba07b7628c1e3f21ec3692b9b9fad91eb`: all three categories passed. Downloaded all three actual artifacts (`15701165648`, `15701101082`, `15701015777`). Recomputed SHA-256 of nine original inputs and all 54 exported PNGs; each set of three repetitions was byte-stable. Same 509×521 input, default parameters not calibrated equal. Browser end-to-end medians include network and CI scheduling overhead; no performance or appearance superiority claim. Any subsequent changed material input requires a new comparison or hash-equal evidence.

| Recipe | Local median (ms) | Reference median (ms) |
|---|---:|---:|
| asphalt-01 | 851 | 7708 |
| asphalt-02 | 862 | 6863 |
| asphalt-03 | 823 | 7704 |
| leather-01 | 830 | 7445 |
| leather-02 | 1063 | 7509 |
| leather-03 | 1034 | 7400 |
| wood-01 | 797 | 7703 |
| wood-02 | 824 | 7083 |
| wood-03 | 986 | 7421 |

## 2026-12-04 seam gradient refinement
Run [47216683636](https://github.com/garrison2025/Texture_PBR/actions/runs/47216683636), tested commit `f8c95d081a740dafd2164397f09fba6f9d0035a9`, artifact 15779222989. Archived CC0-derived input hashes and 15 actual IMGonline exports were verified. Old local output also byte-identical to its archived SHA. New local correction strictly improves measured same-coordinate interior gradient preservation in all five cases, without increasing the mean wrap error or mean continuation residual. Central pixels and alpha are unchanged. Three gradient metrics lower than reference; grass and brick still higher. Source photos are official photo-derived map previews, not self-made raw captures. No fresh reference UI timing or perceptual certification.

| Material | Previous local gradient change | New local | IMGonline archived | New local wrap | Reference wrap |
|---|---:|---:|---:|---:|---:|
| Grass | .005936 | .002881 | .002033 | .017144 | .032153 |
| Stone | .004093 | .001790 | .002018 | .009139 | .021648 |
| Fabric | .006970 | .003152 | .005170 | .026026 | .043429 |
| Brick | .002023 | .001160 | .000902 | .009171 | .010993 |
| Wood | .002251 | .001115 | .002077 | .008438 | .013349 |

This improves the existing edge-balance mode rather than adding a sixth mode. The earlier four professional alternatives remain available. All V2.3 scope and external acceptance gates remain.

## 2026-12-04 current transverse wood and real photographs

The corrected end-grain core fixture was rerun in [47217713406](https://github.com/garrison2025/Texture_PBR/actions/runs/47217713406). All 18 original exports and three input SHA-256 digests independently verified; each product's three repetitions per case byte-identical. Other 33 core fixtures remain historical until current-input regeneration verifies their bytes. No 36-core overall competitor PASS claimed.

Real photo reference comparison [47218229854](https://github.com/garrison2025/Texture_PBR/actions/runs/47218229854): all 12 actual exported PNG hashes and 612x512 dimensions verified. The two research objects are CC BY 4.0 test-only. Each product's three runs were byte-identical for each object. Local solver uses actual calibrated non-cardinal illumination; the reference uses its fixed cardinal defaults; comparison is same input, not equivalent parameterization. Both products' OpenGL-direction errors against independent scanned normals are reported along with eligible coverage. No actual self-made photography or complete professional quality approval.

| Object | Local linear coverage | Local mean/P95 | Reference coverage | Reference mean/P95 | Reference mean/P95 on local-valid mask |
|---|---:|---:|---:|---:|---:|
| Plaster | 73.60% | 16.15 / 38.31° | 100% | 52.86 / 87.52° | 46.75 / 82.62° |
| Snowman | 2.19% | 28.90 / 73.44° | 100% | 47.55 / 81.91° | 47.28 / 71.67° |

Local sRGB interpretation of Snowman: 39.24% coverage, mean 26.65°, P95 50.11°. Transfer metadata not independently established. The severe missing coverage is a remaining limitation; no selection of encoding based on truth or invented pass threshold. Full record in release-evidence.json. 


## Latest final core and performance follow-up — 2026-12-04
- PR #86 merged as d256a14389b057ebc93dcd9ac4cbacfdb3ee9f65. Current preview HTTP/source check [47254145388](https://github.com/garrison2025/Texture_PBR/actions/runs/47254145388) passed online-preview job 144777061482; Cloudflare build passed. Formal publication remains unapproved.
- Wood/grass actual source runs 47251199353 (successful wood job, overall cancelled during grass apt installation) and 47253519973 (successful grass). Actual archives 15802525845 and 15803272600 opened; all six input PNG and 36 actual output PNG hashes matched. [36-case calibration](https://github.com/garrison2025/Texture_PBR/actions/runs/47253520231) success, artifact 15803780164; all 36 current inputs and 216 exports verified; 17/24 lower local calibrated P95, median 2.123786 vs 3.784915 degrees, 0 vs 201181 excluded among 669240 samples per product. Normal-only, different coverage/settings, no complete §10.3 PASS.

## Final task-by-task closeout (2026-12-04)
See competitor-final-task-matrix-20261204.json for ten distinct task states, sources and restrictions. Supplemental independent MIT Materialize CLI test configured for three original images × three repetitions. No original Windows Materialize or Vextrude approval claimed. See docs/four-light-physical-capture-protocol.md and docs/output-rights-confirmation-checklist.md. Required production gates unchanged.


## Independent PBR comparison result (2026-12-04)
Run 47255801089, archive 15803848907: 3 matched original base-color inputs, 3 repetitions per product, 108 actual PNG SHA-256 verified; all output sets repeat-stable; local map locking/restoration and ZIP checked. Mesa software Vulkan, independent MIT CLI, not original Windows Materialize. Actual sphere sheets show similar brick, different stone/metal relief/specular appearance; no measured physical equivalence. Full competitor gate unchanged. Balanced-photo first run failed before input acquisition (container missing ensurepip); retry on host with original pinned input verification.


## Balanced same-input four-light final observation — 2026-12-04
- [Run 47256873222](https://github.com/garrison2025/Texture_PBR/actions/runs/47256873222) completed successfully. Actual archive 15805785866 (Plaster) and 15805131117 (Snowman), all 18 source hashes verified by workflow, 12 actual output PNG SHA-256 independently recomputed, all four 3-repeat sets stable. Plaster local coverage 87.38%, common-mask mean GL 18.70° vs 37.52°, P95 41.84° vs 75.39°. Snowman local coverage 85.43%, common-mask mean GL 17.42° vs 35.62°, P95 37.43° vs 70.42°. Reference coverage 100% with fixed default cardinal model; local uses actual calibrated non-cardinal directions/gains. Both local explicit transfer interpretations retained. No equivalent-model or self-capture certification. See reports/balanced-real-photo-final-20261204.json. Original controlled physical capture and full competitor gate remain open.
- Rights inventory artifact 15804061402: 42 public sources, 11 grant inputs, 344 generated PNGs, 345 distributable images, fingerprint 3f153d36da4488c4be8c086fb95dbdd91c090615b2eb013fe078867e6f6d258b; all 54 bound Git files unchanged against prior verified commit. Technical inventory PASS; ownerApproval remains null pending genuine explicit confirmation. Conditional original-output grant implemented, not rights clearance.


## Final seam and AO/ZIP measurements — 2026-12-04
Run 47260626745 completed successfully. Archive 15806505934: 45 actual PNG hashes independently verified; five pinned photo-derived crops, 3 local and 3 GEGL repeats stable. Four samples improve default 15% edge-balance band by choosing 8%, preserving center/alpha and lowering both wrap and residual; fabric remains 15%. Sample-specific settings only, not a production default change. Controlled broken 127×83 seam detected 83/83 and 127/127, exact 381×166 repeat. Archive 15806835870: actual browser 2K AO median ready/export desktop 1.419/1.705 s, mobile emulated 1.413/1.702 s. Desktop brick 4K generic six-map ZIP median 24.791 s, max 24.930 s, 36,173,215 bytes; 3 exact hashes, 44,370 height codes, all six PNG payloads and ZIP checked within CI. Archived report only for AO/ZIP. No physical-device or universal quality/latency claim. Full comparator gate BLOCKED, US SERP and formal deployment prerequisites unchanged. See reports/final-quality-diagnostics-20261204.json.


## Independent packed-profile actual render follow-up — 2026-12-04

[Run 47277406080](https://github.com/garrison2025/Texture_PBR/actions/runs/47277406080) uses actual Blender Cycles 4.5.17 CPU on the exact original brick/metal export fixtures. Common Principled BSDF, sphere and plane, two lighting directions, direct six-map graph versus four target-specific packed/unpacked graphs. 16 comparisons passed (max RGB channel difference 1/255, P95=0, alpha mismatch 0); six deliberately wrong roughness/normal controls each detect visual differences. Downloaded artifact 15813153597: all 26 distinct PNGs represented in the comparisons, SHA-256 and decoded pixel metrics recomputed; contact sheet reviewed. AO multiplication is diagnostic only; this is not a native Unity/Unreal renderer or physical GPU certification. See reports/packed-profile-reference-render-20261204.json. The prior independent photo artifacts 15812486877/15811318904 also independently verified: 24/24 actual reported repeats, zero mask, confidence and RGB differences. Blender alternative archive 15811804989 digest and four archived mask pairs verified. Original mandatory gates unchanged.

## Four-task follow-up — 2026-12-04

[Full-bundle retry](https://github.com/garrison2025/Texture_PBR/actions/runs/47278961454) observed 12 successful 4096×4096 browser ZIP downloads at a 390×844 viewport and 4 GiB / 2 CPU hosted container limit. HDRP Mask and Unreal ORM outputs each include all six source maps and target-packed map. All 84 PNG payload checks and 12 ZIP integrity checks passed, 16-bit height had 44,370 distinct levels, repeats stable per engine and target, workers and object URLs returned to zero. Firefox 159 CPU fallback median HDRP 18.061s / Unreal 18.093s; WebKit 27.2 median 20.231s / 20.167s. Different compressed bytes across engines are not a pixel mismatch assertion. Raw bundles not retained; report contains per-map hashes and checks. Initial mobile script failed to expand More actions, not a proven product failure; fixed selector path and rerun. No physical device proof or universal timings.

University of Strathclyde CC BY 4.0 dataset https://doi.org/10.15129/44b337ab-9fd9-4983-9079-a0dcfaae1d84 lists an actual near-planar cube-face capture. Figshare 12907310 is unrelated video and collection 5107292 has no cube archive; official archive https://pureportal.strath.ac.uk/files/99603605/Out_of_plane_configuration_cube_face.zip returned HTTP 403 in run 47278560060. No workaround or substitute reconstruction from guessed calibration. See reports/four-task-deep-acceptance-20261204.json and docs/four-task-remaining-evidence-20261204.md.


## Operator approval superseding scope-only record — 2026-12-04

The operator has explicitly approved lawful independent reference substitution and licensed real research photographs in place of self-capture. See docs/competitor-alternative-approval-20261204.md and the ten approved matrix rows. The competitor-evidence gate now passes **only within approved alternative scope**. Original named results, real-photo numerical errors and physical-device/native-editor statuses remain unchanged. No further repeat benchmark needed without source changes or a concrete regression. Source fingerprint and evidence guard fail closed on stale/missing approval. This does not authorize publication or indexing.

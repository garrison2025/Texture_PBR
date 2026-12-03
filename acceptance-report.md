# V2.3 release acceptance — 2026-12-02

Scope frozen: 50 capabilities, 40 product routes, 84 recipes, 364 original keyword mappings. This report does not certify production publication.

- e5d69b0: full 336/336 numerical cases, 12/12 category 4K six-map PNG payload and ZIP checks, 84 visual and 84 channel sheets, workflow https://github.com/garrison2025/Texture_PBR/actions/runs/46834193179 . Actual artifacts were downloaded and all 84 flat/sphere/3×3 contact sheets reviewed. See reports/visual-review-e5d69b0.json for per-recipe AI-assisted observations, including the four explicit structural failures; not independent human final six-axis scoring.
- Blender 4.5.17: 2 original materials, 6 map imports and rendered spheres plus 2 glTF imported/rendered cases, https://github.com/garrison2025/Texture_PBR/actions/runs/46833697628 . Representative tests, not all engines or material combinations.
- Godot 4.4.1: 2 original materials, 6 maps loaded, 5 bound, glTF PackedScene loaded, lighting response measured. Height independently imported; parallax not tested. Editor import logged two null-parameter errors; render report passed. https://github.com/garrison2025/Texture_PBR/actions/runs/46834362280 .
- 6ccfd6c: 20 inputs including first corrupt file, 19 valid outputs and error isolation, full regression and PBR preview artifact checks passed: https://github.com/garrison2025/Texture_PBR/actions/runs/46834767046 .
- Firefox and Chromium pass on tested versions; WebKit install canceled, physical iOS and Android devices not tested.
- Official competitor capability references updated; same-input normal comparison workflow https://github.com/garrison2025/Texture_PBR/actions/runs/46834901195 . Other §10.3 tasks and 36 core recipe comparisons pending.
- 108 original high-value keyword records extracted from V2.3 §7.3.2 into data/serp-review.json, preserving historical metrics. All fresh US-specific evidence missing; NOT_RUN/HOLD, not US live SERP. No invented rank or result URL.
- Production domain, workspace HTTPS, verified contact, consent, real rollback, search-console submissions and actual search eligibility remain blocked. No approved ad ID. Preview remains ad-free and noindex. Account-level free quotas and branch protection not independently confirmed.
- Unity Built-in, URP, HDRP, Unreal and Phaser runtime import remain not run. Existing export layouts are checked numerically, not certified.
- No new paid dependency or scheduled job; existing monthly GitHub cron unchanged. All one-time audit scripts are development-only.

See reports/release-evidence.json and docs/release-gates.md. No missing evidence may be marked PASS.

## Latest follow-up

- 1fd7f03 verified online in run 46835900534; 336 numerical and 12 full category 4K cases pass in run 46835698873. Four material corrections visibly improved in before/after review, not final six-axis signoff.
- WebKit 27.2 passed run 46837533364 job 143309574225 (16-bit, local import, WebGL2, strip export, IndexedDB). Native Firefox passed previously; latest container failed launch due to HOME ownership/sandbox. Split runners to keep native Firefox and preinstalled WebKit.
- NormalMap-Online benchmark initial timeout was an incorrect readiness condition on scaled UI canvases. Retry checks actual source dimensions and full normal output canvas, using 257×263 original fixtures. Run 46837533252 is not yet certified.
- Phaser actual multi-atlas acceptance added in run 46837638498, non-rotated only; not yet certified.

## Verified follow-up

- 2a8c3f2 verified online run 46837884767. Firefox 159.0 and WebKit 27.2 both passed in run 46837823991. Firefox uses CPU fallback; WebKit uses WebGL2. Neither is a physical device test.
- NormalMap-Online same-input benchmark run 46837533252 succeeded: five fixtures, three deterministic runs per input and product. Ours median 602/770/631/750/907 ms, reference 4414/4671/4514/4487/5450 ms. Defaults and normal slopes/signs differ; these are observed times including automation overhead, not equivalent-quality performance certification.
- Actual Phaser 3.90.0 import run 46837638498 passed for two pages and four frames including trim and duplicate mappings. Rotation was not tested in that run.

- Forced WebGL context loss and restoration passed in run 46839879032, with the original 2D output unchanged. Software GPU, not a physical device.
- Phaser rotated native import failed pixel comparison in run 46839879165. Phaser 3.90 Frame source marks rotation unsupported. Retain generic rotated pages and emit separate upright Phaser pages when necessary; this is a compatibility workaround, not native rotated frame support.

- Phaser compatibility repack passed actual WebGL rendering in run 46841997577, including asymmetric four-color sprite originating in a rotated generic atlas. Generic rotation remains; Phaser pages are separately upright. Native rotated Phaser frames are not claimed.
- 40 route-level SEO decision records, social metadata, fail-closed ad-free production sitemap builder, and monthly 84×512 numerical audit added. Production index/HTTPS and account prerequisites remain pending. Monthly failure reports deduplicate GitHub Issues, subject to repository permissions; no extra cron.

- Monthly audit actual one-time acceptance passed 84/84 at 512px in run 46842392188. 157,920 independently sampled height-to-normal coordinate checks, max encoded normal component error 0.0039215686274509665, max unit length error 0.006464570847540707. Numeric evidence is not a final six-axis visual or physical scale certification.
- Evidence-backed HOLD decisions may remain noindex in formal release; unexamined NOT_RUN records remain blocking. CI will execute the production builder when publication has actually been approved, rather than permanently expecting the release gate to fail.

- 84 combined six-axis provisional reviews in reports/visual-review-six-axis-provisional.json; 55/84 provisionally meet the numerical threshold and 29/84 below threshold; zero final independent human signoffs. The directional reference is the real 512px monthly artifact; physical scale and full semantic alignment are not certified. Four corrected recipes use actual latest visual evidence. Preserve original report. Core normal benchmark run 46844769954 tests only height-to-normal, not the full appearance comparison.

- d75f019 merged and online verified (46846669333). 36/36 core same-input height-to-normal observations passed in 46844769954 on 4ed65b8 (216 successful exports); 30/36 own medians lower. Different parameters/workloads, no full appearance quality certification. Updated recipes need fresh input comparison for final gate. Persistent raw summary committed.

- All 12 category high-resolution jobs passed (46846171723, d75f019). Opened all 29 corrected contact sheets. 12/29 show clearer structural recognition and 17/29 remain weak; this is an AI visual recheck, not six-axis final acceptance. See reports/visual-review-d75f019-corrections.json. Further targeted wood, slate, sandstone, marble, clover and plastic fixes require fresh evidence. No old normal/semantic alignment scores reused for changed data.

- Fixed stale visual gate pointer: read the configured 84-record review, require current generator fingerprint, reviewer, timestamp, physical scale and visual/direction/alignment evidence before any production approval. Old observations are not promoted. Numeric acceptance reset pending current revised material run 46847565915. Engine export metadata numerical regression passed (46844849261), not actual Unity/Unreal import.

- 67ed8ed online run 46847821130 and all 12-category 336/12 full resolution jobs run 46847565915 passed. Reopened before/after sheets for 10 targeted recipes. Marble polygonal vein network and clover definition remain weak; no final visual pass. Candidate build now produces noindex ad-free pair before formal gate so actual HTTPS and rollback can be rehearsed without circular production approval; test-only .invalid hosts never publish. Four-light browser comparison initiated; real results required.

- Four-light controlled known-normal actual browser comparison passed: run 46849281846, P95 0.43862 degrees, three identical own output hashes, median 819 ms. Reference default results are not calibrated equivalent. Persisted report. Candidate offline 40/40 route verification passed. Restored V2.3 original 364-row baseline and checksum; current US SERP remains separate.

- d213cb3 full-resolution 336 cases + 12 category 4K bundles passed, run 46851951380. Engine fixture payload 8/8 validated run 46852375747, actual engines NOT_RUN. IMGonline six same-input synthetic cases completed (46852503523). The tiling output exposed a real pixel-shift error (189693 components >1), now fixed via integer repeat and raw RGBA PNG path; require fresh browser benchmark. Only common unmanaged noninterlaced RGBA8 PNG receives the raw path; color-managed or other formats use browser decode.

- Actual 3x3 IMGonline comparison revealed interior ghosting and low-frequency illumination bands on all five synthetic fixtures despite smaller outer seam scores. Fixed center-join averaging on odd/even dimensions; existing optional equalization now uses robust directional log-luminance fit plus mild local correction. Rerun actual 3x3 comparison, including explicit balanced-blend at 0.85; do not assume a lower boundary score means superior visual quality.

- Exact physical wood layout was missing despite normalized paving patterns. Implemented actual millimeter board/parquet/herringbone/chevron/staggered/rough-sawn layout, grain axis aligned with the board, six-map strip parity tests. Architextures prohibits automated usage and competitor asset usage (https://architextures.org/terms); no automated site execution or asset downloads; independent truth test is not competitor PASS. Revised marble direction variation and long-pile fibers again. Transparent tiling actual both tools exact three runs, own median 290 ms vs reference 2751 ms (46853591661).

- Complete updated IMGonline six-group same-input output evidence persisted at reports/imgonline-benchmark-f0f9951.json. Exact transparent tiling passed; equal-size seam metrics do not establish visual parity. Wood exact geometry verified (46855608507, 73/73 tests); Architextures restricted by terms. Vextrude comparison execution is not yet an observed result. Unity/Unreal still lack licensed runtime.

- User approved engine-only release policy amendment 2026-12-02: Unity Standard/URP/HDRP and Unreal actual editor import/render retained as P1 NOT_RUN advisories; P0 independent current PNG/ZIP channel, normal direction, color-space metadata and bit-depth checks required in CI and production build. No other acceptance threshold or schedule changed. UI and manifests distinguish representative export checks from actual engine import. See docs/release-gates.md.

- Latest complete 91b3fad material run 46855608641: all twelve category jobs passed. Reviewed actual six representative diagnostic sheets for remaining wood/stone/carpet issues; further changes to end-grain boundary taper, knot fibre, multiscale marble and pile require new evidence. Engine policy amendment de320cb fully passed, including 8 independently checked fixture packages (46856706438). Vextrude initial attempt obtained all own maps but failed reference download dialog selector; real UI control IDs used in retry. No final visual certification.

- d95bfbf merged and preview verified 46857915624. Reopened current stone-06/carpet-04 contact sheets; structure quality still not certified. Open-source atlas actual same-input run 46858152905 passed, 20/20 reconstruction on both across three repetitions, 83.19% own utilization vs 78.57%; own median slower. Persistent result report. Commercial TexturePacker remains untested. Vextrude retry blocked on reference downloads; own six-map ZIP and locked normal passed three times. Unity/Unreal policy remains P1 for actual editor tests, P0 export checks mandatory.

- All 12 d95bfbf full-material jobs passed, run 46857582594 (336 numerical combinations, 12 4K bundles). Wood-03 actual contact sheet 15592187120 shows boundary mirrored lobes removed but cracks and rings remain stylized. Numeric PASS only; visual and original competitor gates unchanged.

- d435376 online validation completed, 46858926382. Latest observed marble was too uniform: replaced phase sweep with multiscale domain-warped mineral concentration, cloud halo and narrow core. Two-seed local formula prototype inspected. Long pile single-line fibres replaced with broad, overlapping oriented clumps and fine combed fibres. Actual product images and current numerical/visual verification pending. Competitor Vextrude screenshots revealed a normal announcement modal and 5/day allowance; use public all-map ZIP, one browser context, stop on any access or quota restriction. New 20-file NormalMap-Online batch test added. No release threshold lowered.

- Actual 20-file batch comparison completed (46862087210): own 76/76 per run, malformed input reported and isolated, cancel/recovery verified. Reference browser collected 66/66/64 valid maps and 4/4/2 bad-input-named outputs. No causal claim for missing browser download events; no comparable workload timing. Persisted original observed results.

- V2.3 §5.2 normal editor required local mask. Existing detail blend lacked actual mask input. Implemented explicit second mask or detail+third mask layout, black/transparent source byte preservation, gray vector blend+renormalization, unchanged alpha, exact RGBA8 PNG path and fixture/browser tests. Global convention flip remains lossless. ShaderMap noncommercial Basic license does not permit assuming commercial evaluation permission (https://shadermap.com/faq/); no actual comparison claim.

- 29b9625 passed 77/77 tests + browser smoke including exact black/transparent local normal mask output. Merged main. Vextrude actual eight-PNG ZIP obtained once (46862197791); original archive independently opened, ORM mapping corrected, other two repetitions incomplete. Actual new marble and shag carpet contact sheets show clear structural improvement; not final human visual signoff. Current full material audit: 11/12 category jobs successful at time of report. Batch reference observations persisted. Other release requirements unchanged.

- 2026-12-03: all 12 category jobs of 46862686952 completed successfully. Current generator numerical PASS (336 cases, 12 4K bundles). Main abf16c4 preview validation 46990055043 passed. No visual or competitor gate promoted without evidence.

- Walnut (`wood-02`) preview revision: replaced regular growth waves with uneven growth groups, fine longitudinal fibers and pores. Inspected flat and diagnostic sphere previews at seeds 42, 137 and 281; current visual review is provisional, not six-axis signoff or competitor validation. A 128 px, two-seed comparison against `858f929` covered all 84 recipes and six channels: only the two walnut cases changed. Fresh full-resolution generator acceptance remains separate from historical numerical evidence.
- Scoped wood-02 4096 × 4096 export at seed 42 passed all six PNG decode and dimension checks, 26,163 levels in the 16-bit height map, and seven ZIP entries verified end to end. This is one targeted bundle, not the V2.3 full numerical audit.

- Walnut audit run 46996533210: 12/12 category jobs successful, 12 unexpired reports from audit commit b459420; merged as 38c6a80 and preview generator/assets verified. Numerical results apply to the walnut baseline, not later edits.
- Fabric-03 and Fabric-08 candidate: periodic converging stitch legs and rounded yarn heads replace the old cell-local U motifs; yarn/fabric tone and rib height now cross cell boundaries continuously. Yarn crest roughness is computed from the same profile. Rendered flat and sphere previews with seeds 42 and 137; visual evidence is provisional. Full revised-generator numerical audit and independent visual signoff remain open.
- Local validation: 80 tests passed. All 84 recipes were checked against 38c6a80 at both seeds, 128 px, across six channels; only fabric-03 and fabric-08 changed. Both have decoded six-channel strip parity at 101 × 139 and continuity checks at stitch joins.

- 2026-12-03: full material audit 46999742965, source 0d33edd9, completed all 12 category jobs successfully. All 12 direct/transitive generator, export and audit input Git blobs match merged main 13bf3691. Numerical status PASS for these exact inputs only; the release gate now rejects stale evidence after any listed input changes. No visual, SERP, device or production approval is implied.

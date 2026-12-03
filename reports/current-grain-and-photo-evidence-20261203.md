# Current material and real-photo evidence — 2026-12-03

## Material
Run https://github.com/garrison2025/Texture_PBR/actions/runs/47070386216 tested commit 549addef245f2c0b3a9e1fc841a28615ec9d1fdb. All 12 category jobs succeeded. Downloaded artifacts: 336 numerical cases, 84 distinct recipes, 12 complete 4096² six-map cases; SHA-256 recomputed for all 168 evidence PNGs. Current merged audited source blobs match this run. Generator fingerprint: 7a6a5caaac02e523c10b48b0df9cfa44c2a1f324f70657628a19c51b75296e2d.

Actual paired contact-sheet inspection: wood-03 no longer repeats a conspicuous pith; arcs are more homogeneous but look too regular in large views and need independent physical cross-section assessment. wood-04 significantly reduces artificial broad swirls; dark eyes remain visibly repeated. wood-02/05/06 same default appearance to thumbnail precision. grass-03 patch regions smaller and less dominant, still stylized; asphalt-04 repeated broad islands reduced, repair boundaries more subtle. These observations are not six-axis human scores. Visual gate remains FAIL.

## Photography
Run https://github.com/garrison2025/Texture_PBR/actions/runs/47071301666, tested 2d875412a278f57e704baa3ba0381c2b8493e177, both jobs succeeded. Independently read artifacts 15702141556 (Snowman) and 15700903326 (Plaster). Both actual browser exports equal the direct solver, with source file digests and no external browser requests. CC BY 4.0 test-only DIR data: https://huggingface.co/datasets/SeokjunChoi/display-inverse-rendering-dataset . Plaster original nine hashes enforced; Snowman full dataset revision 0fa9faa5d30a995edc62383c44b0d250ca766e3f. Snowman initial run 47071003418 failed exposure limits, then used metadata-only direction/conditioning/exposure selection [40,130,135,142]. Plaster [8,112,136,127]. No truth fitting.

| Object | Encoding | Baseline truth coverage | Baseline mean / P95 angular error | Common-mask count | Drift P95 before / after known shift correction |
|---|---|---:|---:|---:|---:|
| Plaster | linear | 73.60% | 16.15° / 38.31° | 28,392 | 12.64° / 1.48° |
| Plaster | sRGB | 31.42% | 25.11° / 58.49° | 11,463 | 23.08° / 2.92° |
| Snowman | linear | 2.19% | 28.90° / 73.44° | 238 | 36.65° / 4.23° |
| Snowman | sRGB | 39.24% | 26.65° / 50.11° | 6,431 | 22.82° / 4.45° |

Drift refers to deviation from unshifted predicted normals, NOT ground truth. Actual photos were artificially shifted. Common-mask ground truth P95 in Snowman linear mode worsened from 67.95° to 82.62° after correction; retain the failure and low coverage. Near-field lighting and non-Lambertian surfaces are outside the ideal product model. No real photo final quality approval; original self-made planar cardinal-light capture remains missing.

## Current competitor subset
Run 47068252342 succeeded for nine core recipes and 54 actual normal PNGs. Since the later grain changes affect wood and dry grass, a fresh two-category comparison is triggered by this evidence branch. No all-task comparator certification, human final visual approval, or index release approval.

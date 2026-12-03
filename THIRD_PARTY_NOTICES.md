# Third-party notices and source boundaries

Checked 2026-12-03. This is a distribution/source inventory, not a legal ownership certification. The application ships no npm production dependencies. See [the machine-readable source ledger](data/asset-rights.json) for every public source path and scope. Source copyright ownership, branding and the final commercial output grant remain subject to operator approval. No external test asset is a production texture or part of the 84 original recipe inventory.

| Component | Scope | License / source |
|---|---|---|
| Playwright and playwright-core 1.65.1 | Locked development tests only | [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE), [notice](https://github.com/microsoft/playwright/blob/main/NOTICE) |
| Phaser 3.90.0 | One-time actual compatibility fixture | [MIT](https://phaser.io/download/license) |
| free-tex-packer-core 0.5.0 | One-time reference benchmark, not shipped | [MIT](https://github.com/odrick/free-tex-packer-core/blob/master/LICENSE.md) |
| Poly Haven diffuse/color map previews | Development-only source test list; not raw calibrated photography | [CC0 asset license](https://polyhaven.com/license), [source list](data/photoderived-fixture-sources.json) |
| NormalMap-Online | Public external comparison/reference | [MIT repository](https://github.com/cpetry/NormalMap-Online) |
| Materialize | Reference only; no port authorized | [GPL-3.0 repository](https://github.com/BoundingBoxSoftware/Materialize) |
| Architextures | Reference only; automated use restricted | [Terms](https://architextures.org/terms) |

No third-party material packs, fonts, externally hosted runtime libraries, competitor UI, or benchmark artifacts are intentionally shipped in dist. The automated distribution inventory checks source/asset membership and the lock; it cannot prove historical authorship or absence of all source-code similarity. One-time reference tool transitive packages and browser/engine binaries are not certified by the recurring npm lock. Preserve their upstream notices if they are distributed separately. Trademarks remain their owners' property; compatibility references do not imply endorsement.

### One-time real photography evaluation

Seokjun Choi, Hoon-Gyu Chung, Yujin Jeon, Giljoo Nam and Seung-Hwan Baek, *A Real-world Display Inverse Rendering Dataset*, ICCV 2025. [Project](https://michaelcsj.github.io/DIR/); [dataset card, CC BY 4.0](https://huggingface.co/datasets/SeokjunChoi/display-inverse-rendering-dataset); [license](https://creativecommons.org/licenses/by/4.0/). DIR-pms PlasterPNG used only in a bounded development experiment. Selected images are decoded/quantized to 8-bit grayscale or RGB without spatial resampling, and tested against supplied scan normals. No photo inputs or ground-truth maps are shipped in the website. This is not the original authors' 144-light benchmark or an own calibrated four-cardinal-light capture.

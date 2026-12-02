# V2.3 §10.3 competitor evidence ledger — 2026-12-02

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

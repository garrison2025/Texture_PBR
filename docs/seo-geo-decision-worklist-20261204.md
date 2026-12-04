# V2.3 SEO/GEO final-decision worklist — 2026-12-04

This is a review worklist, **not final SERP approval**. 108 frozen rows are still NOT_RUN; 40 proposed routes HOLD and indexable=null. No new keywords, route, claims or metrics added. Direct US Google/Bing query access was unsuccessful in this review. Preserve `data/serp-review.json`, `src/seo-decisions.json` and the fail-closed build. The 2026-12-03 discovery report does not establish US/device-specific ordered positions.

## Per-route decision matrix

| Route | Planned primary (existing) | Intent | Final evidence status |
|---|---|---|---|
| /normal-map-generator/ | normal map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /normal-map-converter/ | normal map converter | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /bump-map-generator/ | bump map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /height-map-generator/ | image to height map | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /displacement-map-generator/ | displacement map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /roughness-map-generator/ | roughness map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /metallic-map-generator/ | metalness map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /specular-map-generator/ | specular map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /ao-map-generator/ | ambient occlusion | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /emission-map-generator/ | emission map generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /albedo-map-generator/ | albedo map | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /textures/wood/ | wood texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/brick/ | brick texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/stone/ | stone texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/metal/ | metal texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/concrete/ | concrete texture seamless | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/fabric/ | fabric texture seamless | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/grass/ | grass texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/carpet/ | carpet texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/leather/ | leather texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/tile/ | tile floor texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/asphalt/ | asphalt texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /textures/plastic/ | recycled plastic texture | MATERIAL_ACQUISITION_CONDITIONAL | HOLD / pending |
| /seamless-texture-generator/ | seamless texture generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /texture-tiler/ | texture tiler | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /seamless-texture-checker/ | seamless texture checker | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /texture-blender/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /batch-texture-converter/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /noise-texture-generator/ | noise texture generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /voronoi-generator/ | voronoi tessellation generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /camouflage-pattern-generator/ | camouflage pattern generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /pattern-generator/ | image pattern generator | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /texture-generator/ | texture generator | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /pbr-channel-packer/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /texture-atlas-packer/ | texture atlases | MIXED_TASK_CONDITIONAL | HOLD / pending |
| /sprite-sheet-maker/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /texture-compressor/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /texture-memory-calculator/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |
| /pbr-texture-generator/ | pbr texture generator | DIRECT_TASK_CANDIDATE | HOLD / pending |
| /3d-material-preview/ | No verified keyword | INDEPENDENT_TOOL_NO_VERIFIED_VOLUME | HOLD / pending |

## Evidence needed

- Direct tasks: ordered top 10–20 dated US organic results, device, engine, ranked URLs/title/type, exact task/output match.
- Mixed: exclude geography/DEM, definitions, image slicing, purchasing and unrelated tasks as appropriate; preserve one canonical target.
- Materials: actual editable procedural downloads and exact recipe match; do not portray synthetic materials as scans. Keep unsupported specific-material terms HOLD.
- Independent tools: prove unique task value, accessible content and representative outputs; do not fabricate search volume.
- GEO: factual visible answers, reproducible examples, limitations, valid visible structured data, crawl eligibility only after approved final deployment. No guaranteed citations or index claims.

Existing plan counts: {"DIRECT_TASK_CANDIDATE":14,"MIXED_TASK_CONDITIONAL":7,"MATERIAL_ACQUISITION_CONDITIONAL":12,"INDEPENDENT_TOOL_NO_VERIFIED_VOLUME":7}. Use the existing reviewed SERP importer and release checks; do not overwrite frozen evidence or invent rankings.

## Incremental evidence staging (one-time local use)

Use `node scripts/stage-reviewed-serp.mjs batch.json - staged-01.json`, then `node scripts/stage-reviewed-serp.mjs next-batch.json staged-01.json staged-02.json`. Each batch is actual reviewed records following the existing schema; all rows require 10–20 ordered US organic results. The output file must be new, so earlier evidence is preserved. Duplicate keywords, frozen metric changes and invalid records are rejected. The final 108-record staging file may be dry-run through the existing `import-reviewed-serp.mjs` after independent evidence review. The authoritative baseline and release gate are unchanged until genuine complete evidence is approved. This does not acquire results or authorize indexing.

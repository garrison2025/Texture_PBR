# Initial visual audit (2026-12-02)

Reviewed the 84 generated flat/shaded-color/repeat sheets from workflow 46823182484. This is a preliminary image review, not a calibrated six-criterion professional acceptance.

- Wood: grain looked mechanically sinusoidal and some boards repeated too regularly. wood-09 was diagonal diamonds rather than herringbone. wood-10 chevron still requires precise physical geometry.
- Brick: running/stacked structures distinguishable, but surface color was overly regular; brick-08 was a diagonal grid rather than rectangular herringbone.
- Tile: tile-02 was a diagonal grid; hexagonal, chevron, octagon-dot and woven layouts need independent geometry validation. Existing exact rectangle mode remains limited.
- Grass: most blade patterns appeared nearly uniform at overview scale. Leather grains and pores were too regular.
- Metal, concrete, stone, fabric, carpet, asphalt and plastic: distinct procedural patterns are visible, but this does not establish scan-grade realism or all six PBR map alignment criteria. Some preview variants are difficult to distinguish at thumbnail scale.

Current patch replaces the three incorrect herringbone approximations with a repeatable orthogonal rectangular-cell tiling, adds irregular multi-scale wood fiber variation, localized seeded blade fields and warped leather pores. These are new generated algorithms; regenerate evidence before any visual pass claim. The original 336-case/12-category evidence is for the preceding algorithm revision. Full six-criterion visual scoring remains pending.


## Second evidence review — 2026-12-02

Downloaded all 12 category artifacts from run 46830364875 (commit cf55e47), opened 84 flat / GGX sphere / 3×3 repeat sheets grouped by category. This is an actual image review of the preceding default-mode output, not a six-criterion pass or a competitor benchmark.

- Wood: 01/07/11/12 show boards; 02/05/06 are still overly regular fiber waves; 03 has conspicuously repeated bull's-eye rings and 04 repeated knot centers. 08 and 09 have recognizable alternating blocks and herringbone. 10 has a slanted lattice rather than readable alternating mitres.
- Brick: 01/03/04 and 08 show the intended main bond; 02, 05, 06 and 07 have ambiguous repeated modules, and some face colors appear mechanically uniform. Improve default geometry and face microstructure.
- Tile: 01–04 are recognizable, but 05 resembles a diagonal lattice, 06 has simplified basketweave, 07 has regular speckles, and 08 shows lines through the small square insets. Replace shortcuts with validated layout sampling.
- Stone: 01 and 07 are visibly close to one another; 03 and 05 have mechanical horizontal bands; 06 shows densely repeated zigzag veins.
- Metal: rust and patina (02/06) stand out; 01/04/05/07 are similar at overview scale; 08 has periodic dimples. Further reference comparison needed.
- Concrete: 01/02/04/05 have low distinction at overview scale; 06 shows regular crack lines.
- Fabric: 01–08 generally read as cloth; weave detail and differences need close-up comparison.
- Grass: 01–06 remain too uniform at overview scale; blade/leaf structure needs a closer reference-based assessment.
- Carpet: loop and rib motifs are recognizable; 06 looks like large regular dimples rather than convincing pile.
- Leather: 02 has large polygonal pores, 01/03/06 are close at overview scale, 04/05 distinguishable but remain procedural.
- Asphalt: 01–03 are similar fine aggregate; 04 shows large patched areas.
- Plastic: 03 has distinct speckles, 01/02/04 mostly distinguished by surface response rather than structure.

Priority correction in this commit: default chevron wood/tile, default complex brick/tile layouts, octagon square inset coloring, odd-count subway wrapping, wood growth-ring/knot variation and brick face microstructure. Re-run the visual sheets on the new commit. Do not treat the previous review as a final six-criteria score, measured scale, or scan-grade realism.

## Fourth correction — following review of e5d69b0 evidence

The per-recipe review is retained in reports/visual-review-e5d69b0.json. Explicit failures: stone-08 (dry stone wall), grass-01 (short lawn), grass-06 (dense fescue), carpet-06 (geometric tufted rug). Implemented variable-width horizontal dry stone courses, two-layer blade coverage and dense base foliage, and fine pile relief over a separate diagonal geometric motif. The prior review is not upgraded to PASS by these code edits; new output requires review.

## Recheck of four explicit failures

Opened actual before and after flat/GGX/repeat outputs for stone-08, grass-01, grass-06 and carpet-06 from run 46835698873, commit 1fd7f03. The wall now reads as horizontal courses, both grass recipes show green ground cover with blade detail rather than sparse brown soil, and carpet has diagonal pile-height bands rather than large mechanical dots. These four visibly improved; stone remains too rectilinear for some dry stone references, and dense grass/carpet fine detail still needs close-up and scale assessment. The earlier per-recipe record is preserved and no final six-axis signoff is claimed.

## 29 low-score recipe corrections

Revised wood-02/03/04/05/06, brick-02/05/06, stone-03/05/06/08, concrete-04, fabric-03/04/07/08, grass-02/04/06, carpet-01/04/06, leather-04/05/06, tile-07, asphalt-03, plastic-04. Changes use independently seeded knot/ring fields, visible masonry bond contrast, warped geological bands, formwork joints, knit loops/slub/canvas/rib fields, layered blades/clover, irregular loop and shag pile, embossed/cracked leather masks, random mineral chips, weathered fissures and injection flow. No recipe names/count changed. Prior visual scores remain provisional; new contact sheets must be reviewed before acceptance.

## Current human-review workflow (2026-12-04)
The current full material audit is 47217581570. Current independent alignment run 47219492950 provides a verified template for all 84 image pairs in artifact 15782011051. Do not reuse previous AI scores as signoff. Import a real reviewer JSON using `node scripts/import-visual-review.mjs reviewed.json`; dry run verifies exact current image digest, recipe set, algorithm fingerprint, six score axes, date and evidence. Explicit `--write` stores partial progress in a new fingerprinted report while keeping materialVisual FAIL/NOT_RUN pending independent confirmation. It does not make a legal/physical or publication approval. A full review must still be verified by actual reviewer and operator. No runtime route added.

## Operator-approved final review method, 2026-12-04
Mandatory human signoff is replaced by competitor-assisted AI visual review with actual CC0 ambientCG category previews, all current flat/repeat/sphere and channel image hashes, and independent current normal/scalar evidence. The V2.3 original six-axis 10/12 threshold remains. 84/84 assessed, 72 pass, 12 fail. A completed review is not 84/84 quality PASS. Reference lighting and source material differ; scores do not certify physically measured scale. See reports/visual-review-competitor-20261204.json. Do not request manual signoff for this material review method. On changed algorithm or image hashes, regenerate evidence and repeat affected visual review.

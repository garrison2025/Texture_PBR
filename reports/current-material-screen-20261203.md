# Texture PBR production-output review · 2026-12-03

- Site revision: `0dc1856c5ab0e3eef49bbcc773601da129988db3`.
- All 84 recipes were viewed, including base color, 3×3 repeat, CPU render, normal, and roughness thumbnails. Fourteen samples were also inspected at 384px, with filtered repeat previews and close-ups across the wrap boundary. Two preview seeds produced distinct base map hashes in all 84 recipes. The [numerical evidence and full channels](https://github.com/garrison2025/Texture_PBR/actions/runs/47050625463) are available separately.
- The flat, repeat and lit views show recurring end-grain rings at wood-03, repeated knots in wood-04, a repeated curved vein silhouette in stone-06, and repeatable bare-patch outlines in grass-05. Grass-06 and carpet-04 retain their small-scale structure in close-up, with recognizable procedural repetition at wide view. Leather-02 grain scale and asphalt-03 crack and aggregate scale need reference measurements.
- The apparent breaks in some tile thumbnails warrant full-size inspection. At 384px, tile-01, tile-02, tile-05, and tile-06 showed aligned grout patterns in the inspected joins. Their raw opposing-edge sample differences are not a standalone seam failure metric for grouted materials.

| Fixture | Current wrap difference | Archived reference wrap difference | Current join residual P95 | Archived reference join residual P95 |
| --- | ---: | ---: | ---: | ---: |
| grass | 1.72% | 3.22% | 9.61% | 14.90% |
| stone | 0.93% | 2.16% | 6.47% | 10.00% |
| fabric | 2.61% | 4.34% | 23.53% | 28.63% |
| brick | 0.94% | 1.10% | 2.75% | 4.31% |
| wood | 0.85% | 1.33% | 2.94% | 5.29% |

[Same-input comparison run](https://github.com/garrison2025/Texture_PBR/actions/runs/47052756987) checks five photo-derived crops against three stored reference outputs per input. Every compared file is checked by SHA-256. The current result retained the central pixels in each case and changed average non-wrap gradients more than the reference in all five cases. The archived reference was not rerun. Two-by-two joins and raw metrics are available in the workflow artifact.

| External acceptance | Current status |
| --- | --- |
| Human material signoff | Remains open. The screening identifies issues and retains exact generator and thumbnail fingerprints for an independent review. |
| Full competitor acceptance | Five photograph-derived seam cases now have current-code quantitative comparisons, in addition to the earlier 36 normal-map cases. Additional raw-photo and PBR bundle comparisons and appearance review remain open. |
| Windows GPU and mobile | Radeon 780M native hardware D3D11 device creation succeeded at feature level 11.1. Headless Edge did not reach the local preview harness. Application WebGL and physical iOS/Android performance remain unverified. |
| US device-specific Google | Direct US-parameter Google responses were unavailable for the three core queries. The 108-keyword/1,062-result US discovery inventory remains available. |
| Commercial output grant | Operator authorization and formal rights signoff remain open. |

# Initial visual audit (2026-12-02)

Reviewed the 84 generated flat/shaded-color/repeat sheets from workflow 46823182484. This is a preliminary image review, not a calibrated six-criterion professional acceptance.

- Wood: grain looked mechanically sinusoidal and some boards repeated too regularly. wood-09 was diagonal diamonds rather than herringbone. wood-10 chevron still requires precise physical geometry.
- Brick: running/stacked structures distinguishable, but surface color was overly regular; brick-08 was a diagonal grid rather than rectangular herringbone.
- Tile: tile-02 was a diagonal grid; hexagonal, chevron, octagon-dot and woven layouts need independent geometry validation. Existing exact rectangle mode remains limited.
- Grass: most blade patterns appeared nearly uniform at overview scale. Leather grains and pores were too regular.
- Metal, concrete, stone, fabric, carpet, asphalt and plastic: distinct procedural patterns are visible, but this does not establish scan-grade realism or all six PBR map alignment criteria. Some preview variants are difficult to distinguish at thumbnail scale.

Current patch replaces the three incorrect herringbone approximations with a repeatable orthogonal rectangular-cell tiling, adds irregular multi-scale wood fiber variation, localized seeded blade fields and warped leather pores. These are new generated algorithms; regenerate evidence before any visual pass claim. The original 336-case/12-category evidence is for the preceding algorithm revision. Full six-criterion visual scoring remains pending.

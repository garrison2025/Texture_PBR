# Release gates and evidence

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

Current evidence: [release-evidence.json](../reports/release-evidence.json); operational handoff: [operator-release-handoff.md](../docs/operator-release-handoff.md). Historic observations below are retained for traceability, **not current gate status**.

## Historical gate notes (superseded where inconsistent)

This repository is a preview release, not a claim of commercial certification.

| Gate | Evidence | State before production |
|---|---|---|
| 50 capabilities, 40 routes, 84 recipes, 364 keyword mappings | validate.yml + catalog | Verify current commit |
| 336 numerical material combinations and 12 category 4K packages | material-acceptance.yml | Inspect current run; visual quality remains separate |
| 84 recipe visual reviews (six criteria, score >=10/12 and no zero) | reports/visual-review-e5d69b0.json and latest images | AI-assisted review complete; structural FAIL and incomplete six-axis signoff |
| 36 core recipe / mature competitor same-input benchmarks | 36 normal-map fixtures, 216 exports, calibrated comparison and separate seam/PBR evidence | Partial task evidence. Full output comparison and independent review remain open |
| Local origin separation and CSP | isolation-browser.mjs | local HTTP only |
| Actual HTTPS domain / workspace and CMP | production browser / DNS / consent checks | BLOCKED: domains and ad configuration absent |
| 8K | device capability, memory, actual outputs | Disabled |
| P0 Engine export contract | engine-target-fixtures.mjs; actual decoded PNG, independent channel reference, OpenGL/DirectX, color space metadata, height bit depth, CRC and ZIP | Required: 8 representative bundles must pass against current code in CI and before production |
| P1 Actual Unity/Unreal import/render | engine-tests/; optional one-time licensed editor environment | NOT_RUN, non-blocking; do not imply real editor verification |
| Existing representative engine evidence | Blender and glTF: run 46833697628; Godot run 46834362280 | Representative imports passed; not universal compatibility |
| US 108 keyword SERP | data/serp-review.json | 1,062 result URLs collected for 108 US-English queries. Device-specific ranking and release decisions remain open |
| Formal domain, contact, indexing and rollback | Cloudflare deployment history | BLOCKED: domain not provided |

## Deployment and recovery

The existing Pages project builds main using `npm run build` and `dist`. It remains ad-free and noindex. Production workspace and outer builds must be separately deployed at distinct approved HTTPS origins; no ad script before actual privacy and consent tests. Build settings and current commit must match. Keep the previous validated commit SHA and deployment ID. To recover, use Cloudflare's deployment rollback to the last known good version, then reconcile GitHub main using a reviewed revert (never force-push). Verify all 40 routes and asset hashes after rollback. A written recovery procedure is not a performed rollback drill.

The existing GitHub monthly schedule is unchanged. Full category testing is one-time or manually dispatched; do not add paid monitoring or repeated heavy schedules.

Run `node scripts/release-gate.mjs` to validate the evidence inventory; `node scripts/release-gate.mjs --production` fails closed until all required signoffs exist. This is an evidence validator, not a Cloudflare deployment or publication action.

### HTTPS candidate deployment verification

After deploying the noindex candidate pair to the intended HTTPS origins, set `OUTER_ORIGIN` and `WORKSPACE_ORIGIN` to those origins and run `node scripts/verify-deployed.mjs --candidate` from the commit being verified. This verifies the two revisions, 40 editor routes, private assets, crawl directives and absence of a public sitemap. Run the browser isolation and Cloudflare rollback exercises separately. After approval, the production HTTP check also validates that `www` and the primary `texture-pbr.pages.dev` host redirect permanently to the apex with the path and query intact.

## User-approved engine gate amendment (2026-12-02)

Only the four actual editor targets (Unity Standard, URP, HDRP, Unreal) are advisory P1; their actual results remain NOT_RUN until evidence exists. All other V2.3 gates remain unchanged. Export format correctness is P0 and fail-closed. No periodic editor tests, licensed dependency or paid services. A reported actual import failure must be accurately disclosed; a format or channel defect must still fail P0. Do not market untested editor versions as verified. The old V2.3 specification remains historical; this amendment supersedes only the listed engine-import gate.

## Current technical SEO and core comparison evidence

The static route audit checks the actual 40 build pages for unique title, H1 and description, three meaningful workflow sections, image alt/dimensions, and preserved noindex. It records real build hashes and distinguishes technical checks from actual indexability. Production HTTP checks enumerate every private runtime module, not just the original five. The dedicated current-core branch triggers a one-time rerun of 36 height-to-normal comparisons. It does not certify full six-map appearance or external publication and does not add a schedule. HTTP 403/429 reference access stops rather than retries or bypasses.

## 2026-12-03 follow-up audit

PR #41 merged after the 50-ID representative browser contracts (run 47027911435) and branch validation passed. It includes invalid-file recovery, actual exported-file hashes and 40 desktop/mobile viewport captures; it is not an independent human or physical-device signoff. The 36-core normal comparison run 47027910858 completed, but matched parameter / perceived material quality certification is still open.

Recurring CI and the primary feature/cross-browser audits now use a committed, integrity-pinned Playwright development lock; no runtime dependencies are added. The monthly run checks installed package licenses, audits npm high/critical advisories and records asset sizes and the single cron. The lock metadata comes from registry.npmjs.org exact version metadata. Historical one-off competitor/editor workflows can have separate reference dependencies; do not treat the recurring lock as a full third-party reference audit. Account-wide free quotas, repository protection and external rights still need administrator/owner verification. Do not auto-enable ads or indexing, lower quality gates, or buy services to resolve these blockers.

External blockers: independent current 84-recipe visual signoff; calibrated self-made four-light photo sample; remaining permitted same-input comparisons; US device-specific SERPs and final per-route decisions; physical mobile/GPU acceptance; domain, contact, HTTPS isolation, paired production rollback, consent/ads approval, Search Console/Bing and actual engine import advisories. Keep preview noindex/ad-free until the applicable gate is satisfied.

## Low-risk monthly documentation repair

The only automatic source change permitted here is `docs/generated-route-inventory.json`, deterministically derived from the frozen catalog and keyword mapping. The existing monthly workflow first completes validation, browser and online checks. A repair job runs only on actual drift; it refuses stale main, other changed files, and existing unreviewed repair branches, then proposes one PR with an explicit rollback base. No direct main push or automatic merge is enabled: current main protection and required checks are not confirmed, and GitHub token PR creation may be disabled. A failure is included in the monthly issue. No extra schedule, paid service, or algorithm/SEO/rights mutation. The unit test injects drift, verifies regeneration and idempotence, rejects symlinks and checks the input files remain byte-identical. Live repository PR creation remains untested until an actual permitted drift occurs.

## Real photography evidence, 2026-12-03

Run 47035510425 processes nine source files from the authors' CC BY 4.0 DIR-pms Plaster sample, with hash-recorded four real 612×512 RGB images and 44,176 valid scan normals. The fixed selections are not canonical top/right/bottom/left; source directions are entered exactly. Linear interpretation covers 32,513 pixels (73.60%), mean angular error 16.15°, P95 38.31°; sRGB covers 13,879 pixels (31.42%), mean 25.11°, P95 58.49°. Both encodings reported because transfer metadata not independently certified. Source hashes and exact settings are persisted. Do not mark self-made real sample or complete competitor quality as PASS. The upgraded feature retains ordinary cardinal presets and rejects ill-conditioned lights. One-time Python dependencies are not shipped or scheduled.

## Ash and birch growth bands, 2026-12-03

The ash and birch recipes now vary both the spacing and strength of growth bands. Ash retains deeper, longer vessels; birch uses shorter, finer fibres. A baseline/candidate review used the same original seeds and 384×384 working images. The share of row variation at the original growth frequency decreased for both seeds in both materials: ash 0.02477 → 0.00353 and 0.01159 → 0.00336; birch 0.00746 → 0.00174 and 0.00501 → 0.00293. Integer-period sampling and pixel wrapping were checked. This frequency check describes repetition in the two rendered recipes. The 12-category numerical audit and independent visual signoff remain separate.

Separate Windows Node exports of ash and birch each produced six 4096×4096 PNGs, including 16-bit height. The observed wall times were 82.4 s and 64.4 s. These durations describe the local script and machine. Browser and physical mobile performance still need their own observations.

The refreshed material acceptance [run 47050625463](https://github.com/garrison2025/Texture_PBR/actions/runs/47050625463) passed all 12 categories. The 336 numerical cases and 12 category 4K packages use the current audit input hashes recorded in the release evidence.


## Final current-release handoff (2026-12-03)

- Current numeric material evidence: 47070386216, 336/336 cases, 12/12 actual 4K six-map packages and 168/168 image digests. Independent coordinate/encoding audit 47079251509: 84/84 current 512px seed-42 cases, 88,080,384 scalar sample positions, 322,392 normal samples; maximum scalar error 0 LSB, maximum angular error 0.378913 degrees. This does not approve appearance. Boundary gradient observations require visual judgment; stronger joint/edge transitions occur in tile-05, wood-07, wood-12, tile-06 and tile-02, among others.
- Current 36 core matched-input normal comparison: 47074986445, 216 exported PNGs, 17 of 24 held-out cases lower calibrated P95 on our output, medians 2.1238/3.7167 degrees. Exclusions and task-specific limits retained. Do not mark all competitor tasks certified.
- Current photograph run 47074840581: actual Plaster/Snowman capture and browser export checks, fixed color channel choices, original 16-bit grayscale synthetic input regression. See reports/photometric-channel-evidence-20261203.md. Low coverage/high angular error in some cases is a real remaining limitation. A public near-planar research dataset (https://photometricstereo.github.io/diligentpi.html) was identified but no clear commercial-test permission established; no samples taken or distributed.
- Current export fix PR #69 and CI 47079465922: actual output settings are snapshot-bound; stale bundles rejected; archive uses Blob ZIP and memory preflight. Physical devices remain separate.
- Actual US SERP not verified: third-party browser service was unable to start, direct search-result page access unavailable. Keep 108 rows NOT_RUN and all production decisions fail-closed; do not copy discovery result order as rankings. Use data/serp-review.json as frozen baseline. scripts/import-reviewed-serp.mjs accepts all 108 externally reviewed rows with ordered 10–20 actual results, date, engine, US device, evidenceRef, task and decision; dry-run before --write. It validates structure only, not evidence authenticity. Final 40 route decisions still need independent review.
- Public repo uses standard GitHub-hosted runners, free compute per official https://docs.github.com/en/actions/concepts/billing-and-usage; account-wide other usage/storage not verified. main actually unprotected. Monthly status now records branch protection state and reports an existing deduplicated issue for unprotected/unverified state. It does not change settings. Admin: https://github.com/garrison2025/Texture_PBR/settings/branches -> add main rule; require pull request, 0 approvals for single maintainer, require checks validate, browser-smoke, material-quality from GitHub Actions, require current branch, disallow force push/delete, apply to administrators. Confirm each check name in UI. Never require conditional online-preview or monthly-only jobs. Do not claim protected until actually verified. 
- Owner approval and approved exact source fingerprint remain required before publishing the original-output royalty-free grant; docs/output-license-approval.md is the current proposed scope. Do not sign on behalf of the owner. Formal domain, workspace origin and verified contact not provided. Use existing candidate-pair deployment and real HTTPS isolation/rollback before indexing. Then Search Console/Bing, permitted relevant backlinks, consent and monetization.
- Physical Android Chrome, iOS Safari, and real desktop browser/GPU evidence requires devices. Prior headless Linux/Windows evidence is not substitute. Unity/Unreal actual imports advisory; P0 eight export contracts remain required. No new feature, route, runtime dependency or recurring schedule.

## End-grain correction (2026-12-04)
A current 192px/3×3 wood-03 sheet still resembled longitudinal face grain, despite the numerical audit. Corrected to periodic nested transverse ring arcs with an offset pith, variable latewood, rounded vessel pores, fine radial rays and sparse tapered radial checks. Anatomy reference: https://www.wood-database.com/wood-articles/hardwood-anatomy/ and https://www.mdpi.com/1999-4907/14/3/644 (descriptive references only; no copied photos or data). Local growth pitch varies due to the periodic radial coordinate. Keep all 84 original recipes. Full numeric/visual evidence and changed wood core comparator must be refreshed; no stale approval reused.


## Current material revision after transverse end-grain correction

All 12 category jobs passed in [47217581570](https://github.com/garrison2025/Texture_PBR/actions/runs/47217581570). All 12 artifact ZIPs were independently opened, 336 numeric cases and 12 actual 4096x4096 six-map verified-payload report sets confirmed, and 168 PNG SHA-256 digests recomputed. Only wood-03 image bytes changed relative to prior audit. All 12 input Git blob hashes match merged main 8749da9. The prior provisional six-axis review is explicitly historical and cannot authorize publication. Current digest e7121cb9bf7f8724e7f04aedd9baaede83e4467c63126f198dedafd42a4c9802. The existing one-time alignment and core workflows re-evaluate current outputs and build a fresh NOT_REVIEWED human-review JSON template. No new schedule.

## Original-output policy and scope-bound approval (2026-12-04)
PR #73 implements the requested limited free commercial-use policy in Terms and Licenses, linked from recipe galleries and footer. This is not a source ownership or trademark attestation. `rightsApprovalFingerprint` schema 2 binds the actual legal-page build scripts and production/candidate transformations, package manifests/lock, notices, generator and public source files, provenance assertions and policy in the ledger. Only ownerApproval itself is excluded to prevent a recursive hash. Any changed grant or source claim invalidates approval. Use the latest CI rights-inventory.json fingerprint, not the previous version. No owner approval, verified contact, publication, advertising or index eligibility is asserted.

## Current operator amendment (2026-12-04)
For 84-recipe appearance acceptance, use COMPETITOR_ASSISTED_AI_V1 rather than mandatory human signature. Exact current image hashes and actual category reference evidence required, original six axes and threshold retained. Historical first review: 84 evaluated, 72 pass, 12 fail. Current final review: 84/84 PASS; see latest evidence below. Separate physical capture and domain/rights/device/SEO gates unchanged.


## Final current material acceptance — 2026-12-04

- Full current audit [47239752539](https://github.com/garrison2025/Texture_PBR/actions/runs/47239752539) succeeded on attempt 2, all 12 category jobs; 336 numerical combinations and 12 4K six-map report sets. Final wood artifact 15792545721. Actual 168 PNG hashes recomputed; digest 0235ea2119fc9cb4d65a46d9fe867d7444536f0511bea4b5cdd8be50b72abced.
- Independent [47242628564](https://github.com/garrison2025/Texture_PBR/actions/runs/47242628564), artifact 15792226610: 88,080,384 scalar pixels (0 LSB error), 322,392 normal samples (max 0.378912°). Same source inputs. Current AI-assisted competitor visual review **84/84 PASS**, all six criteria retained; no physical scale or human certification. Source f142b77d1a996e8555fb297d0050b082a5a12c59. See reports/visual-review-final-20261204.json and reports/material-final-archive-manifest-20261204.json.
- Previous main aabfe079 online verification passed [47233974534](https://github.com/garrison2025/Texture_PBR/actions/runs/47233974534). New preview merge/deployment and other production gates are separate. US SERP, complete same-input competitor acceptance, physical devices, rights, formal domain/HTTPS/rollback remain open.


## Latest final core and performance follow-up — 2026-12-04
- PR #86 merged as d256a14389b057ebc93dcd9ac4cbacfdb3ee9f65. Current preview HTTP/source check [47254145388](https://github.com/garrison2025/Texture_PBR/actions/runs/47254145388) passed online-preview job 144777061482; Cloudflare build passed. Formal publication remains unapproved.
- Wood/grass actual source runs 47251199353 (successful wood job, overall cancelled during grass apt installation) and 47253519973 (successful grass). Actual archives 15802525845 and 15803272600 opened; all six input PNG and 36 actual output PNG hashes matched. [36-case calibration](https://github.com/garrison2025/Texture_PBR/actions/runs/47253520231) success, artifact 15803780164; all 36 current inputs and 216 exports verified; 17/24 lower local calibrated P95, median 2.123786 vs 3.784915 degrees, 0 vs 201181 excluded among 669240 samples per product. Normal-only, different coverage/settings, no complete §10.3 PASS.
- [CI normal performance](https://github.com/garrison2025/Texture_PBR/actions/runs/47253740930) success, artifact 15803137626: desktop/mobile-emulated 512px P95 82.8/82.9ms; 2K P95 855.458/864.020ms; desktop 4K single normal P95 3331.827ms; three exact repeated PNG hashes. 4-core Linux software GPU; not real device, AO/full PBR ZIP latency or field CWV certification.
- Optional repair budget guard merged; stops optional repair on >=720 runner seconds, >=40MiB run artifacts, unavailable telemetry or unprotected main. Mandatory tests remain intact. Account-wide GitHub/Cloudflare actual quotas and main protection still require account administrator.
- Actual rights inventory 15802268231 checked on merged source; technical inventory PASS, owner approval BLOCKED. Current fingerprint 3f153d36da4488c4be8c086fb95dbdd91c090615b2eb013fe078867e6f6d258b. Obtain fresh inventory if any bound input changes. US108 SERP, full competitor suite, self-made controlled photo, physical device, production domain/contact/HTTPS/rollback still open. See docs/operator-release-handoff.md.

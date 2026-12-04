# Operator handoff — V2.3 remaining external prerequisites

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

## Historical handoff notes and procedures (superseded where inconsistent)

Current validated product preview: b3c035f5fce2091a137d1eae3a2b471e759020ff, online-preview run 47259131258 passed. Scope remains 50 features, 40 product routes, 84 material recipes, 364 original keyword rows. No paid service, new schedule or new runtime dependency.

## Account controls (not applied by this document)
- Repository Settings → Branches / Rulesets: target main; require pull requests and successful validate, browser-smoke, material-quality checks from Validate preview. Require branch up-to-date; prohibit force pushes and deletions. Keep administrator bypass disabled where supported. Sole operator need not require an impossible separate reviewer. Do not require main-only online-preview on PRs. Verify actual rules and protected=true using API. Current observed protected=false. https://github.com/garrison2025/Texture_PBR/settings/branches
- Account Billing & licensing → Budgets and alerts: inspect included quota across all repositories, disable paid overage/stop usage at budget where supported, set Actions paid spending budget to zero if available. Verify Cloudflare Pages plan and shared builds/usage in dashboard. Do not purchase resources. Repository's optional work guard is not an account-wide guarantee. https://github.com/settings/billing

## Output rights
COMPLETE for the approved snapshot. Operator attestation: docs/output-rights-operator-approval-20261204.md. Latest main inventory artifact 15804439095, postapproval artifact 15805777466; fingerprint 3f153d36da4488c4be8c086fb95dbdd91c090615b2eb013fe078867e6f6d258b. No reapproval needed for unbound test and documentation changes. Any change to fingerprint-bound sources or legal claims requires genuine fresh approval. No independent legal certification.

## Search intent
All 108 frozen US evidence rows remain NOT_RUN; no compliant Google/Bing ordered 10–20 organic results recovered. Direct US Google normal map generator and Bing seamless texture generator query URLs inaccessible during 2026-12-04 recheck. Use actual US search device evidence (engine, country, device, date, ranked organic URL/title/type, evidence ref, task/decision/reason) and scripts/import-reviewed-serp.mjs; exact 108 frozen records. Update 40 route decisions from evidence; HOLD pages stay noindex and out of sitemap. No paid API or automated recurring SERP job.

## Physical and competitor acceptance
Real desktop Chrome/Firefox/Edge/Safari and physical Android Chrome/iOS Safari, device RAM/GPU/browser/version, 512 P95, 2K, 4K capability, AO and ZIP separate durations, stability and storage/isolation. Record failures honestly. Same legal photo and competitor tasks remain pending as detailed in reports/competitor-benchmark.md; no access or license restrictions bypass. Self-made near-planar 4-light capture with independently known lamp positions/exposure and actual output required. Do not treat CI performance, research dataset observations or software GPU as real-device/self-made capture.

## Production launch
Supply purchased apex domain, studio.<apex>, and verified contact email. Build noindex ad-free isolated pair from same commit, deploy workspace first, then outer. Run actual HTTPS candidate checks with OUTER_ORIGIN and WORKSPACE_ORIGIN, parent/child isolation and malicious-parent browser tests. Record both deployment IDs and last known good revisions; test paired rollback and restore with current exact code/HTTP checks. Confirm DNS, certificate, www and pages.dev permanent redirects preserving paths/queries, actual crawler eligibility, final SERP index decisions, the already-approved rights snapshot (recheck fingerprint) and release gate. Only then publish production. Search Console/Bing submissions and real index results separately; AdSense remains OFF until actual approval and consent validation. Local rollback rehearsal is not production rollback. No paid service introduced.


## Monthly manual rehearsal and notification
Main-only manual `Validate preview` dispatch now includes monthly status reporting/actual Issue notification and skips unrelated expensive material-quality job; repair creation remains schedule-only. Dedicated one-time rehearsal tests actual issue lifecycle with an explicitly simulated failure, separate title, duplicate prevention and cleanup; not a real incident. Main protection and account-wide usage remain administrative prerequisites. Actual full scheduled execution, user email receipt and account quotas cannot be inferred from a branch rehearsal. One cron unchanged. Public repository inactivity can disable schedules after 60 days; this workflow cannot detect its own disabling. Use Actions UI/account notifications to inspect last actual scheduled success.


## Latest preview and maintenance evidence — 2026-12-04
Verified preview commit 5bf6dee6409de487c99bddd457948d329ef0826d (run 47264332276, deployment a05893f8-bdb1-480c-89f8-fc4e7b4f6273); previous 7ea6b57. See reports/preview-rollback-registry-20261204.json. Rights inventory 15808340410 APPROVED. Monthly branch rehearsal 47263667815 passed 84 recipes / 50 features and actual issue lifecycle #92. History now derived from actual successful main monthly-report jobs rather than expired artifacts; skipped/invalid timings excluded and per-job rounded minutes estimated, not account billing. One-time workflow registers verified preview tag and dispatches existing main monthly audit; actual results separate. No production domain/paired rollback, US SERP, physical device/capture, or branch-protection admin claim. Actual product uses static ESM JavaScript instead of original Astro/TS; no production dependencies. This is a documented implementation deviation, not an assumption of equivalence to type checking.


## UI grant renewal (2026-12-04)
Operator expressly renewed original output grant for b34ba8b68755db496524f079273934196506346ef3f45eefc35ed3c9b8f73a03; see docs/output-rights-ui-renewal-20261204.md. Prior approved fingerprint remains historical. Preapproval technical inventory artifact 15809511669 verified; fresh CI after ledger update required. No unrelated release gate relaxed.

## Browser-runner reliability correction
The previous main audit browser job downloaded Ubuntu 26.04 apt packages until its 12-minute timeout (144817842773). Actual failure notice [#95](https://github.com/garrison2025/Texture_PBR/issues/95) remains open. The candidate pins browser-smoke to Ubuntu 24.04, installs the lock-pinned Chromium, performs a real launch/navigation probe and runs a bounded system-dependency install only if the probe fails; all browser, accessibility, feature and isolation tests remain mandatory. Candidate success and a future actual healthy main report are separate. No new schedule, runtime dependency or payment.


## Stop redundant acceptance work — 2026-12-04

The frozen V2.3 §10.3 explicitly permits written alternative evidence for unavailable named references, without skipping our own quality gates. See the ten `scopeDecision20261204` rows in [competitor matrix](../reports/competitor-final-task-matrix-20261204.json). Treat the already verified engineering subcontracts as completed within their exact scope; do not rerun unchanged comparisons solely to add evidence. Original named benchmark states and overall gate remain unchanged. Missing real capture and unequal-workload evidence are not passed by this decision.

Minimum genuine external inputs: (1) original four-photo controlled capture plus calibration, and five self-made seam images under §10.3; (2) actual desktop/Android/iOS with browser/device/GPU metadata, output and performance observations under §5.6; (3) if native engine verified claims are desired, properly licensed Unity/Unreal editor runs (already P1 advisory, not a blocker). BrowserStack/TestingBot free programs require actual authorized access and eligibility; no paid account or credentials requested. Existing Chromium-only standalone quick diagnostic is downloadable from [run 47285851307](https://github.com/garrison2025/Texture_PBR/actions/runs/47285851307/artifacts/15817762179); WebKit local file I/O is unsupported in this diagnostic, use real website on Safari instead. This is not a substitute for full device/website acceptance. No new runtime route, cron, paid API, or source rights changes. Do not lower publication gates or imply official compatibility.



## Operator approval superseding scope-only record — 2026-12-04

The operator has explicitly approved lawful independent reference substitution and licensed real research photographs in place of self-capture. See docs/competitor-alternative-approval-20261204.md and the ten approved matrix rows. The competitor-evidence gate now passes **only within approved alternative scope**. Original named results, real-photo numerical errors and physical-device/native-editor statuses remain unchanged. No further repeat benchmark needed without source changes or a concrete regression. Source fingerprint and evidence guard fail closed on stale/missing approval. This does not authorize publication or indexing.


## Android/iOS physical-device waiver — 2026-12-04

Operator explicitly waived Android and iOS actual device acceptance; see docs/mobile-device-waiver-20261204.md. The release checker accepts this limited waiver only with current fingerprint and verified archived hosted bundle evidence; raw physicalMobile remains NOT_RUN. Desktop real GPU performance is P1 unverified and not waived, native engine imports remain advisory. Main PR102 online and full regression pass: run 47287239989. All remaining SEO, domain, contact, production isolation, rollback and account controls remain unresolved. No publication/indexing approval.


## Domain deferred; independent tool intent review — 2026-12-04

The operator deferred formal domain acquisition. Keep preview noindex, ad-free; do not configure invented contact or publish aliases. Seven U-class independent task intents now PASS under §7.6, based on current public reference task descriptions and actual existing local regression; indexable=false until visible original route-specific output example and final publication review. See reports/domain-independent-seo-readiness-20261204.json. US SERP 108 remain NOT_RUN; no fabricated ranks, volumes, KD or CPC. Account-level protection and quota verification remain separate blockers, no new maintenance schedule.


## Worked example candidate and domain-independent remaining work — 2026-12-04

Seven U tools now have original reproducible worked examples generated by actual product functions, 22 PNG files plus memory calculation. Technical run 47289514165, artifact 15819872498, ZIP SHA256 28efed662e54263dd4cdc9a190d6e0dda62e48cfd6d9cbef7138dbee05f918dc independently reviewed. Candidate fingerprint 2dc0a12e759c0bd149f136568f1139c89ad3f7ab7eee034b20edd7a2082d66a1 requires explicit owner approval (prior fingerprint remains historical). Full candidate CI intentionally cannot pass approval-bound tests until renewed; do not publish or merge. Existing runtime source unchanged; no third-party images, no new dependency, no extra schedule. All 40 product and 12 auxiliary rows now have explicit conservative noindex decisions in candidate, no production indexing approval. 108 actual US SERPs remain NOT_RUN; direct Google/Bing blocked, no authenticated provider. Existing incremental evidence importer remains ready. Free provider with adequate country/device quota requires authorized account, no recurring service added. Account protection and paid-overage settings require actual account administrator interface. Desktop real GPU advisory remains unverified. Do not repeat identical hosted tests to change those statuses.


## Operator-approved worked examples — 2026-12-04

docs/output-rights-worked-examples-renewal-20261204.md records explicit renewal of 2dc0a12e759c0bd149f136568f1139c89ad3f7ab7eee034b20edd7a2082d66a1. All 42 public files identical. Seven U tool examples pass candidate technical checks, 22 PNGs and numeric example. Existing competitor and mobile evidence re-bound within original scope. Actual 108 US SERP, overall index approval, account settings and desktop GPU remain pending. Main and deployed validation required; no paid services or additional cron.


## Final practical closeout — 2026-12-04

Operator explicitly approved docs/final-practical-closeout-approval-20261204.md. Final candidate route decisions: 34 eligible and 6 noindex products; 9 eligible and 3 noindex support pages. Actual US SERP unrun is now advisory; preserve strict importer and reject invalid evidence. Desktop/native hardware tests advisory only. Branch protection advisory for monthly health; optional repair guard unchanged. Account-wide free-plan protection managed centrally, not certified. Domain deferred; preview noindex/ad-free. No new acceptance tasks or recurring service.


## Motion and bound apex — 2026-12-04

See docs/motion-domain-release-approval-20261204.md. Operator approved merge/launch, apex and contact supplied. Candidate UI/brand tests PASS; apex actual HTTPS 200 previous main, www/studio DNS absent, MX present but receipt unverified. Existing Pages ad-free/noindex deployment only until actual two-origin release gates close. New approved snapshot 66d3777b608c27c3f9855d85c73a0c4d6bb05f56dcaf9227d34ca80368d0df47. No further changes to historical algorithm evidence.


## Automatic homepage sphere rotation — 2026-12-04

Operator requested merge/launch. See docs/auto-hero-rotation-approval-20261204.md. Candidate actual browser motion tests passed in run 47298070545 after fixing resume. New presentation snapshot 0f0c2145dcb1a2278d8fd2f8565a81696200e0da1fea7402bed6d4519dcd636d; previous approved acceptance scopes retained. Prior apex/preview main verified, current main deployment still requires actual check. No change to formal publication gate.


## Competitor-informed closeout and ad-free indexing — 2026-12-04

See docs/competitor-polish-release-approval-20261204.md. Candidate browser and static index validation passed. Same-origin fallback expressly allowed by V2.3 §6.1, public indexing authorized while advertising disabled; existing full isolated production gates still required. Source snapshot e1fd2cdfd3196d8eff08044ea819803f564bd91a127b506b6535d9a186a95b6c. Actual www/studio DNS absent and contact receipt unverified. Keep remaining UI/content work distinct; do not claim every recommendation finished.

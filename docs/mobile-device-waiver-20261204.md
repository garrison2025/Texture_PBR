# Operator-approved Android/iOS physical-device acceptance waiver — 2026-12-04

Direct operator instruction: “Android 和 iOS 真机测试算了，这个算通过了，还有其他什么问题吗”. Accept this as permission to remove the Android/iOS physical-device release blocker, not as an observation of a device test. `physicalMobile` remains `NOT_RUN`; effective gate satisfaction is recorded as `WAIVED_BY_OPERATOR` only when the exact source fingerprint and archived hosted evidence match.

Original V2.3 §5.6 and §10 P1 performance/resource goals remain documented. Real desktop hardware browser/GPU tests are not waived; retain P1 unverified observation. Hosted WebKit and Firefox full 4K tests (12 ZIPs / 84 PNGs), prior Chromium functional/mobile viewport and context recovery, resource checks and 8K disable policy remain. Never claim physical iOS/Android/Safari or real desktop hardware validation on the basis of these runs. No engine import, rights, domain, SEO, production isolation or rollback gate changed. No paid dependencies or extra schedule. Scope bound to b34ba8b68755db496524f079273934196506346ef3f45eefc35ed3c9b8f73a03.

Main b5bac159f082b2b2b261427beacd3801220389f6, run 47287239989: 164 unit tests passed, browser/material/online validation all green; previous release checker reported seven P0 groups, including physicalMobile. This waiver removes that group only. Other outstanding groups: US108SERP and underlying 108-row evidence, final per-route index decisions, domain/workspace/contact/approval, production HTTPS isolation and paired rollback. Main protection and account-wide budget remain separate administrative concerns.


## Snapshot renewal — 2026-12-04

Operator explicitly renewed prior scope for 2dc0a12e759c0bd149f136568f1139c89ad3f7ab7eee034b20edd7a2082d66a1 after independent manifest comparison of all 42 unchanged public files. See docs/output-rights-worked-examples-renewal-20261204.md. Prior fingerprint above is historical; no expansion of acceptance or physical evidence.

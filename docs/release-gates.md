# Release gates and evidence

This repository is a preview release, not a claim of commercial certification.

| Gate | Evidence | State before production |
|---|---|---|
| 50 capabilities, 40 routes, 84 recipes, 364 keyword mappings | validate.yml + catalog | Verify current commit |
| 336 numerical material combinations and 12 category 4K packages | material-acceptance.yml | Inspect current run; visual quality remains separate |
| 84 recipe visual reviews (six criteria, score >=10/12 and no zero) | reports/visual-review-e5d69b0.json and latest images | AI-assisted review complete; structural FAIL and incomplete six-axis signoff |
| 36 core recipe / mature competitor same-input benchmarks | owned fixtures, actual competitor outputs, versions, time and quality | NOT_RUN |
| Local origin separation and CSP | isolation-browser.mjs | local HTTP only |
| Actual HTTPS domain / workspace and CMP | production browser / DNS / consent checks | BLOCKED: domains and ad configuration absent |
| 8K | device capability, memory, actual outputs | Disabled |
| Actual external engine import | Blender and glTF: run 46833697628; Godot run 46834362280 | Representative tests passed; Unity and Unreal NOT_RUN |
| US 108 keyword SERP | data/serp-review.json | Historical evidence inventoried; actual US SERP NOT_RUN/HOLD |
| Formal domain, contact, indexing and rollback | Cloudflare deployment history | BLOCKED: domain not provided |

## Deployment and recovery

The existing Pages project builds main using `npm run build` and `dist`. It remains ad-free and noindex. Production workspace and outer builds must be separately deployed at distinct approved HTTPS origins; no ad script before actual privacy and consent tests. Build settings and current commit must match. Keep the previous validated commit SHA and deployment ID. To recover, use Cloudflare's deployment rollback to the last known good version, then reconcile GitHub main using a reviewed revert (never force-push). Verify all 40 routes and asset hashes after rollback. A written recovery procedure is not a performed rollback drill.

The existing GitHub monthly schedule is unchanged. Full category testing is one-time or manually dispatched; do not add paid monitoring or repeated heavy schedules.

Run `node scripts/release-gate.mjs` to validate the evidence inventory; `node scripts/release-gate.mjs --production` fails closed until all required signoffs exist. This is an evidence validator, not a Cloudflare deployment or publication action.

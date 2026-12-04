# Motion polish candidate

CSS motion tokens, bounded hero entrance and hover/press feedback; real procedural brick sample rotation triggered explicitly by a keyboard-accessible button. Maximum 12 draws/1.1 seconds per activation, no autoplay, no ongoing draw outside viewport or hidden tab; stop for a slow draw or reduced-motion preference. Reduced-motion click advances one static orientation. Busy-state indicator tied to existing enabled Cancel control; no fake percent, no animation applied to result pixels. No new route, dependency, third-party assets, cron or algorithm changes. Prior exact owner source approval and scoped evidence must be renewed for updated CSS, shell and build fingerprint before merge. Full browser/regression after approval. 

Initial candidate run 47294975611 failed the changed-pixel assertion: first draw could occur at unchanged angle and trigger slow-frame cutoff. Start the first frame at a nonzero elapsed time, preserving the existing bounded stop policy. Retest required.

Second candidate run 47295178221 again failed the changed-pixel assertion. Explicit activation now draws a nonzero orientation synchronously before scheduling optional frames. Slow devices may complete the first static step only. Follow-up arc is nonperiodic (.17 turns); cancellation test handles a renderer that already stopped. Retest required.

Third candidate run 47295447617 advanced past rotation checks and failed on ambiguous statusbar selector (two elements). Scope processing feedback and browser assertions to the statusbar containing #status. This is a locator/UI scoping correction, not a passed full test.

Operator directly requested merge and launch and supplied purchased domain texturemaptools.com and contact@texturemaptools.com. Add the approved brand and canonical domain/contact to the ad-free existing Pages build. Keep robots/noindex safety until actual paired-origin HTTPS, rollback and publication gates are verified; studio origin is planned, not asserted bound. Contact supplied by operator, not verified for delivery. New source fingerprint must be obtained from candidate inventory. No new schedule or paid service.

Candidate run 47296063947 completed SUCCESS, including branded build and real apex DNS/HTTP observations. See docs/motion-domain-release-approval-20261204.md. Scope is approved existing Pages noindex/ad-free launch; true isolated production remains pending. Motion test integrated in existing browser workflow, candidate workflow manual only.

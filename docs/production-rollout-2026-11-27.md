# Production recovery snapshot — 2026-11-27

Before this rollout:
- Hosting: sites/thaiteacher-app/versions/4a6621119e9cb8ec
- system: thaiteacher-system-00001-2pl
- school: thaiteacher-school-00008-7kb
- ai: thaiteacher-ai-00003-hol

New backend revisions:
- system: thaiteacher-system-00002-qay
- school: thaiteacher-school-00014-mad
- ai: thaiteacher-ai-00005-moh

All three passed candidate health checks before traffic was changed. Restore Cloud Run traffic separately if required; Hosting rollback does not change backend revisions.

Hosting rollout:
- Active version: sites/thaiteacher-app/versions/29f08155784fdadf
- Build ID: local-1795754851052-158e0d57
- Anonymous production observation passed for 45 seconds (6 successful probes).
- First observation exposed an invalid `type: DEPLOY` field in rollback requests. The field was removed according to the Firebase API contract, and mock-server tests passed. No live rollback test was performed.
- Frontend tests: 57 passed. Backend school, AI and system tests passed.
- GitHub workflow changes remain in the working tree; commit/push is needed for future automatic CI deployments to use them.

Final system revision with corrected rollback payload: thaiteacher-system-00004-nat (candidate health passed before traffic).


Backend rollback production enablement:
- System revision: thaiteacher-system-00006-pay
- Retained previous revision: thaiteacher-system-00004-nat
- Guarded backend deploy passed 45 seconds (8 health probes).
- Backend management role bound on the seven named Cloud Run services; operation reader bound at project scope.
- New backend rollback endpoint requires authentication (anonymous request returned 401).

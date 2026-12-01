# Guarded production deployment

Run `npm run deploy:safe` after installing Chromium with `npx playwright install chromium` and authenticating Firebase CLI and gcloud. The production GitHub workflow runs the same guard. Direct `firebase deploy` bypasses automatic recovery.

The guard retains the active Hosting version, publishes the build, and observes anonymous page rendering, build identity, public system settings and protected API responses for 45 seconds. Two consecutive failures, or an unresolved failure at the end, request restoration of the retained version. Recovery targets 60 seconds after publication; network latency and Firebase availability prevent a guaranteed deadline. These checks do not exercise authenticated financial operations or paid AI calls.

SuperAdmin can inspect releases and request rollback from system settings. The backend verifies the Firebase identity and admin profile, checks the expected release, uses a distributed lease and records an audit entry. Refresh status if another release has appeared. Hosting does not provide atomic compare-and-swap: avoid concurrent external Console deployments during the observation window. The guard refuses to replace a release that superseded its own.

Rollback restores frontend files only. It does not reverse database writes or backend deployments. Keep backend changes compatible with the previous frontend. For recovery when the page cannot open, use Firebase Console Hosting release history. Cloud Run revisions require separate traffic restoration.

The system service account uses the explicitly approved `roles/firebasehosting.admin` role. No Hosting credentials are placed in the browser. CI uses the existing Firebase service-account secret. The workflow file must be committed and pushed before future GitHub runs use this guard.

Hosting release API contract: omit `type` when restoring a version; Firebase permits setting it only for SITE_DISABLE. See https://firebase.google.com/docs/reference/hosting/rest/v1beta1/sites.channels.releases . A mock-server regression test checks the outgoing body. Live rollback is not exercised as a production smoke test because it creates a real release.

Backend recovery is covered separately in [backend-recovery.md](backend-recovery.md). It requires separate Cloud Run permission approval.


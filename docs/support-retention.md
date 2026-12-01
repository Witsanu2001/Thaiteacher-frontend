# Contact/support retention

History uses a rolling 72-hour window based on the server UTC clock. Messages at or before the cutoff are excluded from message, conversation and attachment APIs. The client prunes its cached user chat once a minute without extra API calls. The contact page explains the three-day policy.

Production cleanup runs in Cloud Run job `thaiteacher-support-retention`, triggered hourly (`0 * * * *`, Asia/Bangkok) by Scheduler job `thaiteacher-support-retention-hourly`. It also removes old messages below missing conversation parents, stale conversation previews and old `support-*` notification copies. It preserves newer messages and unrelated notifications. Presence metadata currently in use is preserved.

Only objects named `support-attachments/{uid}/{32-character hex id}` are eligible for storage deletion. Recent-message references keep their attachments alive, even if uploaded earlier. A five-minute grace period prevents racing in-flight attachment sends. Physical cleanup happens on the hourly run, so it may lag message expiry by approximately an hour (plus the attachment grace period). No payment slips, finance data or user accounts are deleted by this job.

Deletes use Firestore update-time and Storage generation/metageneration preconditions. A twelve-minute Firestore lease prevents overlapping ten-minute cleanup attempts. Interrupted runs can be retried; already-deleted records are not recreated. Signals are sent only when records changed, and a realtime notification failure does not prevent attachment cleanup.

The runtime identity is `thaiteacher-customer-sa@thaiteacher-app.iam.gserviceaccount.com`. Its existing Firestore role is reused. The explicitly approved custom Storage role grants `storage.objects.list` and `storage.objects.delete` on the existing bucket; this bucket cannot restrict that binding to a folder. Code enforces the support prefix, age and retained-reference checks. Scheduler receives permission to invoke only this cleanup job through this identity.

Read-only verification (does not change the normal scheduled execution's environment):

```powershell
gcloud run jobs execute thaiteacher-support-retention --project=thaiteacher-app --region=asia-southeast1 --update-env-vars=SUPPORT_RETENTION_DRY_RUN=true --wait
```

The deployed job uses `SUPPORT_RETENTION_JOB=true` and `SUPPORT_RETENTION_DRY_RUN=false`. Update its image as well as customer-service when changing the retention implementation. Pause the Scheduler job to stop future cleanup. Rolling code back does not restore deleted history.

Initial authorized cleanup on 2026-12-01 deleted 14 expired messages and one expired conversation. No notifications or eligible attachments remained to delete. A subsequent Cloud Run dry-run reported zero expired records and objects.

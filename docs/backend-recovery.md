# Backend recovery

SuperAdmin uses **System settings → Deploy และการกู้คืนหลังบ้าน**. Select one of the seven ThaiTeacher services and a retained Ready revision older than the active revision. The API rejects other projects/services, deleted/unready revisions, split traffic and stale service ETags.

The system service records an audit request, leases the service for up to two minutes, attaches a temporary tag at 0%, calls its `/health` with a Google identity token, then updates only the service's `traffic` field using its ETag. Existing tagged URLs are retained. It waits for Cloud Run and verifies the selected revision receives 100%. Health failures retain existing production traffic and attempt to remove the temporary tag. Uncertain Google operations return HTTP 202 and keep the lease; reload state or check Cloud Run before retrying. Concurrent deployments are never forcibly overwritten.

Rolling system-service or gateway back to a version without this API may remove in-app recovery. The UI includes an independent Cloud Run Console link. Rollback restores the selected revision's runtime (including its old configuration); it does not undo database writes, schema changes, external actions or changes to other services. A Ready revision and successful health endpoint do not prove compatibility with the current schema.

## Automatic deployment

Backend `deploy/gcp/deploy.sh` now uses `backend-deployment-guard.mjs`. It retains actual traffic, deploys the candidate at 0%, probes its tagged URL, promotes it, then observes health for 45 seconds. Two consecutive failures, or an unresolved failure at the end, restore the exact traffic snapshot. It confirms restoration before reporting success, stops if an external rollout supersedes its own, and exits with failure after recovery so the workflow does not continue deploying dependent services.

The recovery target is one minute after promotion; Cloud Run and network latency prevent a guaranteed deadline. Candidate build/startup time is outside that window. First-time service creation needs separate bootstrapping because no retained revision exists. Local recovery metadata is ignored by Git. The GitHub workflow serializes backend deployments and tests the guard without production mutations. Changes must be committed/pushed in the backend repository before GitHub uses them. Direct `gcloud run deploy` bypasses the guard.

The guarded script preserves existing service IAM; it no longer passes the old `--allow-unauthenticated` flag. Its CI deploy identity needs permission to invoke the private services for health checks, in addition to its existing deployment permissions. Credentials are captured in memory and are not written to recovery snapshots or the browser.

## Production permissions

The Hosting role does not grant Cloud Run management. These separate grants were applied for the production rollout on 2026-11-27 to `thaiteacher-system-sa@thaiteacher-app.iam.gserviceaccount.com`:

- A custom role containing `run.services.get`, `run.services.update`, `run.revisions.get`, `run.revisions.list`, `run.routes.invoke`, bound individually to `thaiteacher-school`, `thaiteacher-users`, `thaiteacher-payment`, `thaiteacher-system`, `thaiteacher-ai`, `thaiteacher-customer`, and `thaiteacher-gateway` in `thaiteacher-app`, `asia-southeast1`.
- A separate project role containing only `run.operations.get`, to wait for Google's asynchronous traffic operations.

`run.services.update` can update service configuration as well as traffic; IAM does not restrict it to the traffic field. The application therefore enforces a traffic-only PATCH and a fixed service allowlist. These grants do not include service creation/deletion, IAM policy changes or service-account impersonation.

API contracts: [Cloud Run service PATCH](https://cloud.google.com/run/docs/reference/rest/v2/projects.locations.services/patch), [service ETag and traffic fields](https://cloud.google.com/run/docs/reference/rest/v2/projects.locations.services), [IAM permissions](https://cloud.google.com/run/docs/reference/iam/permissions).

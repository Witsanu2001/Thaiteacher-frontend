# Default: display the proposed change only. No deploy and no data deletion.
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$project = 'thaiteacher-app'
$bucket = 'thaiteacher-app.firebasestorage.app'
$member = 'serviceAccount:thaiteacher-school-sa@thaiteacher-app.iam.gserviceaccount.com'
$role = 'projects/thaiteacher-app/roles/thaiteacherSupportAttachmentCleanup'
$resource = "projects/_/buckets/$bucket"
# Listing is a bucket permission. Deletion is restricted to these two prefixes.
$expression = "resource.name == '$resource' || resource.name.startsWith('$resource/objects/loan-attachments/') || resource.name.startsWith('$resource/objects/project-attachments/')"
$condition = @{title='school-attachment-cleanup'; description='List bucket; delete school loan/project attachments only'; expression=$expression}
if (-not $Apply) {
 @{bucket=$bucket; member=$member; role=$role; condition=$condition} | ConvertTo-Json -Depth 4
 Write-Host 'Preview only. Nothing changed. Apply only after IAM approval.'
 return
}
# Do not silently use a role whose permissions have expanded.
$details = gcloud iam roles describe thaiteacherSupportAttachmentCleanup --project $project --format=json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) {throw 'Cannot verify cleanup role'}
if ((@($details.includedPermissions | Sort-Object) -join ',') -ne 'storage.objects.delete,storage.objects.list') {throw 'Unexpected cleanup permissions'}
$conditionFile = Join-Path ([IO.Path]::GetTempPath()) ('thaiteacher-school-cleanup-' + [guid]::NewGuid().ToString('N') + '.json')
try {
 $condition | ConvertTo-Json | Set-Content -LiteralPath $conditionFile -Encoding UTF8
 gcloud storage buckets add-iam-policy-binding "gs://$bucket" --project $project --member $member --role $role --condition-from-file=$conditionFile --quiet
 if ($LASTEXITCODE -ne 0) {throw 'IAM update failed; inspect bucket policy before retrying'}
} finally { if (Test-Path -LiteralPath $conditionFile) {Remove-Item -LiteralPath $conditionFile} }

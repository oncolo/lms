param(
  [string]$BackupDir = ".\backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
if (-not $env:DATABASE_URL) {
  throw "DATABASE_URL environment variable is required."
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$outFile = Join-Path $BackupDir "universal-lms-$stamp.sql"

Write-Host "[backup] Dumping PostgreSQL database to $outFile"
pg_dump $env:DATABASE_URL --no-owner --no-privileges -f $outFile

Write-Host "[backup] Removing backups older than $RetentionDays days"
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "universal-lms-*.sql" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force

Write-Host "[backup] Complete: $outFile"

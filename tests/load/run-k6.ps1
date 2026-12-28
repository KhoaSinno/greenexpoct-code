param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("smoke", "load", "spike", "stress")]
  [string]$Stage,

  [string]$BaseUrl = "https://canthogreenexpo.com",
  [string]$K6Bin = ""
)

$ErrorActionPreference = "Stop"

$stageMap = @{
  smoke  = "01-smoke.js"
  load   = "02-load.js"
  spike  = "03-spike.js"
  stress = "04-stress.js"
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$resultsDir = Join-Path $scriptDir "results"
New-Item -ItemType Directory -Force -Path $resultsDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$scriptFile = Join-Path $scriptDir $stageMap[$Stage]
$summaryJson = Join-Path $resultsDir "${timestamp}_${Stage}_summary.json"

# Prefer native k6 binary if provided or on PATH; otherwise fallback to Docker grafana/k6
if (-not $K6Bin) {
  $cmd = Get-Command k6 -ErrorAction SilentlyContinue
  if ($cmd) { $K6Bin = $cmd.Source }
}

Write-Host "=== Running k6 [$Stage] against $BaseUrl ===" -ForegroundColor Cyan
Write-Host "Summary JSON: $summaryJson" -ForegroundColor DarkGray

if ($K6Bin -and (Test-Path $K6Bin)) {
  & $K6Bin run --env "BASE_URL=$BaseUrl" --summary-export $summaryJson $scriptFile
  exit $LASTEXITCODE
} else {
  $mountPath = (Resolve-Path $scriptDir).Path
  $containerScript = "/scripts/$($stageMap[$Stage])"
  $containerSummary = "/scripts/results/${timestamp}_${Stage}_summary.json"
  docker run --rm -i -v "${mountPath}:/scripts" -e "BASE_URL=$BaseUrl" grafana/k6:latest run --summary-export $containerSummary $containerScript
  exit $LASTEXITCODE
}

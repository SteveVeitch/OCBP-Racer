param(
  [string]$ReviewDir = "_bmad-output\reviews\12-12-physics-scenario-harness"
)

# Check-and-restart gate for review layers.
# Reports each layer's status (done = findings file exists), and prints the
# re-run command for any layer that did NOT complete. Safe to run repeatedly.
# Exit code 0 = all layers complete; 1 = at least one layer incomplete.

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $ReviewDir)) {
  Write-Host "No review directory at $ReviewDir - nothing to check." -ForegroundColor Yellow
  exit 1
}

$status = Get-Content "$ReviewDir\status.json" -Raw | ConvertFrom-Json
Write-Host "Review: $($status.story)  (mode: $($status.reviewMode))" -ForegroundColor Cyan
Write-Host "Target: $($status.target)" -ForegroundColor DarkCyan
Write-Host ""

$allDone = $true
foreach ($name in @('blind','edge','acceptance')) {
  $layer = $status.layers.$name
  $findings = Join-Path $ReviewDir $layer.findingsFile
  $hasFindings = Test-Path $findings
  if (-not $hasFindings) { $allDone = $false }

  $color = if ($hasFindings) { 'Green' } else { 'Yellow' }
  $mark = if ($hasFindings) { 'OK  ' } else { 'MISS' }
  $line1 = "[{0}] {1,-11} status.json={2}" -f $mark, $name, $layer.status
  Write-Host $line1 -ForegroundColor $color
  if (-not $hasFindings) {
    $line2 = "      findings missing: " + $findings
    $line3 = "      re-run via opencode task, request: " + $layer.requestFile
    Write-Host $line2 -ForegroundColor Yellow
    Write-Host $line3 -ForegroundColor DarkYellow
  } else {
    $size = (Get-Item $findings).Length
    $line4 = "      " + $findings + " (" + $size + " bytes)"
    Write-Host $line4 -ForegroundColor DarkGreen
  }
  Write-Host ""
}

if ($allDone) {
  Write-Host "ALL REVIEW LAYERS COMPLETE" -ForegroundColor Green
  exit 0
} else {
  Write-Host "REVIEW INCOMPLETE - re-run the layers listed above, then re-run this script." -ForegroundColor Yellow
  exit 1
}

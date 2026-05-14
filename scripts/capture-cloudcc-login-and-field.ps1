param(
  [string]$SetupBase = "https://global-gw.cloudcc.com",
  [string]$TargetUrl = "https://ap0.cloudcc.com/setup/#/settings/customobject",
  [string]$OutDir = ".\\temp-check",
  [string]$ScreenshotName = ""
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if ([string]::IsNullOrWhiteSpace($ScreenshotName)) {
  $ScreenshotName = "cloudcc-field-after-login-$([DateTimeOffset]::Now.ToUnixTimeMilliseconds()).png"
}

Write-Host "[capture-cloudcc-login-and-field] repoRoot = $repoRoot"
Write-Host "[capture-cloudcc-login-and-field] setupBase = $SetupBase"
Write-Host "[capture-cloudcc-login-and-field] targetUrl = $TargetUrl"
Write-Host "[capture-cloudcc-login-and-field] outDir = $OutDir"
Write-Host "[capture-cloudcc-login-and-field] screenshot = $ScreenshotName"

node ".\scripts\capture-cloudcc-login-and-field.mjs" `
  --setupBase $SetupBase `
  --targetUrl $TargetUrl `
  --outDir $OutDir `
  --screenshot $ScreenshotName


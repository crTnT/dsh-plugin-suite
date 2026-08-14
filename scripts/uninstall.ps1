$ErrorActionPreference = "Stop"
$userProfile = [Environment]::GetFolderPath("UserProfile")
$sourceRoot = Join-Path $userProfile ".dsh\plugin-sources\dsh-plugin-suite"
$programRoot = [Environment]::GetFolderPath("LocalApplicationData")
$nodePath = Join-Path $programRoot "Programs\DeepSeek Harness\resources\runtime\win32-x64\node.exe"
$cliPath = Join-Path $programRoot "Programs\DeepSeek Harness\resources\harness\lib\bin.js"
$profilePath = Join-Path $userProfile ".dsh\profiles\web"

if (-not (Test-Path -LiteralPath $nodePath) -or -not (Test-Path -LiteralPath $cliPath)) {
  throw "DeepSeek Harness runtime was not found."
}
if (Test-Path -LiteralPath $profilePath) {
  & $nodePath $cliPath plugin --profile web remove dsh-plugin-center
  & $nodePath $cliPath plugin --profile web remove dsh-plugin-updater
}
Write-Host "Plugins removed from the web profile. Source remains at $sourceRoot." -ForegroundColor Green

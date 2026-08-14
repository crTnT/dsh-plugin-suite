param(
  [string]$Version = "main",
  [switch]$Restart
)

$ErrorActionPreference = "Stop"

function Find-DshNode {
  $programRoot = [Environment]::GetFolderPath("LocalApplicationData")
  $candidates = @(
    (Join-Path $programRoot "Programs\DeepSeek Harness\resources\runtime\win32-x64\node.exe"),
    (Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1)
  )
  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path -LiteralPath $candidate)) { return $candidate }
  }
  throw "DeepSeek Harness Node runtime was not found. Install DeepSeek Harness or Node.js 20+."
}

function Find-DshCli {
  $programRoot = [Environment]::GetFolderPath("LocalApplicationData")
  $candidate = Join-Path $programRoot "Programs\DeepSeek Harness\resources\harness\lib\bin.js"
  if (Test-Path -LiteralPath $candidate) { return $candidate }
  throw "DeepSeek Harness CLI was not found."
}

if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
  throw "Git for Windows was not found. Install Git first."
}

$userProfile = [Environment]::GetFolderPath("UserProfile")
$sourceRoot = Join-Path $userProfile ".dsh\plugin-sources\dsh-plugin-suite"
$centerPath = Join-Path $sourceRoot "dsh-plugin-center"
$updaterPath = Join-Path $sourceRoot "dsh-plugin-updater"
$repoUrl = "https://github.com/crTnT/dsh-plugin-suite.git"

if (Test-Path -LiteralPath (Join-Path $sourceRoot ".git")) {
  git -C $sourceRoot fetch --tags origin
  git -C $sourceRoot checkout --quiet $Version
  git -C $sourceRoot pull --ff-only origin $Version
} else {
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $sourceRoot) | Out-Null
  git clone --branch $Version --depth 1 $repoUrl $sourceRoot
}

if (-not (Test-Path -LiteralPath $centerPath) -or -not (Test-Path -LiteralPath $updaterPath)) {
  throw "The repository does not contain both plugin directories."
}

$nodePath = Find-DshNode
$cliPath = Find-DshCli
$profilePath = Join-Path $userProfile ".dsh\profiles\web"
if (-not (Test-Path -LiteralPath $profilePath)) {
  throw "The web profile was not found. Run dsh web once, then retry."
}

& $nodePath $cliPath plugin --profile web add ("link:" + $centerPath)
if ($LASTEXITCODE -ne 0) { throw "Installing dsh-plugin-center failed." }
& $nodePath $cliPath plugin --profile web add ("link:" + $updaterPath)
if ($LASTEXITCODE -ne 0) { throw "Installing dsh-plugin-updater failed." }

Write-Host "Installation complete. Restart DeepSeek Harness." -ForegroundColor Green
if ($Restart) {
  $appPath = Join-Path ([Environment]::GetFolderPath("LocalApplicationData")) "Programs\DeepSeek Harness\DeepSeek Harness.exe"
  if (Test-Path -LiteralPath $appPath) { Start-Process -FilePath $appPath }
}

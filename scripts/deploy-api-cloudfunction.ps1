param(
  [string]$CliPath = '',
  [string]$EnvId = 'cloud1-d7g5ci6sybc6a9fbf',
  [string]$FunctionName = 'api',
  [string]$ProjectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path,
  [int]$Port = 0
)

$ErrorActionPreference = 'Stop'

if ($FunctionName -match '[\\/:]') {
  throw "FunctionName must be a simple directory name: $FunctionName"
}

if (-not $CliPath) {
  $devToolsProcess = Get-Process -Name 'wechatdevtools' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($devToolsProcess -and $devToolsProcess.Path) {
    $CliPath = Join-Path (Split-Path -Parent $devToolsProcess.Path) 'cli.bat'
  }
}

if (-not (Test-Path -LiteralPath $CliPath)) {
  throw "WeChat DevTools CLI not found: $CliPath"
}

$projectConfigPath = Join-Path $ProjectRoot 'project.config.json'
if (-not (Test-Path -LiteralPath $projectConfigPath)) {
  throw "project.config.json not found: $projectConfigPath"
}

$sourceFunctionPath = Join-Path $ProjectRoot (Join-Path 'cloudfunctions' $FunctionName)
$sourceIndexPath = Join-Path $sourceFunctionPath 'index.js'
$sourcePackagePath = Join-Path $sourceFunctionPath 'package.json'
$sourceModulesPath = Join-Path $sourceFunctionPath 'modules'

if (-not (Test-Path -LiteralPath $sourceIndexPath)) {
  throw "cloud function index.js not found: $sourceIndexPath"
}
if (-not (Test-Path -LiteralPath $sourcePackagePath)) {
  throw "cloud function package.json not found: $sourcePackagePath"
}
if (-not (Test-Path -LiteralPath $sourceModulesPath)) {
  throw "cloud function modules directory not found: $sourceModulesPath"
}

$tempRoot = [System.IO.Path]::GetTempPath()
$stagingRoot = Join-Path $tempRoot 'couple-space-cloudfunctions'
$stagingFunctionPath = Join-Path $stagingRoot $FunctionName
$fullTempRoot = [System.IO.Path]::GetFullPath($tempRoot)
$fullStagingRoot = [System.IO.Path]::GetFullPath($stagingRoot)

if (-not $fullStagingRoot.StartsWith($fullTempRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Refusing to clean staging path outside temp: $fullStagingRoot"
}

if (Test-Path -LiteralPath $stagingRoot) {
  Remove-Item -LiteralPath $stagingRoot -Recurse -Force
}
New-Item -ItemType Directory -Path $stagingFunctionPath -Force | Out-Null

$indexContent = Get-Content -LiteralPath $sourceIndexPath -Raw
$indexContent = $indexContent.Replace("./modules/", "./")
Set-Content -LiteralPath (Join-Path $stagingFunctionPath 'index.js') -Value $indexContent -Encoding UTF8
Copy-Item -LiteralPath $sourcePackagePath -Destination (Join-Path $stagingFunctionPath 'package.json') -Force
Get-ChildItem -LiteralPath $sourceModulesPath -File -Filter '*.js' | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $stagingFunctionPath $_.Name) -Force
}

$deployArgs = @(
  'cloud', 'functions', 'deploy',
  '--env', $EnvId,
  '--paths', $stagingFunctionPath,
  '--project', $ProjectRoot,
  '--remote-npm-install'
)

if ($Port -gt 0) {
  $deployArgs += @('--port', [string]$Port)
}

$previousErrorActionPreference = $ErrorActionPreference
try {
  $ErrorActionPreference = 'Continue'
  $deployOutput = & $CliPath @deployArgs 2>&1
  $deployExitCode = $LASTEXITCODE
}
finally {
  $ErrorActionPreference = $previousErrorActionPreference
}
$deployText = $deployOutput | Out-String
Write-Output $deployText

$containsCliFailureMark = $deployText.Contains([string][char]0x00D7)
if ($deployExitCode -ne 0 -or $deployText -match '\[error\]' -or $deployText -match '\bfalse\b' -or $containsCliFailureMark) {
  throw "WeChat DevTools cloud function deploy failed."
}

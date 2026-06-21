const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const repoRoot = path.join(__dirname, '..');

test('deploy script pins the confirmed env id and deploys the api cloud function', () => {
  const scriptPath = path.join(repoRoot, 'scripts', 'deploy-api-cloudfunction.ps1');
  assert.equal(fs.existsSync(scriptPath), true, 'deploy-api-cloudfunction.ps1 should exist');

  const script = fs.readFileSync(scriptPath, 'utf8');
  assert.equal(/[^\x00-\x7F]/.test(script), false, 'deploy script should stay ASCII for Windows PowerShell compatibility');
  assert.equal(script.includes("cloud1-d7g5ci6sybc6a9fbf"), true);
  assert.equal(script.includes("'cloud', 'functions', 'deploy'"), true);
  assert.equal(script.includes("[System.IO.Path]::GetTempPath()"), true);
  assert.equal(script.includes("'modules'"), true);
  assert.equal(script.includes(".Replace(\"./modules/\", \"./\")"), true);
  assert.equal(script.includes("--paths"), true);
  assert.equal(script.includes("api"), true);
  assert.equal(script.includes("--remote-npm-install"), true);
  assert.equal(script.includes("--port"), true);
  assert.equal(script.includes("$ErrorActionPreference = 'Continue'"), true);
  assert.equal(script.includes("$deployExitCode = $LASTEXITCODE"), true);
});

run();

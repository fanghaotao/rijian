const fs = require('fs');
const path = require('path');

const workspaceRoot = path.resolve(__dirname, '..');
const sourceRoot = path.join(workspaceRoot, 'cloudfunctions', 'api');
const outputRoot = path.join(workspaceRoot, '_tmp-cloud-deploy', 'api');

function assertInsideWorkspace(targetPath) {
  const relative = path.relative(workspaceRoot, targetPath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`部署目录不在工作区内: ${targetPath}`);
  }
}

function prepareOutput() {
  assertInsideWorkspace(outputRoot);
  if (fs.existsSync(outputRoot)) {
    fs.rmSync(outputRoot, { force: true, recursive: true });
  }
  fs.mkdirSync(outputRoot, { recursive: true });
}

function copyFile(sourcePath, outputName) {
  fs.copyFileSync(sourcePath, path.join(outputRoot, outputName));
}

function buildIndex() {
  const source = fs.readFileSync(path.join(sourceRoot, 'index.js'), 'utf8');
  fs.writeFileSync(
    path.join(outputRoot, 'index.js'),
    source.replace(/\.\/modules\//g, './'),
    'utf8',
  );
}

function buildModules() {
  const modulesRoot = path.join(sourceRoot, 'modules');
  for (const entry of fs.readdirSync(modulesRoot, { withFileTypes: true })) {
    if (!entry.isFile() || path.extname(entry.name) !== '.js') {
      continue;
    }
    copyFile(path.join(modulesRoot, entry.name), entry.name);
  }
}

prepareOutput();
buildIndex();
buildModules();
copyFile(path.join(sourceRoot, 'package.json'), 'package.json');
copyFile(path.join(sourceRoot, 'config.json'), 'config.json');

console.log(outputRoot);

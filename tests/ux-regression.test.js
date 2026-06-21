const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const repoRoot = path.join(__dirname, '..');
const miniRoot = path.join(repoRoot, 'miniprogram');

function read(relativePath) {
  return fs.readFileSync(path.join(miniRoot, relativePath), 'utf8');
}

function expectContains(relativePath, expected) {
  assert.equal(read(relativePath).includes(expected), true, `${relativePath} should include ${expected}`);
}

function expectNotContains(relativePath, unexpected) {
  assert.equal(read(relativePath).includes(unexpected), false, `${relativePath} should not include ${unexpected}`);
}

function pageUnitExists(relativeBase) {
  for (const ext of ['js', 'json', 'wxml', 'wxss']) {
    assert.equal(fs.existsSync(path.join(miniRoot, `${relativeBase}.${ext}`)), true, `${relativeBase}.${ext} should exist`);
  }
}

test('secondary pages use the shared page navigation back control', () => {
  pageUnitExists('components/page-nav/index');

  const secondaryPages = [
    'pages/action-detail/index',
    'pages/action-complete/index',
    'pages/action-saved/index',
    'pages/respond/index',
    'pages/add-wish/index',
    'pages/wish-detail/index',
    'pages/pick-wish/index',
    'pages/timeline-detail/index',
    'pages/reminder-settings/index',
    'pages/privacy-data/index',
    'pages/close-space/index',
  ];

  for (const page of secondaryPages) {
    expectContains(`${page}.json`, '"page-nav"');
    expectContains(`${page}.wxml`, '<page-nav');
  }
});

test('respond and complete flows support image upload', () => {
  expectContains('pages/respond/index.js', 'chooseMedia');
  expectContains('pages/respond/index.wxml', '上传图片');
  expectContains('pages/action-complete/index.js', 'chooseMedia');
  expectContains('pages/action-complete/index.wxml', '上传图片');
});

test('wish detail keeps a later option and today-do delegates state checks to cloud', () => {
  expectContains('pages/wish-detail/index.wxml', '合适的时候再做');
  expectContains('pages/wish-detail/index.js', 'wishService.startToday');
  expectContains('pages/wishes/index.js', 'wishService.startToday');
  expectContains('pages/pick-wish/index.js', 'wishService.startToday');
});

test('timeline detail shows mood and images without wish-pool action', () => {
  expectContains('pages/timeline-detail/index.wxml', '这一天的心情');
  expectContains('pages/timeline-detail/index.wxml', 'image');
  expectNotContains('pages/timeline-detail/index.wxml', '把相似的事放进愿望池');
  expectNotContains('pages/timeline-detail/index.js', 'handleAddWish');
});

run();

const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const repoRoot = path.join(__dirname, '..');
const miniRoot = path.join(repoRoot, 'miniprogram');

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(miniRoot, relativePath), 'utf8'));
}

function expectMiniProgramUnit(relativeBase) {
  for (const ext of ['js', 'json', 'wxml', 'wxss']) {
    const filePath = path.join(miniRoot, `${relativeBase}.${ext}`);
    assert.equal(fs.existsSync(filePath), true, `${relativeBase}.${ext} should exist`);
  }
}

test('app.json declares the P0 core pages and four product tabs', () => {
  const app = readJson('app.json');

  assert.deepEqual(app.pages, [
    'pages/welcome/index',
    'pages/create-space/index',
    'pages/invite/index',
    'pages/waiting/index',
    'pages/accept-invite/index',
    'pages/bind-success/index',
    'pages/today/index',
    'pages/action-detail/index',
    'pages/action-complete/index',
    'pages/action-saved/index',
    'pages/respond/index',
    'pages/custom-action/index',
    'pages/wishes/index',
    'pages/add-wish/index',
    'pages/wish-detail/index',
    'pages/pick-wish/index',
    'pages/timeline/index',
    'pages/timeline-detail/index',
    'pages/us/index',
    'pages/anniversaries/index',
    'pages/anniversary-detail/index',
    'pages/anniversary-memories/index',
    'pages/important-day-edit/index',
    'pages/reminder-settings/index',
    'pages/privacy-data/index',
    'pages/close-space/index',
    'pages/removed-space/index',
  ]);

  assert.deepEqual(
    app.tabBar.list.map((item) => item.pagePath),
    [
      'pages/today/index',
      'pages/wishes/index',
      'pages/timeline/index',
      'pages/us/index',
    ],
  );

  assert.deepEqual(
    app.tabBar.list.map((item) => item.text),
    ['今天', '愿望池', '时间线', '我们'],
  );

  for (const page of app.pages) {
    expectMiniProgramUnit(page);
  }
});

test('binding prerequisite pages appear before the private-space tabs', () => {
  const app = readJson('app.json');
  const firstTabIndex = app.pages.indexOf('pages/today/index');

  assert.equal(app.pages[0], 'pages/welcome/index');
  assert.ok(firstTabIndex > 0, 'today tab should not be the first entry page');
  assert.deepEqual(app.pages.slice(0, firstTabIndex), [
    'pages/welcome/index',
    'pages/create-space/index',
    'pages/invite/index',
    'pages/waiting/index',
    'pages/accept-invite/index',
    'pages/bind-success/index',
  ]);
});

test('core reusable components exist as WeChat component units', () => {
  const components = [
    'components/action-button/index',
    'components/status-chip/index',
    'components/today-action-card/index',
    'components/pending-response-card/index',
    'components/wish-candidate-card/index',
    'components/wish-row/index',
    'components/timeline-record-card/index',
    'components/space-identity-card/index',
    'components/anniversary-card/index',
    'components/important-day-card/index',
    'components/setting-row/index',
  ];

  for (const component of components) {
    expectMiniProgramUnit(component);
    const config = readJson(`${component}.json`);
    assert.equal(config.component, true, `${component}.json should mark component=true`);
  }
});

test('custom action page is a complete mini program page', () => {
  expectMiniProgramUnit('pages/custom-action/index');
});

test('anniversary memories page is a complete mini program page', () => {
  expectMiniProgramUnit('pages/anniversary-memories/index');
});

run();

const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const {
  createDailyActionFromWish,
  getPrivateSpaceRedirect,
  isWishActionable,
  pickWishCandidate,
} = require('../miniprogram/utils/state');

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

function expectBefore(relativePath, earlier, later) {
  const content = read(relativePath);
  assert.ok(content.indexOf(earlier) >= 0, `${relativePath} should include ${earlier}`);
  assert.ok(content.indexOf(later) >= 0, `${relativePath} should include ${later}`);
  assert.ok(content.indexOf(earlier) < content.indexOf(later), `${earlier} should appear before ${later} in ${relativePath}`);
}

test('private-space guard redirects unbound and closed spaces before tab use', () => {
  assert.equal(
    getPrivateSpaceRedirect({ space: { isBound: false, isClosed: false } }),
    '/pages/welcome/index',
  );
  assert.equal(
    getPrivateSpaceRedirect({ space: { isBound: true, isClosed: true } }),
    '/pages/removed-space/index',
  );
  assert.equal(
    getPrivateSpaceRedirect({ space: { isBound: true, isClosed: false } }),
    '',
  );
});

test('wish candidate only uses actionable wishes', () => {
  assert.equal(isWishActionable({ status: 'active' }), true);
  assert.equal(isWishActionable({ status: 'continued' }), true);
  assert.equal(isWishActionable({ status: 'done' }), false);
  assert.equal(isWishActionable({ status: 'paused' }), false);
  assert.equal(isWishActionable({ status: 'picked_today' }), false);

  const picked = pickWishCandidate([
    { id: 'picked', title: '今天已经拿出来了', status: 'picked_today', isWeeklyCandidate: true },
    { id: 'paused', title: '暂时不做', status: 'paused', isWeeklyCandidate: true },
    { id: 'active', title: '周末散步', status: 'active', isWeeklyCandidate: false },
  ]);

  assert.equal(picked.id, 'active');
});

test('wish-to-today action keeps wish identity for later completion', () => {
  const action = createDailyActionFromWish({
    id: 'wish-1',
    category: '想吃',
    description: '下班后找一家小店。',
    title: '找一家没去过的小店吃晚饭',
  });

  assert.deepEqual(action, {
    id: 'wish-action-wish-1',
    hint: '下班后找一家小店。',
    source: 'wish_pool',
    tags: ['来自愿望池', '想吃'],
    title: '找一家没去过的小店吃晚饭',
    wishId: 'wish-1',
  });
});

test('private tab pages use the shared guard and no settings entry is left as a placeholder', () => {
  for (const page of ['pages/today/index.js', 'pages/wishes/index.js', 'pages/timeline/index.js', 'pages/us/index.js']) {
    expectContains(page, 'guardPrivateSpace');
  }

  expectNotContains('pages/us/index.js', '这个入口稍后开放');
});

test('timeline pending response opens the exact record and wish detail has lifecycle actions', () => {
  expectContains('pages/timeline/index.js', 'id=${this.data.pendingRecord.id}');
  expectContains('pages/timeline-detail/index.js', 'id=${this.data.record.id}');
  expectContains('pages/respond/index.js', 'recordId');

  expectContains('pages/wish-detail/index.wxml', '暂时搁置');
  expectContains('pages/wish-detail/index.wxml', '已经完成');
  expectContains('pages/wish-detail/index.wxml', '重新放回愿望池');
});

test('media upload appends, shows remaining count, and supports preview', () => {
  for (const page of ['pages/action-complete/index', 'pages/respond/index']) {
    expectContains(`${page}.js`, 'appendSelectedMedia');
    expectContains(`${page}.js`, 'mediaLimitRemaining');
    expectContains(`${page}.js`, 'wx.previewImage');
    expectContains(`${page}.wxml`, '还可以上传');
    expectContains(`${page}.wxml`, 'bindtap="handlePreviewMedia"');
  }
});

test('important day has a record entry before recent records on us page', () => {
  const app = JSON.parse(read('app.json'));
  assert.ok(app.pages.includes('pages/important-day-edit/index'), 'important-day-edit page should be declared');

  for (const ext of ['js', 'json', 'wxml', 'wxss']) {
    assert.ok(fs.existsSync(path.join(miniRoot, `pages/important-day-edit/index.${ext}`)), `important-day-edit index.${ext} should exist`);
  }

  expectBefore('pages/us/index.wxml', '重要日子', '最近留下');
  expectContains('pages/us/index.js', 'handleOpenImportantDay');
  expectContains('components/important-day-card/index.js', "this.triggerEvent('open'");
});

test('core empty states use lightweight journal illustrations', () => {
  const assets = [
    'assets/empty-wishes.png',
    'assets/empty-timeline.png',
    'assets/empty-recent.png',
    'assets/empty-important-day.png',
  ];

  for (const asset of assets) {
    assert.equal(fs.existsSync(path.join(miniRoot, asset)), true, `${asset} should exist`);
  }

  expectContains('pages/wishes/index.wxml', '/assets/empty-wishes.png');
  expectContains('pages/timeline/index.js', 'empty:');
  expectContains('pages/timeline/index.wxml', '/assets/empty-timeline.png');
  expectContains('pages/us/index.wxml', '/assets/empty-recent.png');
  expectContains('pages/us/index.wxml', '/assets/empty-important-day.png');
  expectContains('pages/us/index.wxml', 'wx:if="{{importantDay}}"');
  expectContains('pages/us/index.wxml', 'wx:if="{{recentRecord}}"');
});

run();

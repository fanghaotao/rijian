const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const repoRoot = path.join(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function expectContains(relativePath, expected) {
  const content = read(relativePath);
  assert.equal(
    content.includes(expected),
    true,
    `${relativePath} should include: ${expected}`,
  );
}

test('global page rhythm stays compact enough for first-screen content', () => {
  expectContains('miniprogram/app.wxss', 'padding: 32rpx 32rpx 120rpx;');
  expectContains('miniprogram/app.wxss', 'margin-bottom: 28rpx;');
  expectContains('miniprogram/app.wxss', 'font-size: 40rpx;');
  expectContains('miniprogram/app.wxss', 'line-height: 54rpx;');
  expectContains('miniprogram/app.wxss', 'margin-top: 36rpx;');
});

test('custom navigation pages reserve status bar and capsule safe space', () => {
  expectContains(
    'miniprogram/app.wxss',
    'padding-top: calc(env(safe-area-inset-top) + 16rpx);',
  );
  expectContains(
    'miniprogram/app.wxss',
    '.page-shell > .page-header:first-child',
  );
  expectContains('miniprogram/app.wxss', 'padding-top: 72rpx;');
});

test('primary action and today card use compact vertical spacing', () => {
  expectContains('miniprogram/components/action-button/index.wxss', 'height: 84rpx;');
  expectContains('miniprogram/components/action-button/index.wxss', 'line-height: 84rpx;');
  expectContains('miniprogram/components/today-action-card/index.wxss', 'padding: 32rpx;');
  expectContains('miniprogram/components/today-action-card/index.wxss', 'font-size: 34rpx;');
  expectContains('miniprogram/components/today-action-card/index.wxss', 'margin: 24rpx 0;');
});

test('pending and timeline cards avoid oversized card interiors', () => {
  expectContains('miniprogram/components/pending-response-card/index.wxss', 'padding: 32rpx;');
  expectContains('miniprogram/components/pending-response-card/index.wxss', 'margin: 22rpx 0;');
  expectContains('miniprogram/components/timeline-record-card/index.wxss', 'padding: 28rpx;');
  expectContains('miniprogram/pages/today/index.wxss', 'margin-top: 36rpx;');
});

run();

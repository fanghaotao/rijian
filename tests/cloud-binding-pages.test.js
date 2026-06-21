const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const miniRoot = path.join(__dirname, '..', 'miniprogram');

function read(relativePath) {
  return fs.readFileSync(path.join(miniRoot, relativePath), 'utf8');
}

function expectContains(relativePath, expected) {
  assert.equal(read(relativePath).includes(expected), true, `${relativePath} should include ${expected}`);
}

function expectNotContains(relativePath, unexpected) {
  assert.equal(read(relativePath).includes(unexpected), false, `${relativePath} should not include ${unexpected}`);
}

test('action button supports loading and prevents duplicate taps', () => {
  expectContains('components/action-button/index.js', 'loading');
  expectContains('components/action-button/index.js', 'this.properties.loading');
  expectContains('components/action-button/index.wxml', 'loading="{{loading}}"');
});

test('welcome bootstraps cloud binding state', () => {
  expectContains('pages/welcome/index.js', 'createBindingService');
  expectContains('pages/welcome/index.js', 'await this.bindingService.bootstrap()');
  expectContains('pages/welcome/index.js', '请从 TA 发来的微信邀请卡片进入');
  expectNotContains('pages/welcome/index.js', 'getApp().readState()');
  expectNotContains('pages/welcome/index.js', "url: '/pages/accept-invite/index'");
  expectContains('pages/welcome/index.js', 'startOver');
});

test('create space submits cloud space and invitation flow', () => {
  expectContains('pages/create-space/index.js', 'createSpaceInvitation');
  expectContains('pages/create-space/index.js', 'invitation.code');
  expectContains('pages/create-space/index.js', 'pendingSpaceId');
  expectContains('pages/create-space/index.js', 'readCloudSession');
  expectContains('pages/create-space/index.js', 'nickName');
  expectNotContains('pages/create-space/index.js', "myName: '小林'");
  expectNotContains('pages/create-space/index.js', "partnerName: '阿宁'");
  expectNotContains('pages/create-space/index.js', 'getApp().patchState');
  expectContains('pages/create-space/index.wxml', 'loading="{{submitting}}"');
  expectContains('pages/create-space/index.wxml', 'type="nickname"');
  expectContains('pages/create-space/index.wxml', 'bindnicknamereview="handleNicknameReview"');
  expectContains('pages/create-space/index.wxml', 'placeholder="选择微信昵称或手动输入"');
});

test('invite share path carries the invitation code', () => {
  expectContains('pages/invite/index.js', 'code');
  expectContains('pages/invite/index.js', '/pages/accept-invite/index?code=');
  expectContains('pages/invite/index.js', '/pages/waiting/index?spaceId=');
});

test('accept invite validates code and calls cloud service', () => {
  expectContains('pages/accept-invite/index.js', 'createBindingService');
  expectContains('pages/accept-invite/index.js', 'acceptInvitation(this.data.code)');
  expectContains('pages/accept-invite/index.wxml', 'loading="{{submitting}}"');
  expectContains('pages/accept-invite/index.wxml', 'disabled="{{!code || submitting}}"');
});

test('waiting page verifies active space before continuing', () => {
  expectContains('pages/waiting/index.js', 'await this.bindingService.bootstrap()');
  expectContains('pages/waiting/index.js', "session.space.status === 'active'");
  expectContains('pages/waiting/index.wxml', 'loading="{{checking}}"');
});

test('bind success does not mutate local binding state', () => {
  expectNotContains('pages/bind-success/index.js', 'patchState');
  expectNotContains('pages/bind-success/index.js', 'isBound');
});

run();

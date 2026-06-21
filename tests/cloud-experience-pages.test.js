const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const miniRoot = path.join(__dirname, '..', 'miniprogram');
const pages = [
  'pages/today/index.js',
  'pages/action-detail/index.js',
  'pages/action-complete/index.js',
  'pages/action-saved/index.js',
  'pages/respond/index.js',
  'pages/custom-action/index.js',
  'pages/wishes/index.js',
  'pages/add-wish/index.js',
  'pages/wish-detail/index.js',
  'pages/pick-wish/index.js',
  'pages/timeline/index.js',
  'pages/timeline-detail/index.js',
  'pages/us/index.js',
  'pages/anniversaries/index.js',
  'pages/anniversary-detail/index.js',
  'pages/anniversary-memories/index.js',
  'pages/important-day-edit/index.js',
  'pages/reminder-settings/index.js',
  'pages/close-space/index.js',
  'pages/removed-space/index.js',
];

function read(relativePath) {
  return fs.readFileSync(path.join(miniRoot, relativePath), 'utf8');
}

test('P0 experience pages no longer use local business state', () => {
  const forbidden = [
    'getApp().readState(',
    'getApp().patchState(',
    'getApp().addTimelineRecord(',
    'getApp().updateTimelineRecord(',
    'getApp().updateWishStatus(',
    'getApp().upsertWish(',
    'getApp().upsertImportantDay(',
    'getApp().updateReminderSettings(',
    'getApp().resetState(',
  ];

  for (const page of pages) {
    const source = read(page);
    for (const token of forbidden) {
      assert.equal(source.includes(token), false, `${page} should not include ${token}`);
    }
  }
});

test('today pages use the cloud today service', () => {
  for (const page of [
    'pages/today/index.js',
    'pages/action-detail/index.js',
    'pages/action-complete/index.js',
    'pages/action-saved/index.js',
    'pages/respond/index.js',
    'pages/custom-action/index.js',
  ]) {
    assert.equal(read(page).includes('todayService'), true, `${page} should use todayService`);
  }
});

test('today recommendation exposes a cloud-backed custom action flow', () => {
  const todayPage = read('pages/today/index.js');
  const todayTemplate = read('pages/today/index.wxml');
  const actionCard = read('components/today-action-card/index.js');
  const customPage = read('pages/custom-action/index.js');
  const customTemplate = read('pages/custom-action/index.wxml');

  assert.equal(todayPage.includes('/pages/custom-action/index'), true);
  assert.equal(todayTemplate.includes('bind:custom="handleCustomAction"'), true);
  assert.equal(actionCard.includes("this.triggerEvent('custom')"), true);
  assert.equal(customPage.includes('todayService.accept'), true);
  assert.equal(customPage.includes("source: 'custom'"), true);
  assert.equal(customTemplate.includes('maxlength="20"'), true);
});

test('response flow exposes seen completed later and note semantics', () => {
  const respondPage = read('pages/respond/index.js');
  const respondTemplate = read('pages/respond/index.wxml');
  const pendingCard = read('components/pending-response-card/index.wxml');
  const timelineCard = read('components/timeline-record-card/index.wxml');
  const timelineDetail = read('pages/timeline-detail/index.wxml');

  for (const type of ['seen', 'completed', 'later', 'note']) {
    assert.equal(respondPage.includes(`'${type}'`), true, `respond page should include ${type}`);
  }
  for (const text of ['我看见了', '我也完成了', '改天一起做']) {
    assert.equal(respondTemplate.includes(text) || pendingCard.includes(text), true, `response UI should include ${text}`);
  }
  assert.equal(respondPage.includes("responseText: this.data.responseText || '我看见了'"), false);
  assert.equal(timelineCard.includes('completed_together'), true);
  assert.equal(timelineCard.includes('archived'), true);
  assert.equal(timelineDetail.includes('record.canRespond'), true);
});

test('today service uses the formal recommender instead of mock actions', () => {
  const source = read('utils/today-service.js');

  assert.equal(source.includes("require('../data/mock')"), false);
  assert.equal(source.includes("require('./action-recommender')"), true);
  assert.equal(source.includes('selectDailyRecommendation'), true);
});

test('wish timeline and space pages use their domain services', () => {
  for (const page of [
    'pages/wishes/index.js',
    'pages/add-wish/index.js',
    'pages/wish-detail/index.js',
    'pages/pick-wish/index.js',
  ]) {
    assert.equal(read(page).includes('wishService'), true, `${page} should use wishService`);
  }
  for (const page of ['pages/timeline/index.js', 'pages/timeline-detail/index.js']) {
    assert.equal(read(page).includes('timelineService'), true, `${page} should use timelineService`);
  }
  for (const page of [
    'pages/us/index.js',
    'pages/reminder-settings/index.js',
    'pages/close-space/index.js',
    'pages/removed-space/index.js',
  ]) {
    assert.equal(read(page).includes('spaceService'), true, `${page} should use spaceService`);
  }
  for (const page of [
    'pages/anniversaries/index.js',
    'pages/anniversary-detail/index.js',
    'pages/anniversary-memories/index.js',
    'pages/important-day-edit/index.js',
  ]) {
    assert.equal(read(page).includes('anniversaryService'), true, `${page} should use anniversaryService`);
  }
});

test('anniversary system exposes wall detail home card cover and ritual links', () => {
  const app = JSON.parse(read('app.json'));
  const wall = read('pages/anniversaries/index.wxml');
  const detail = read('pages/anniversary-detail/index.wxml');
  const detailScript = read('pages/anniversary-detail/index.js');
  const memories = read('pages/anniversary-memories/index.wxml');
  const memoriesScript = read('pages/anniversary-memories/index.js');
  const anniversaryCard = read('components/anniversary-card/index.wxml');
  const editor = read('pages/important-day-edit/index.wxml');
  const today = read('pages/today/index.wxml');
  const us = read('pages/us/index.wxml');
  const timelineDetail = read('pages/timeline-detail/index.wxml');

  assert.equal(app.pages.includes('pages/anniversaries/index'), true);
  assert.equal(app.pages.includes('pages/anniversary-detail/index'), true);
  assert.equal(app.pages.includes('pages/anniversary-memories/index'), true);
  assert.equal(wall.includes('我们的纪念墙'), true);
  assert.equal(wall.includes('anniversary-card'), true);
  assert.equal(wall.includes('bind:featured="handleFeatured"'), true);
  assert.equal(anniversaryCard.includes('handleFeatured'), true);
  assert.equal(wall.includes('anniversary-fab'), true);
  assert.equal(wall.includes('/assets/icon-plus-white.png'), true);
  assert.equal(wall.includes('anniversary-header__add'), false);
  assert.equal(detail.includes('为什么值得记住'), true);
  assert.equal(detail.includes('今年想怎么过'), true);
  assert.equal(detail.includes('历年的这一天'), true);
  assert.equal(detail.includes('latestMemory'), true);
  assert.equal(detail.includes('回顾回忆'), true);
  assert.equal(detailScript.includes('currentPlan'), true);
  assert.equal(detailScript.includes('/pages/wish-detail/index?id='), true);
  assert.equal(detailScript.includes('/pages/add-wish/index?anniversaryId='), true);
  assert.equal(detailScript.includes('/pages/anniversary-memories/index?id='), true);
  assert.equal(detailScript.includes('onPullDownRefresh'), true);
  assert.equal(memories.includes('补充回忆'), true);
  assert.equal(memories.includes('补记哪一年'), true);
  assert.equal(memoriesScript.includes('startFromAnniversary'), true);
  assert.equal(read('pages/wish-detail/index.wxml').includes('回到纪念日'), true);
  assert.equal(editor.includes('设置纪念日背景'), true);
  assert.equal(editor.includes('累计相伴'), true);
  assert.equal(editor.includes('临近提醒'), true);
  assert.equal(today.includes('homeAnniversary'), true);
  assert.equal(us.includes('查看纪念墙'), true);
  assert.equal(timelineDetail.includes('回到纪念日'), true);
});

test('notification permission is requested from user actions without blocking core flows', () => {
  const reminder = read('pages/reminder-settings/index.js');
  const reminderTemplate = read('pages/reminder-settings/index.wxml');
  const complete = read('pages/action-complete/index.js');
  const invite = read('pages/invite/index.js');
  const anniversaryEdit = read('pages/important-day-edit/index.js');

  assert.equal(reminder.includes('notificationService.request(types)'), true);
  assert.equal(reminderTemplate.includes('保存并申请微信提醒'), true);
  assert.equal(reminderTemplate.includes('纪念日提醒'), true);
  assert.equal(reminderTemplate.includes('一次同意通常对应一次发送'), true);
  assert.equal(complete.includes("request(['response_received'])"), true);
  assert.equal(invite.includes("request(['partner_joined'])"), true);
  assert.equal(anniversaryEdit.includes("request(['anniversary'])"), true);
});

test('wish creator display uses a name instead of raw openid', () => {
  assert.equal(read('components/wish-row/index.wxml').includes('wish.createdByName'), true);
  assert.equal(read('pages/wish-detail/index.wxml').includes('wish.createdByName'), true);
  assert.equal(read('components/wish-row/index.wxml').includes('wish.createdBy}}'), false);
  assert.equal(read('pages/wish-detail/index.wxml').includes('wish.createdBy}}'), false);
});

test('wish pool exposes weekly candidates, fixed reactions, and information supplements', () => {
  const wishesPage = read('pages/wishes/index.wxml');
  const wishDetail = read('pages/wish-detail/index.wxml');
  const wishDetailScript = read('pages/wish-detail/index.js');

  assert.equal(wishesPage.includes('本周候选'), true);
  assert.equal(wishesPage.includes('weeklyCandidates'), true);
  for (const reaction of ['我也想去', '这个不错', '周末看看', '先放着']) {
    assert.equal(wishDetail.includes(reaction), true);
  }
  assert.equal(wishDetail.includes('补充信息'), true);
  assert.equal(wishDetail.includes('wish.supplements'), true);
  assert.equal(wishDetailScript.includes('setWeeklyCandidate'), true);
  assert.equal(wishDetailScript.includes('addSupplement'), true);
  assert.equal(wishDetailScript.includes('wishService.react'), true);
});

test('completed wishes and timeline records expose reciprocal navigation', () => {
  const wishDetail = read('pages/wish-detail/index.wxml');
  const wishDetailScript = read('pages/wish-detail/index.js');
  const timelineDetail = read('pages/timeline-detail/index.wxml');
  const timelineDetailScript = read('pages/timeline-detail/index.js');

  assert.equal(wishDetail.includes('这个愿望已经变成你们的一天'), true);
  assert.equal(wishDetail.includes('relatedRecord'), true);
  assert.equal(wishDetailScript.includes('wishService.complete'), true);
  assert.equal(wishDetailScript.includes('timelineService.get'), true);
  assert.equal(wishDetailScript.includes('/pages/timeline-detail/index?id='), true);
  assert.equal(wishDetail.includes('!isPickedToday'), true);
  assert.equal(timelineDetail.includes('来自愿望池'), true);
  assert.equal(timelineDetail.includes('看看原愿望'), true);
  assert.equal(timelineDetailScript.includes('/pages/wish-detail/index?id='), true);
});

test('timeline detail lets members manage only their own text, media, and mood', () => {
  const timelineDetail = read('pages/timeline-detail/index.wxml');
  const timelineDetailScript = read('pages/timeline-detail/index.js');

  assert.equal(timelineDetail.includes('管理我留下的内容'), true);
  assert.equal(timelineDetail.includes("item.userId === 'me'"), true);
  assert.equal(timelineDetail.includes("item.owner === 'me'"), true);
  assert.equal(timelineDetail.includes('已移除这段文字'), true);
  assert.equal(timelineDetail.includes('已移除一张图片'), true);
  assert.equal(timelineDetail.includes('已编辑'), true);
  assert.equal(timelineDetailScript.includes('manageOwnContent'), true);
  assert.equal(timelineDetailScript.includes('handleRemoveMedia'), true);
  assert.equal(timelineDetailScript.includes('handleSaveTrace'), true);
  assert.equal(timelineDetailScript.includes('handleRemoveMood'), true);
});

test('closed-space restart enters welcome in explicit start-over mode', () => {
  assert.equal(
    read('pages/removed-space/index.js').includes('/pages/welcome/index?new=1'),
    true,
  );
});

run();

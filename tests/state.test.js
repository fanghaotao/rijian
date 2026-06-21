const { assert, run, test } = require('./_harness');

const {
  appendSelectedMedia,
  canStartTodayAction,
  resolveTodayViewModel,
  pickWishCandidate,
  groupTimelineRecords,
  applyRecordResponse,
} = require('../miniprogram/utils/state');

const dailyAction = {
  id: 'action-1',
  title: '睡前各说一件今天的小开心',
  tags: ['5 分钟', '很轻松', '半异地也适合'],
};

test('today view prioritizes pending response over a fresh recommendation', () => {
  const view = resolveTodayViewModel({
    todayState: 'idle',
    dailyAction,
    pendingRecord: {
      id: 'record-1',
      actionTitle: dailyAction.title,
      partnerTrace: { text: '今天最开心的是下班路上看到晚霞。' },
    },
  });

  assert.equal(view.kind, 'pending_me');
  assert.equal(view.title, 'TA 给今天留了一半');
  assert.equal(view.primaryText, '我看见了');
  assert.equal(view.secondaryText, '补上我这一半');
});

test('today view shows the recommended action when the day is idle', () => {
  const view = resolveTodayViewModel({
    todayState: 'idle',
    dailyAction,
    pendingRecord: null,
  });

  assert.equal(view.kind, 'recommendation');
  assert.equal(view.title, dailyAction.title);
  assert.equal(view.primaryText, '接受');
  assert.deepEqual(view.tags, dailyAction.tags);
});

test('today view keeps waiting copy gentle after my half is saved', () => {
  const view = resolveTodayViewModel({
    todayState: 'waiting_partner',
    dailyAction,
    pendingRecord: null,
  });

  assert.equal(view.kind, 'waiting_partner');
  assert.equal(view.title, '你给今天留了一半');
  assert.equal(view.primaryText, '再补一句');
  assert.match(view.hint, /先这样留下/);
});

test('wish picking prefers active weekly candidates and skips completed wishes', () => {
  const wishes = [
    { id: 'done-1', title: '已经完成的晚饭', status: 'done', isWeeklyCandidate: true },
    { id: 'active-1', title: '找一家没去过的小店吃晚饭', status: 'active', isWeeklyCandidate: true },
    { id: 'active-3', title: '去公园晒太阳', status: 'continued', isWeeklyCandidate: true },
    { id: 'active-2', title: '周末散步', status: 'active', isWeeklyCandidate: false },
  ];
  const { getWeeklyCandidates } = require('../miniprogram/utils/state');
  const picked = pickWishCandidate(wishes);

  assert.equal(picked.id, 'active-1');
  assert.deepEqual(
    getWeeklyCandidates(wishes).map((wish) => wish.id),
    ['active-1', 'active-3'],
  );
});

test('timeline records are grouped by date in descending order', () => {
  const groups = groupTimelineRecords([
    { id: 'old', date: '2026-06-15', title: '一起散步' },
    { id: 'new', date: '2026-06-17', title: '晚霞' },
    { id: 'same-day', date: '2026-06-17', title: '睡前小开心' },
  ]);

  assert.deepEqual(
    groups.map((group) => group.date),
    ['2026-06-17', '2026-06-15'],
  );
  assert.deepEqual(
    groups[0].records.map((record) => record.id),
    ['new', 'same-day'],
  );
});

test('one-tap response creates a responded record without mutating the original', () => {
  const record = {
    id: 'record-1',
    status: 'pending_me',
    traces: [{ userId: 'partner', type: 'text', text: '今天看到晚霞。' }],
  };

  const next = applyRecordResponse(record, {
    userId: 'me',
    type: 'seen',
    text: '我看见了',
  });

  assert.equal(record.status, 'pending_me');
  assert.equal(next.status, 'responded');
  assert.equal(next.traces.length, 2);
  assert.deepEqual(next.traces[1], {
    userId: 'me',
    type: 'seen',
    text: '我看见了',
  });
});

test('new today action can only start when the business day is idle', () => {
  assert.equal(canStartTodayAction('idle'), true);
  assert.equal(canStartTodayAction('saved'), false);
  assert.equal(canStartTodayAction('accepted'), false);
  assert.equal(canStartTodayAction('waiting_partner'), false);
  assert.equal(canStartTodayAction('pending_me'), false);
  assert.equal(canStartTodayAction('closed'), false);
});

test('selected media appends up to the limit and reports remaining slots', () => {
  const result = appendSelectedMedia(
    [{ tempFilePath: '/tmp/one.jpg', type: 'image' }],
    [
      { tempFilePath: '/tmp/two.jpg' },
      { tempFilePath: '/tmp/three.jpg' },
      { tempFilePath: '/tmp/four.jpg' },
    ],
    3,
  );

  assert.deepEqual(result.media, [
    { tempFilePath: '/tmp/one.jpg', type: 'image' },
    { tempFilePath: '/tmp/two.jpg', type: 'image' },
    { tempFilePath: '/tmp/three.jpg', type: 'image' },
  ]);
  assert.equal(result.remaining, 0);
  assert.equal(result.addedCount, 2);
});

run();

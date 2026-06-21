const { assert, run, test } = require('./_harness');

const {
  STORAGE_KEY,
  createMemoryStorage,
  createStateStore,
} = require('../miniprogram/utils/store');

const seedState = {
  dailyAction: {
    id: 'action-1',
    title: '睡前各说一件今天的小开心',
    tags: ['5 分钟'],
  },
  pendingRecord: null,
  reminderSettings: {
    pendingReminderEnabled: true,
    reminderTime: '21:30',
    todayReminderEnabled: true,
  },
  space: {
    id: 'space-1',
    isBound: false,
    names: '小林 和 阿宁',
  },
  timelineRecords: [],
  todayState: 'idle',
  wishes: [
    {
      id: 'wish-1',
      title: '找一家没去过的小店吃晚饭',
      status: 'active',
    },
  ],
};

test('state store initializes from seed and persists patched state', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, seedState);

  assert.equal(store.readState().todayState, 'idle');

  const next = store.patchState({
    todayState: 'accepted',
  });

  assert.equal(next.todayState, 'accepted');
  assert.equal(JSON.parse(storage.getStorageSync(STORAGE_KEY)).todayState, 'accepted');

  const reloaded = createStateStore(storage, seedState);
  assert.equal(reloaded.readState().todayState, 'accepted');
});

test('state store can upsert wishes and prepend timeline records', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, seedState);

  store.upsertWish({
    id: 'wish-1',
    status: 'candidate',
    title: '找一家没去过的小店吃晚饭',
  });
  store.upsertWish({
    id: 'wish-2',
    status: 'active',
    title: '周末去河边散步',
  });
  store.addTimelineRecord({
    id: 'record-1',
    date: '2026-06-17',
    media: [],
    mood: '轻松',
    title: '睡前小开心',
  });
  store.addTimelineRecord({
    id: 'record-2',
    date: '2026-06-18',
    title: '一起散步',
  });

  const state = store.readState();

  assert.deepEqual(
    state.wishes.map((wish) => `${wish.id}:${wish.status}`),
    ['wish-2:active', 'wish-1:candidate'],
  );
  assert.deepEqual(
    state.timelineRecords.map((record) => record.id),
    ['record-2', 'record-1'],
  );
});

test('state store can update an existing timeline record with media and mood', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, seedState);

  store.addTimelineRecord({
    id: 'record-1',
    date: '2026-06-17',
    media: [],
    mood: '',
    title: '睡前小开心',
    traces: [],
  });
  store.updateTimelineRecord('record-1', (record) => ({
    ...record,
    media: [{ tempFilePath: '/tmp/sky.jpg', type: 'image' }],
    mood: '被看见',
    traces: [{ text: '补上一句', type: 'text', userId: 'me' }],
  }));

  const record = store.readState().timelineRecords[0];

  assert.equal(record.mood, '被看见');
  assert.deepEqual(record.media, [{ tempFilePath: '/tmp/sky.jpg', type: 'image' }]);
  assert.equal(record.traces[0].text, '补上一句');
});

test('state store can update a wish lifecycle status', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, seedState);

  store.updateWishStatus('wish-1', 'paused', {
    pausedAt: '2026-06-17',
  });

  const paused = store.readState().wishes[0];
  assert.equal(paused.status, 'paused');
  assert.equal(paused.pausedAt, '2026-06-17');
  assert.equal(paused.title, '找一家没去过的小店吃晚饭');
});

test('state store can upsert important days', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, {
    ...seedState,
    importantDays: [],
  });

  store.upsertImportantDay({
    id: 'day-1',
    dateText: '2026-07-07',
    hint: '已记录',
    title: '在一起纪念日',
  });
  store.upsertImportantDay({
    id: 'day-1',
    dateText: '2026-07-08',
    hint: '已记录',
    title: '第一次旅行',
  });

  assert.deepEqual(store.readState().importantDays, [
    {
      id: 'day-1',
      dateText: '2026-07-08',
      hint: '已记录',
      title: '第一次旅行',
    },
  ]);
});

test('state store persists reminder settings and can reset to seed state', () => {
  const storage = createMemoryStorage();
  const store = createStateStore(storage, seedState);

  store.updateReminderSettings({
    pendingReminderEnabled: false,
    reminderTime: '22:00',
  });

  assert.deepEqual(store.readState().reminderSettings, {
    pendingReminderEnabled: false,
    reminderTime: '22:00',
    todayReminderEnabled: true,
  });

  store.resetState();

  assert.equal(store.readState().todayState, 'idle');
  assert.deepEqual(store.readState().reminderSettings, seedState.reminderSettings);
});

run();

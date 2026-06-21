const { assert, run, test } = require('./_harness');
const { createMemoryDataAdapter } = require('../cloudfunctions/api/modules/memory-data-adapter');
const { handlers } = require('../cloudfunctions/api/modules/handlers');

function createContext(openid, db, payload) {
  return {
    db,
    openid,
    payload: payload || {},
    wxContext: {
      OPENID: openid,
    },
  };
}

async function call(db, openid, action, payload) {
  return handlers[action](createContext(openid, db, payload));
}

async function createActiveSpace(db) {
  const created = await call(db, 'openid-a', 'space.create', {
    myName: '小林',
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    partnerName: '阿宁',
  });
  const invitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: created.data.space._id,
  });
  await call(db, 'openid-b', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });
  return created.data.space._id;
}

test('wish.create, wish.list, and wish.updateStatus are scoped to space members', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const created = await call(db, 'openid-a', 'wish.create', {
    category: '想吃',
    description: '下班后找一家小店。',
    iconText: '吃',
    spaceId,
    title: '找一家没去过的小店吃晚饭',
  });

  assert.equal(created.ok, true);
  assert.equal(created.data.wish.status, 'active');
  assert.equal(created.data.wish.createdBy, 'openid-a');

  const listed = await call(db, 'openid-b', 'wish.list', { spaceId });
  assert.equal(listed.ok, true);
  assert.equal(listed.data.wishes.length, 1);
  assert.equal(listed.data.wishes[0].title, '找一家没去过的小店吃晚饭');
  assert.equal(listed.data.wishes[0].createdBy, 'openid-a');
  assert.equal(listed.data.wishes[0].createdByName, '小林');

  await call(db, 'openid-b', 'wish.create', {
    spaceId,
    title: '周末去河边散步',
  });
  const namedWishes = await call(db, 'openid-a', 'wish.list', { spaceId });
  const partnerWish = namedWishes.data.wishes.find((wish) => wish.createdBy === 'openid-b');
  assert.equal(partnerWish.createdByName, '阿宁');

  const updated = await call(db, 'openid-b', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: created.data.wish._id,
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.data.wish.status, 'done');
  assert.equal(updated.data.wish.createdByName, '小林');

  const outsider = await call(db, 'openid-c', 'wish.list', { spaceId });
  assert.equal(outsider.ok, false);
  assert.equal(outsider.error.code, 'NOT_MEMBER');
});

test('wish weekly candidates can be promoted and removed without changing lifecycle status', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const created = await call(db, 'openid-a', 'wish.create', {
    category: '想去',
    spaceId,
    title: '周末去河边散步',
  });

  const promoted = await call(db, 'openid-b', 'wish.setWeeklyCandidate', {
    isWeeklyCandidate: true,
    spaceId,
    wishId: created.data.wish._id,
  });

  assert.equal(promoted.ok, true);
  assert.equal(promoted.data.wish.status, 'active');
  assert.equal(promoted.data.wish.isWeeklyCandidate, true);
  assert.ok(promoted.data.wish.candidateAt);

  const removed = await call(db, 'openid-a', 'wish.setWeeklyCandidate', {
    isWeeklyCandidate: false,
    spaceId,
    wishId: created.data.wish._id,
  });

  assert.equal(removed.data.wish.isWeeklyCandidate, false);
  assert.equal(removed.data.wish.candidateAt, null);
});

test('wish fixed reactions and information supplements are shared by both members', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const created = await call(db, 'openid-a', 'wish.create', {
    category: '想体验',
    spaceId,
    title: '一起去做陶艺',
  });
  const wishId = created.data.wish._id;

  await call(db, 'openid-a', 'wish.react', {
    reaction: '我也想去',
    spaceId,
    wishId,
  });
  await call(db, 'openid-b', 'wish.react', {
    reaction: '周末看看',
    spaceId,
    wishId,
  });
  const replaced = await call(db, 'openid-a', 'wish.react', {
    reaction: '这个不错',
    spaceId,
    wishId,
  });

  assert.equal(replaced.ok, true);
  assert.equal(replaced.data.wish.reactions.length, 2);
  assert.deepEqual(
    replaced.data.wish.reactions.map((reaction) => reaction.text).sort(),
    ['周末看看', '这个不错'].sort(),
  );
  assert.deepEqual(
    replaced.data.wish.reactions.map((reaction) => reaction.createdByName).sort(),
    ['小林', '阿宁'].sort(),
  );

  await call(db, 'openid-a', 'wish.addSupplement', {
    kind: 'place',
    spaceId,
    value: '城南陶艺工作室',
    wishId,
  });
  const supplemented = await call(db, 'openid-b', 'wish.addSupplement', {
    kind: 'timing',
    spaceId,
    value: '周六下午比较合适',
    wishId,
  });

  assert.equal(supplemented.ok, true);
  assert.equal(supplemented.data.wish.supplements.length, 2);
  assert.deepEqual(
    supplemented.data.wish.supplements.map((item) => item.createdByName),
    ['小林', '阿宁'],
  );

  const invalidReaction = await call(db, 'openid-a', 'wish.react', {
    reaction: '随便写一句',
    spaceId,
    wishId,
  });
  assert.equal(invalidReaction.ok, false);
  assert.equal(invalidReaction.error.code, 'WISH_REACTION_INVALID');
});

test('manually completing a wish creates one linked timeline record', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const created = await call(db, 'openid-a', 'wish.create', {
    category: '想去',
    spaceId,
    title: '去江边看一次晚霞',
  });

  const completed = await call(db, 'openid-b', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: created.data.wish._id,
  });

  assert.equal(completed.ok, true);
  assert.equal(completed.data.wish.status, 'done');
  assert.ok(completed.data.wish.completedRecordId);
  assert.equal(completed.data.record._id, completed.data.wish.completedRecordId);
  assert.equal(completed.data.record.wishId, created.data.wish._id);
  assert.equal(completed.data.record.sourceType, 'wish_pool');
  assert.equal(completed.data.record.completionType, 'manual_wish');
  assert.equal(completed.data.record.status, 'completed_together');

  const repeated = await call(db, 'openid-a', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: created.data.wish._id,
  });
  const records = await call(db, 'openid-a', 'record.list', { spaceId });

  assert.equal(repeated.data.record._id, completed.data.record._id);
  assert.equal(records.data.records.length, 1);
});

test('a wish already picked for today must finish through the today flow', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const created = await call(db, 'openid-a', 'wish.create', {
    spaceId,
    title: '今晚一起散步',
  });
  await call(db, 'openid-a', 'today.startFromWish', {
    date: '2026-06-18',
    spaceId,
    wishId: created.data.wish._id,
  });

  const completed = await call(db, 'openid-b', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: created.data.wish._id,
  });

  assert.equal(completed.ok, false);
  assert.equal(completed.error.code, 'WISH_IN_TODAY');
});

test('importantDay.upsert and importantDay.list save relationship dates', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const saved = await call(db, 'openid-a', 'importantDay.upsert', {
    dateText: '2026-07-07',
    spaceId,
    title: '在一起纪念日',
  });

  assert.equal(saved.ok, true);
  assert.equal(saved.data.day.hint, '已记录');

  const listed = await call(db, 'openid-b', 'importantDay.list', { spaceId });
  assert.equal(listed.ok, true);
  assert.deepEqual(
    listed.data.importantDays.map((day) => day.title),
    ['在一起纪念日'],
  );
});

test('anniversary wall returns derived countdowns and a dynamic home card', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const pinned = await call(db, 'openid-a', 'anniversary.upsert', {
    category: 'relationship',
    dateText: '2024-12-01',
    isFeatured: true,
    spaceId,
    story: '从这一天开始，我们有了共同的时间。',
    title: '在一起',
    today: '2026-06-19',
    type: 'count_up',
  });
  const upcoming = await call(db, 'openid-b', 'anniversary.upsert', {
    category: 'travel',
    dateText: '2023-06-21',
    spaceId,
    title: '第一次旅行',
    today: '2026-06-19',
    type: 'annual',
  });
  const listed = await call(db, 'openid-a', 'anniversary.list', {
    spaceId,
    today: '2026-06-19',
  });

  assert.equal(pinned.ok, true);
  assert.equal(pinned.data.anniversary.createdByName, '小林');
  assert.equal(upcoming.data.anniversary.createdByName, '阿宁');
  assert.equal(listed.data.anniversaries[0]._id, pinned.data.anniversary._id);
  assert.equal(listed.data.homeAnniversary._id, upcoming.data.anniversary._id);
  assert.equal(listed.data.homeAnniversary.daysUntilNext, 2);
});

test('anniversary detail links yearly plans and timeline memories', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const saved = await call(db, 'openid-a', 'anniversary.upsert', {
    dateText: '2024-06-19',
    spaceId,
    title: '在一起',
    today: '2026-06-19',
    type: 'count_up',
  });
  const anniversaryId = saved.data.anniversary._id;
  const wish = await call(db, 'openid-b', 'wish.create', {
    anniversaryId,
    anniversaryYear: '2026',
    spaceId,
    title: '去第一次约会的地方吃晚饭',
  });
  const started = await call(db, 'openid-a', 'today.startFromAnniversary', {
    anniversaryId,
    date: '2026-06-19',
    spaceId,
  });
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: started.data.todayState.dailyAction,
    date: '2026-06-19',
    note: '今年也认真地记住了这一天。',
    spaceId,
  });
  const detail = await call(db, 'openid-b', 'anniversary.get', {
    anniversaryId,
    spaceId,
    today: '2026-06-19',
  });

  assert.equal(wish.data.wish.anniversaryId, anniversaryId);
  assert.equal(submitted.data.record.anniversaryId, anniversaryId);
  assert.equal(submitted.data.record.completionType, 'anniversary_memory');
  assert.equal(detail.data.plans.length, 1);
  assert.equal(detail.data.anniversary.memories.length, 1);
  assert.equal(detail.data.anniversary.memories[0]._id, submitted.data.record._id);
});

test('an anniversary plan stays linked when completed from the wish flow', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const saved = await call(db, 'openid-a', 'anniversary.upsert', {
    dateText: '2024-06-19',
    spaceId,
    title: '在一起',
    type: 'count_up',
  });
  const anniversaryId = saved.data.anniversary._id;
  const wish = await call(db, 'openid-a', 'wish.create', {
    anniversaryId,
    anniversaryYear: '2026',
    spaceId,
    title: '一起吃一顿慢慢的晚饭',
  });
  const completed = await call(db, 'openid-b', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: wish.data.wish._id,
  });
  const detail = await call(db, 'openid-a', 'anniversary.get', {
    anniversaryId,
    spaceId,
    today: '2026-06-20',
  });

  assert.equal(completed.data.record.anniversaryId, anniversaryId);
  assert.equal(completed.data.record.anniversaryYear, '2026');
  assert.equal(detail.data.anniversary.memories[0]._id, completed.data.record._id);
});

test('only one anniversary stays featured and archived dates leave the wall', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const first = await call(db, 'openid-a', 'anniversary.upsert', {
    dateText: '2024-01-01',
    isFeatured: true,
    spaceId,
    title: '第一个纪念日',
    type: 'annual',
  });
  const second = await call(db, 'openid-b', 'anniversary.upsert', {
    dateText: '2024-02-02',
    isFeatured: true,
    spaceId,
    title: '第二个纪念日',
    type: 'annual',
  });
  let listed = await call(db, 'openid-a', 'anniversary.list', { spaceId });
  assert.equal(listed.data.anniversaries.filter((item) => item.isFeatured).length, 1);
  assert.equal(listed.data.anniversaries.find((item) => item.isFeatured)._id, second.data.anniversary._id);

  await call(db, 'openid-a', 'anniversary.archive', {
    anniversaryId: first.data.anniversary._id,
    spaceId,
  });
  listed = await call(db, 'openid-a', 'anniversary.list', { spaceId });
  assert.equal(listed.data.anniversaries.length, 1);
});

test('anniversary cover can be replaced and explicitly removed', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const created = await call(db, 'openid-a', 'anniversary.upsert', {
    coverFileID: 'cloud://cover-one',
    dateText: '2024-06-19',
    spaceId,
    title: '在一起',
    type: 'count_up',
  });
  const removed = await call(db, 'openid-a', 'anniversary.upsert', {
    anniversaryId: created.data.anniversary._id,
    coverFileID: '',
    dateText: '2024-06-19',
    spaceId,
    title: '在一起',
    type: 'count_up',
  });

  assert.equal(removed.data.anniversary.coverFileID, '');
});

test('reminder settings are saved per member', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const updated = await call(db, 'openid-a', 'reminder.update', {
    anniversaryReminderEnabled: false,
    pendingReminderEnabled: false,
    reminderTime: '22:00',
    spaceId,
    todayReminderEnabled: true,
  });

  assert.equal(updated.ok, true);
  assert.equal(updated.data.settings.openid, 'openid-a');
  assert.equal(updated.data.settings.reminderTime, '22:00');
  assert.equal(updated.data.settings.anniversaryReminderEnabled, false);

  const ownerSettings = await call(db, 'openid-a', 'reminder.get', { spaceId });
  assert.equal(ownerSettings.data.settings.pendingReminderEnabled, false);

  const partnerSettings = await call(db, 'openid-b', 'reminder.get', { spaceId });
  assert.equal(partnerSettings.data.settings.pendingReminderEnabled, true);
  assert.equal(partnerSettings.data.settings.reminderTime, '21:30');
});

run();

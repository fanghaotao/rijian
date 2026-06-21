const { assert, run, test } = require('./_harness');
const { createMemoryDataAdapter } = require('../cloudfunctions/api/modules/memory-data-adapter');
const { handlers } = require('../cloudfunctions/api/modules/handlers');
const { getBusinessDateText } = require('../cloudfunctions/api/modules/time');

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
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
  });
  const invitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: created.data.space._id,
  });
  await call(db, 'openid-b', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });
  return created.data.space._id;
}

const dailyAction = {
  id: 'action-1',
  hint: '今天也可以只留下一点点。',
  source: 'system',
  tags: ['5 分钟'],
  title: '睡前各说一件今天的小开心',
};

test('business day changes at 04:00 in China Standard Time', () => {
  assert.equal(getBusinessDateText('2026-06-17T19:59:59.000Z'), '2026-06-17');
  assert.equal(getBusinessDateText('2026-06-17T20:00:00.000Z'), '2026-06-18');
});

test('today.submit creates a pending timeline record and today state', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    media: [{ fileID: 'cloud://image-1', type: 'image' }],
    mood: '轻松',
    note: '我把这一半先留下了。',
    spaceId,
  });

  assert.equal(submitted.ok, true);
  assert.equal(submitted.data.record.status, 'pending_partner');
  assert.equal(submitted.data.record.traces[0].userId, 'openid-a');
  assert.equal(submitted.data.todayState.status, 'waiting_partner');
  assert.equal(submitted.data.todayState.pendingRecordId, submitted.data.record._id);

  const records = await call(db, 'openid-b', 'record.list', { spaceId });
  assert.equal(records.data.records.length, 1);
  assert.equal(records.data.records[0].title, dailyAction.title);
});

test('today.append adds another trace and keeps the record pending', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '第一句。',
    spaceId,
  });

  const appended = await call(db, 'openid-a', 'today.append', {
    media: [{ fileID: 'cloud://image-2', type: 'image' }],
    note: '再补一句。',
    recordId: submitted.data.record._id,
    spaceId,
  });

  assert.equal(appended.ok, true);
  assert.equal(appended.data.record.status, 'pending_partner');
  assert.deepEqual(
    appended.data.record.traces.map((trace) => trace.text),
    ['第一句。', '再补一句。'],
  );
  assert.equal(appended.data.record.media[0].fileID, 'cloud://image-2');
});

test('today.append only allows the record creator while the record is pending', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '第一句。',
    spaceId,
  });

  const partnerAppend = await call(db, 'openid-b', 'today.append', {
    note: '不能绕过回应直接追加。',
    recordId: submitted.data.record._id,
    spaceId,
  });
  assert.equal(partnerAppend.ok, false);
  assert.equal(partnerAppend.error.code, 'RECORD_APPEND_FORBIDDEN');

  await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'seen',
    spaceId,
  });
  const closedAppend = await call(db, 'openid-a', 'today.append', {
    note: '回应后不能继续写进待回应记录。',
    recordId: submitted.data.record._id,
    spaceId,
  });
  assert.equal(closedAppend.ok, false);
  assert.equal(closedAppend.error.code, 'RECORD_ALREADY_RESPONDED');
});

test('members can edit or remove only their own trace, media, and mood', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    media: [{ fileID: 'cloud://mine-image', type: 'image' }],
    mood: '轻松',
    note: '原来的文字。',
    spaceId,
  });
  const recordId = submitted.data.record._id;
  const traceId = submitted.data.record.traces[0].id;

  const edited = await call(db, 'openid-a', 'record.manageOwnContent', {
    contentId: traceId,
    contentType: 'trace',
    operation: 'update',
    recordId,
    spaceId,
    value: '改过后的文字。',
  });
  assert.equal(edited.ok, true);
  assert.equal(edited.data.record.traces[0].text, '改过后的文字。');
  assert.ok(edited.data.record.traces[0].editedAt);

  const moodUpdated = await call(db, 'openid-a', 'record.manageOwnContent', {
    contentType: 'mood',
    operation: 'update',
    recordId,
    spaceId,
    value: '开心',
  });
  assert.equal(moodUpdated.data.record.moods[0].value, '开心');

  const mediaRemoved = await call(db, 'openid-a', 'record.manageOwnContent', {
    contentId: 'cloud://mine-image',
    contentType: 'media',
    operation: 'remove',
    recordId,
    spaceId,
  });
  assert.equal(mediaRemoved.data.record.media[0].removed, true);
  assert.equal(mediaRemoved.data.record.media[0].fileID, '');

  const partnerMoodCreate = await call(db, 'openid-b', 'record.manageOwnContent', {
    contentType: 'mood',
    operation: 'update',
    recordId,
    spaceId,
    value: '想念',
  });
  assert.equal(partnerMoodCreate.ok, false);
  assert.equal(partnerMoodCreate.error.code, 'RECORD_CONTENT_NOT_FOUND');

  const forbidden = await call(db, 'openid-b', 'record.manageOwnContent', {
    contentId: traceId,
    contentType: 'trace',
    operation: 'remove',
    recordId,
    spaceId,
  });
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.error.code, 'RECORD_CONTENT_FORBIDDEN');

  const removed = await call(db, 'openid-a', 'record.manageOwnContent', {
    contentId: traceId,
    contentType: 'trace',
    operation: 'remove',
    recordId,
    spaceId,
  });
  assert.equal(removed.ok, true);
  assert.equal(removed.data.record.traces[0].removed, true);
  assert.equal(removed.data.record.traces[0].text, '');
  assert.equal(removed.data.record._id, recordId);

  const restoreRemovedTrace = await call(db, 'openid-a', 'record.manageOwnContent', {
    contentId: traceId,
    contentType: 'trace',
    operation: 'update',
    recordId,
    spaceId,
    value: '试图恢复。',
  });
  assert.equal(restoreRemovedTrace.ok, false);
  assert.equal(restoreRemovedTrace.error.code, 'RECORD_CONTENT_REMOVED');
});

test('today.submit rejects a record without an action title', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const rejected = await call(db, 'openid-a', 'today.submit', {
    dailyAction: { id: 'missing-title', source: 'custom' },
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(rejected.ok, false);
  assert.equal(rejected.error.code, 'TODAY_ACTION_REQUIRED');
});

test('record.list archives unanswered records from an earlier business day', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '昨天先留下这一半。',
    spaceId,
  });

  const records = await call(db, 'openid-b', 'record.list', {
    date: '2026-06-18',
    spaceId,
  });

  assert.equal(records.ok, true);
  assert.equal(records.data.records[0]._id, submitted.data.record._id);
  assert.equal(records.data.records[0].status, 'archived');
});

test('historical anniversary memories keep their selected year without being immediately archived', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const anniversary = await call(db, 'openid-a', 'anniversary.upsert', {
    dateText: '2024-02-29',
    spaceId,
    title: '第一次旅行',
    type: 'annual',
  });
  const started = await call(db, 'openid-a', 'today.startFromAnniversary', {
    anniversaryId: anniversary.data.anniversary._id,
    anniversaryYear: '2025',
    date: '2026-06-21',
    spaceId,
  });
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: started.data.todayState.dailyAction,
    date: '2026-06-21',
    note: '补上那一年没有写下的话。',
    spaceId,
  });

  assert.equal(submitted.data.record.anniversaryYear, '2025');
  assert.equal(submitted.data.record.date, '2025-02-28');
  assert.equal(submitted.data.record.activityDate, '2026-06-21');

  const records = await call(db, 'openid-b', 'record.list', {
    date: '2026-06-21',
    spaceId,
  });
  assert.equal(records.data.records[0].status, 'pending_partner');

  const responded = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'seen',
    spaceId,
  });
  assert.equal(responded.data.todayState.date, '2026-06-21');
});

test('today.submit cannot replace an unfinished today action', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '第一半先留下。',
    spaceId,
  });

  const blocked = await call(db, 'openid-b', 'today.submit', {
    dailyAction: {
      ...dailyAction,
      id: 'action-2',
      title: '另一个今天小行动',
    },
    date: '2026-06-17',
    note: '试图替换今天。',
    spaceId,
  });

  assert.equal(blocked.ok, false);
  assert.equal(blocked.error.code, 'TODAY_ALREADY_STARTED');

  const records = await call(db, 'openid-a', 'record.list', { spaceId });
  assert.equal(records.data.records.length, 1);
  assert.equal(records.data.records[0].title, dailyAction.title);
});

test('today.respond marks the record saved and completes the source wish', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const wish = await call(db, 'openid-a', 'wish.create', {
    category: '想吃',
    description: '下班后找一家小店。',
    spaceId,
    title: '找一家没去过的小店吃晚饭',
  });
  const actionFromWish = {
    ...dailyAction,
    source: 'wish_pool',
    title: wish.data.wish.title,
    wishId: wish.data.wish._id,
  };
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: actionFromWish,
    date: '2026-06-17',
    note: '我先留下这一半。',
    spaceId,
  });

  const responded = await call(db, 'openid-b', 'today.respond', {
    media: [{ fileID: 'cloud://image-3', type: 'image' }],
    recordId: submitted.data.record._id,
    responseType: 'seen',
    responseText: '我看见了。',
    spaceId,
  });

  assert.equal(responded.ok, true);
  assert.equal(responded.data.record.status, 'responded');
  assert.equal(responded.data.todayState.status, 'saved');
  assert.equal(responded.data.record.traces[1].text, '我看见了。');

  const wishes = await call(db, 'openid-a', 'wish.list', { spaceId });
  assert.equal(wishes.data.wishes[0].status, 'done');
  assert.equal(wishes.data.wishes[0].completedRecordId, submitted.data.record._id);
});

test('today.respond marks both-side completion with a distinct record status', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '我先完成了。',
    spaceId,
  });

  const responded = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseText: '我也完成了。',
    responseType: 'completed',
    spaceId,
  });

  assert.equal(responded.ok, true);
  assert.equal(responded.data.record.status, 'completed_together');
  assert.equal(responded.data.record.traces[1].type, 'completed');
});

test('today.respond later creates one continued wish and keeps it actionable', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '今天先留到这里。',
    spaceId,
  });

  const responded = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'later',
    spaceId,
  });

  assert.equal(responded.ok, true);
  assert.equal(responded.data.record.status, 'responded');
  assert.ok(responded.data.record.continuedWishId);
  assert.equal(responded.data.continuedWish.status, 'continued');
  assert.equal(responded.data.continuedWish.sourceRecordId, submitted.data.record._id);

  const repeated = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'later',
    spaceId,
  });
  assert.equal(repeated.ok, false);
  assert.equal(repeated.error.code, 'RECORD_ALREADY_RESPONDED');

  const wishes = await call(db, 'openid-a', 'wish.list', { spaceId });
  assert.equal(wishes.data.wishes.length, 1);
});

test('today.respond later restores the source wish instead of completing it', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const wish = await call(db, 'openid-a', 'wish.create', {
    category: '想去',
    spaceId,
    title: '去江边散步',
  });
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: {
      ...dailyAction,
      source: 'wish_pool',
      title: wish.data.wish.title,
      wishId: wish.data.wish._id,
    },
    date: '2026-06-17',
    note: '今天下雨，先记下来。',
    spaceId,
  });

  const responded = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'later',
    spaceId,
  });

  assert.equal(responded.ok, true);
  assert.equal(responded.data.continuedWish._id, wish.data.wish._id);
  assert.equal(responded.data.continuedWish.status, 'continued');

  const wishes = await call(db, 'openid-a', 'wish.list', { spaceId });
  assert.equal(wishes.data.wishes.length, 1);
  assert.equal(wishes.data.wishes[0].status, 'continued');
});

test('today.respond rejects the record creator and already closed responses', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '等你补上。',
    spaceId,
  });

  const ownResponse = await call(db, 'openid-a', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'seen',
    spaceId,
  });
  assert.equal(ownResponse.ok, false);
  assert.equal(ownResponse.error.code, 'RECORD_RESPONSE_FORBIDDEN');

  await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'seen',
    spaceId,
  });
  const repeated = await call(db, 'openid-b', 'today.respond', {
    recordId: submitted.data.record._id,
    responseType: 'completed',
    spaceId,
  });
  assert.equal(repeated.ok, false);
  assert.equal(repeated.error.code, 'RECORD_ALREADY_RESPONDED');
});

test('record.get requires membership', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction,
    date: '2026-06-17',
    note: '只给我们看。',
    spaceId,
  });

  const outsider = await call(db, 'openid-c', 'record.get', {
    recordId: submitted.data.record._id,
    spaceId,
  });

  assert.equal(outsider.ok, false);
  assert.equal(outsider.error.code, 'NOT_MEMBER');
});

run();

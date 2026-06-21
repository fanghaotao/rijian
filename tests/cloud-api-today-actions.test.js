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

const firstAction = {
  id: 'action-1',
  hint: '今天也可以只留下一点点。',
  source: 'system',
  tags: ['5 分钟'],
  title: '睡前各说一件今天的小开心',
};

const secondAction = {
  id: 'action-2',
  hint: '很忙也能完成。',
  source: 'system',
  tags: ['很轻松'],
  title: '下班后各拍一张路上的颜色',
};

test('today.accept saves the recommended action as accepted for the day', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const accepted = await call(db, 'openid-a', 'today.accept', {
    dailyAction: firstAction,
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(accepted.ok, true);
  assert.equal(accepted.data.todayState.status, 'accepted');
  assert.equal(accepted.data.todayState.dailyAction.title, firstAction.title);
  assert.equal(accepted.data.todayState.pendingRecordId, '');
});

test('today.change replaces a recommendation only before the action is started', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  await call(db, 'openid-a', 'today.accept', {
    dailyAction: firstAction,
    date: '2026-06-17',
    spaceId,
  });

  const changed = await call(db, 'openid-a', 'today.change', {
    dailyAction: secondAction,
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(changed.ok, true);
  assert.equal(changed.data.todayState.status, 'idle');
  assert.equal(changed.data.todayState.dailyAction.title, secondAction.title);

  await call(db, 'openid-a', 'today.submit', {
    dailyAction: secondAction,
    date: '2026-06-17',
    note: '先留下这一半。',
    spaceId,
  });
  const blocked = await call(db, 'openid-a', 'today.change', {
    dailyAction: firstAction,
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(blocked.ok, false);
  assert.equal(blocked.error.code, 'TODAY_ALREADY_STARTED');
});

test('today.startFromWish turns an actionable wish into today action and blocks unfinished replacement', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const wish = await call(db, 'openid-a', 'wish.create', {
    category: '想吃',
    description: '不用很远，选一个下班后能到的地方。',
    isWeeklyCandidate: true,
    spaceId,
    title: '找一家没去过的小店吃晚饭',
  });

  const started = await call(db, 'openid-b', 'today.startFromWish', {
    date: '2026-06-17',
    spaceId,
    wishId: wish.data.wish._id,
  });

  assert.equal(started.ok, true);
  assert.equal(started.data.todayState.status, 'accepted');
  assert.equal(started.data.todayState.dailyAction.source, 'wish_pool');
  assert.equal(started.data.todayState.dailyAction.wishId, wish.data.wish._id);
  assert.equal(started.data.wish.status, 'picked_today');
  assert.equal(started.data.wish.isWeeklyCandidate, false);

  const anotherWish = await call(db, 'openid-a', 'wish.create', {
    spaceId,
    title: '周末去河边散步',
  });
  const blocked = await call(db, 'openid-a', 'today.startFromWish', {
    date: '2026-06-17',
    spaceId,
    wishId: anotherWish.data.wish._id,
  });

  assert.equal(blocked.ok, false);
  assert.equal(blocked.error.code, 'TODAY_ALREADY_STARTED');
});

test('today.startFromWish rejects completed or paused wishes', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const wish = await call(db, 'openid-a', 'wish.create', {
    spaceId,
    title: '已经不适合今天的愿望',
  });
  await call(db, 'openid-a', 'wish.updateStatus', {
    spaceId,
    status: 'done',
    wishId: wish.data.wish._id,
  });

  const rejected = await call(db, 'openid-b', 'today.startFromWish', {
    date: '2026-06-17',
    spaceId,
    wishId: wish.data.wish._id,
  });

  assert.equal(rejected.ok, false);
  assert.equal(rejected.error.code, 'WISH_NOT_ACTIONABLE');
});

test('a saved business day cannot start a second main action', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const firstWish = await call(db, 'openid-a', 'wish.create', {
    spaceId,
    title: '今天已经做过的愿望',
  });
  const started = await call(db, 'openid-a', 'today.startFromWish', {
    date: '2026-06-17',
    spaceId,
    wishId: firstWish.data.wish._id,
  });
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: started.data.todayState.dailyAction,
    date: '2026-06-17',
    note: '今天的主行动已经留下。',
    spaceId,
  });
  await call(db, 'openid-b', 'today.respond', {
    date: '2026-06-17',
    recordId: submitted.data.record._id,
    responseType: 'seen',
    spaceId,
  });

  const secondWish = await call(db, 'openid-b', 'wish.create', {
    spaceId,
    title: '不能覆盖成今天第二个行动',
  });
  const blockedWish = await call(db, 'openid-b', 'today.startFromWish', {
    date: '2026-06-17',
    spaceId,
    wishId: secondWish.data.wish._id,
  });
  const blockedCustom = await call(db, 'openid-b', 'today.accept', {
    dailyAction: {
      id: 'custom-2',
      source: 'custom',
      title: '今天第二个自定义行动',
    },
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(blockedWish.ok, false);
  assert.equal(blockedWish.error.code, 'TODAY_ALREADY_STARTED');
  assert.equal(blockedCustom.ok, false);
  assert.equal(blockedCustom.error.code, 'TODAY_ALREADY_STARTED');
});

test('custom today action title is limited to 20 characters at the API boundary', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const rejected = await call(db, 'openid-a', 'today.accept', {
    dailyAction: {
      id: 'custom-too-long',
      source: 'custom',
      title: '这是一个超过二十个字符而且不应该被云端接受的自定义小行动标题',
    },
    date: '2026-06-17',
    spaceId,
  });

  assert.equal(rejected.ok, false);
  assert.equal(rejected.error.code, 'CUSTOM_ACTION_TITLE_TOO_LONG');
});

run();

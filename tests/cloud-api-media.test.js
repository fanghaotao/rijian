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

test('media.register records uploaded fileIDs for a timeline record', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: {
      id: 'action-1',
      source: 'system',
      title: '睡前各说一件今天的小开心',
    },
    date: '2026-06-17',
    note: '先留下这一半。',
    spaceId,
  });

  const registered = await call(db, 'openid-a', 'media.register', {
    media: [
      { fileID: 'cloud://image-1', type: 'image' },
      { fileID: 'cloud://image-2', type: 'image' },
    ],
    recordId: submitted.data.record._id,
    spaceId,
  });

  assert.equal(registered.ok, true);
  assert.equal(registered.data.assets.length, 2);
  assert.equal(registered.data.assets[0].fileID, 'cloud://image-1');
  assert.equal(registered.data.assets[0].recordId, submitted.data.record._id);
  assert.equal(registered.data.assets[0].createdBy, 'openid-a');
});

test('media.register rejects files for a record outside the member space', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const otherSpaceId = await createActiveSpace(db);
  const submitted = await call(db, 'openid-a', 'today.submit', {
    dailyAction: {
      id: 'action-1',
      source: 'system',
      title: '睡前各说一件今天的小开心',
    },
    date: '2026-06-17',
    note: '先留下这一半。',
    spaceId: otherSpaceId,
  });

  const rejected = await call(db, 'openid-a', 'media.register', {
    fileID: 'cloud://image-3',
    recordId: submitted.data.record._id,
    spaceId,
  });

  assert.equal(rejected.ok, false);
  assert.equal(rejected.error.code, 'RECORD_NOT_FOUND');
});

test('media.register requires at least one fileID', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);

  const rejected = await call(db, 'openid-a', 'media.register', {
    media: [],
    spaceId,
  });

  assert.equal(rejected.ok, false);
  assert.equal(rejected.error.code, 'MEDIA_FILE_REQUIRED');
});

run();

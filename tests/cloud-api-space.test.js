const { assert, run, test } = require('./_harness');
const { createMemoryDataAdapter } = require('../cloudfunctions/api/modules/memory-data-adapter');
const { handlers } = require('../cloudfunctions/api/modules/handlers');
const { collections } = require('../cloudfunctions/api/modules/collections');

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

test('user.ensure creates a user once and bootstrap starts unbound', async () => {
  const db = createMemoryDataAdapter();

  const ensured = await call(db, 'openid-a', 'user.ensure');
  assert.equal(ensured.ok, true);
  assert.equal(ensured.data.user.openid, 'openid-a');

  await call(db, 'openid-a', 'user.ensure', { nickName: '小林' });
  const users = await db.where(collections.users, { openid: 'openid-a' });
  assert.equal(users.length, 1);
  assert.equal(users[0].nickName, '小林');

  const bootstrapped = await call(db, 'openid-a', 'user.bootstrap');
  assert.equal(bootstrapped.ok, true);
  assert.equal(bootstrapped.data.status, 'unbound');
  assert.equal(bootstrapped.data.space, null);
  assert.equal(bootstrapped.data.user.nickName, '小林');
});

test('space.create creates a pending space and owner member', async () => {
  const db = createMemoryDataAdapter();

  const created = await call(db, 'openid-a', 'space.create', {
    myName: '小林',
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    note: '这是只属于你们两个人的小空间。',
    partnerName: '阿宁',
  });

  assert.equal(created.ok, true);
  assert.equal(created.data.space.status, 'pending');
  assert.deepEqual(created.data.space.members, ['openid-a']);
  assert.equal(created.data.space.memberNames['openid-a'], '小林');
  assert.equal(created.data.space.pendingPartnerName, '阿宁');

  const user = await db.get(collections.users, 'openid-a');
  assert.equal(user.nickName, '小林');

  const members = await db.where(collections.spaceMembers, {
    openid: 'openid-a',
    spaceId: created.data.space._id,
  });
  assert.equal(members[0].role, 'owner');
});

test('invitation flow activates a two-person private space', async () => {
  const db = createMemoryDataAdapter();
  const created = await call(db, 'openid-a', 'space.create', {
    myName: '小林',
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    partnerName: '阿宁',
  });
  const invitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: created.data.space._id,
  });

  assert.equal(invitation.ok, true);
  assert.equal(invitation.data.invitation.status, 'pending');

  const accepted = await call(db, 'openid-b', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });

  assert.equal(accepted.ok, true);
  assert.equal(accepted.data.space.status, 'active');
  assert.deepEqual(accepted.data.space.members.sort(), ['openid-a', 'openid-b']);
  assert.equal(accepted.data.space.memberNames['openid-a'], '小林');
  assert.equal(accepted.data.space.memberNames['openid-b'], '阿宁');

  const bootstrap = await call(db, 'openid-b', 'user.bootstrap');
  assert.equal(bootstrap.data.status, 'bound');
  assert.equal(bootstrap.data.space._id, created.data.space._id);
  assert.equal(bootstrap.data.user.openid, 'openid-b');
});

test('invitation cannot be accepted by the creator or after acceptance', async () => {
  const db = createMemoryDataAdapter();
  const created = await call(db, 'openid-a', 'space.create', {
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
  });
  const invitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: created.data.space._id,
  });

  const creatorAccept = await call(db, 'openid-a', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });
  assert.equal(creatorAccept.ok, false);
  assert.equal(creatorAccept.error.code, 'INVITE_CREATOR_CANNOT_ACCEPT');

  await call(db, 'openid-b', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });
  const acceptedAgain = await call(db, 'openid-c', 'invitation.accept', {
    code: invitation.data.invitation.code,
  });
  assert.equal(acceptedAgain.ok, false);
  assert.equal(acceptedAgain.error.code, 'INVITE_NOT_PENDING');
});

test('space.close freezes the active space for both members', async () => {
  const db = createMemoryDataAdapter();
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

  const closed = await call(db, 'openid-b', 'space.close', {
    spaceId: created.data.space._id,
  });

  assert.equal(closed.ok, true);
  assert.equal(closed.data.space.status, 'closed');

  const bootstrap = await call(db, 'openid-a', 'user.bootstrap');
  assert.equal(bootstrap.data.status, 'closed');
  assert.equal(bootstrap.data.space._id, created.data.space._id);
});

test('bootstrap prefers a new pending space over an older closed space', async () => {
  const db = createMemoryDataAdapter();
  const oldSpace = await call(db, 'openid-a', 'space.create', {
    names: '旧空间',
  });
  const oldInvitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: oldSpace.data.space._id,
  });
  await call(db, 'openid-b', 'invitation.accept', {
    code: oldInvitation.data.invitation.code,
  });
  await call(db, 'openid-a', 'space.close', {
    spaceId: oldSpace.data.space._id,
  });

  const newSpace = await call(db, 'openid-a', 'space.create', {
    names: '新空间',
  });
  const bootstrap = await call(db, 'openid-a', 'user.bootstrap');

  assert.equal(bootstrap.data.status, 'bound');
  assert.equal(bootstrap.data.space._id, newSpace.data.space._id);
  assert.equal(bootstrap.data.space.status, 'pending');
});

run();

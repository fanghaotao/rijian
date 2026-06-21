const { assert, run, test } = require('./_harness');

function createApp(options) {
  const settings = options || {};
  const calls = [];
  let cloudSession = {
    openid: '',
    space: null,
    status: 'unknown',
  };

  function record(method, payload, result) {
    calls.push({ method, payload });
    if (result instanceof Error) {
      return Promise.reject(result);
    }
    return Promise.resolve(result);
  }

  return {
    calls,
    cloudStore: {
      acceptInvitation(payload) {
        return record('acceptInvitation', payload, settings.acceptResult);
      },
      bootstrap(payload) {
        return record('bootstrap', payload, settings.bootstrapResult);
      },
      createInvitation(payload) {
        return record('createInvitation', payload, settings.invitationResult);
      },
      createSpace(payload) {
        return record('createSpace', payload, settings.spaceResult);
      },
    },
    readCloudSession() {
      return cloudSession;
    },
    setCloudSession(session) {
      cloudSession = session;
      return cloudSession;
    },
  };
}

test('bootstrap stores the returned cloud session', async () => {
  const { createBindingService } = require('../miniprogram/utils/binding-service');
  const app = createApp({
    bootstrapResult: {
      openid: 'openid-a',
      space: null,
      status: 'unbound',
    },
  });
  const service = createBindingService(app);

  const result = await service.bootstrap();

  assert.equal(result.status, 'unbound');
  assert.deepEqual(app.readCloudSession(), result);
});

test('create flow creates space before invitation', async () => {
  const { createBindingService } = require('../miniprogram/utils/binding-service');
  const app = createApp({
    spaceResult: { space: { _id: 'space-1', status: 'pending' } },
    invitationResult: { invitation: { code: 'ABC123', spaceId: 'space-1' } },
  });
  const service = createBindingService(app);

  const result = await service.createSpaceInvitation({
    myName: '小林',
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    note: '这是只属于你们两个人的小空间。',
    partnerName: '阿宁',
  });

  assert.deepEqual(
    app.calls.map((item) => item.method),
    ['createSpace', 'createInvitation'],
  );
  assert.equal(app.calls[0].payload.myName, '小林');
  assert.equal(app.calls[0].payload.partnerName, '阿宁');
  assert.equal(result.invitation.code, 'ABC123');
  assert.equal(app.readCloudSession().space._id, 'space-1');
});

test('invitation failure exposes the pending space id for retry', async () => {
  const { createBindingService } = require('../miniprogram/utils/binding-service');
  const invitationError = new Error('invite failed');
  const app = createApp({
    spaceResult: { space: { _id: 'space-1', status: 'pending' } },
    invitationResult: invitationError,
  });
  const service = createBindingService(app);

  await assert.rejects(
    service.createSpaceInvitation({
      mode: '同城但忙碌',
      names: '小林 和 阿宁',
      note: '这是只属于你们两个人的小空间。',
    }),
    (error) => error === invitationError && error.spaceId === 'space-1',
  );
});

test('invitation retry reuses the already-created pending space', async () => {
  const { createBindingService } = require('../miniprogram/utils/binding-service');
  const app = createApp({
    invitationResult: { invitation: { code: 'ABC123', spaceId: 'space-1' } },
  });
  app.setCloudSession({
    openid: 'openid-a',
    space: { _id: 'space-1', status: 'pending' },
    status: 'bound',
  });
  const service = createBindingService(app);

  await service.createSpaceInvitation({
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    note: '这是只属于你们两个人的小空间。',
    spaceId: 'space-1',
  });

  assert.deepEqual(
    app.calls.map((item) => item.method),
    ['createInvitation'],
  );
});

test('accept invitation stores active space', async () => {
  const { createBindingService } = require('../miniprogram/utils/binding-service');
  const app = createApp({
    acceptResult: { space: { _id: 'space-1', status: 'active' } },
  });
  const service = createBindingService(app);

  await service.acceptInvitation('ABC123');

  assert.equal(app.readCloudSession().status, 'bound');
  assert.equal(app.readCloudSession().space.status, 'active');
});

test('cloud error messages keep invitation failures understandable', () => {
  const { getCloudErrorMessage } = require('../miniprogram/utils/binding-service');

  assert.equal(
    getCloudErrorMessage({ code: 'INVITE_NOT_PENDING' }),
    '这份邀请已经被使用或失效',
  );
  assert.equal(
    getCloudErrorMessage({ message: 'network failed' }),
    'network failed',
  );
});

run();

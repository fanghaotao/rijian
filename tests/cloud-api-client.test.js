const { assert, run, test } = require('./_harness');

test('createCloudApi calls the unified api cloud function and unwraps successful data', async () => {
  const calls = [];
  const wxApi = {
    cloud: {
      callFunction(options) {
        calls.push(options);
        return Promise.resolve({
          result: {
            data: {
              todayState: { status: 'accepted' },
            },
            error: null,
            ok: true,
          },
        });
      },
    },
  };
  const { createCloudApi } = require('../miniprogram/utils/cloud-api');
  const api = createCloudApi(wxApi);

  const data = await api.call('today.accept', {
    spaceId: 'space-1',
  });

  assert.deepEqual(data, {
    todayState: { status: 'accepted' },
  });
  assert.deepEqual(calls[0], {
    data: {
      action: 'today.accept',
      payload: {
        spaceId: 'space-1',
      },
    },
    name: 'api',
  });
});

test('createCloudApi throws cloud function business errors with code and message', async () => {
  const wxApi = {
    cloud: {
      callFunction() {
        return Promise.resolve({
          result: {
            data: null,
            error: {
              code: 'NOT_MEMBER',
              message: '你不在这个小空间里',
            },
            ok: false,
          },
        });
      },
    },
  };
  const { createCloudApi } = require('../miniprogram/utils/cloud-api');
  const api = createCloudApi(wxApi);

  let error = null;
  try {
    await api.call('record.list', { spaceId: 'space-1' });
  } catch (caught) {
    error = caught;
  }

  assert.equal(error.code, 'NOT_MEMBER');
  assert.equal(error.message, '你不在这个小空间里');
});

test('createCloudApi replaces an old cloud function UNKNOWN_ACTION message with a clear deployment hint', async () => {
  const wxApi = {
    cloud: {
      callFunction() {
        return Promise.resolve({
          result: {
            data: null,
            error: {
              code: 'UNKNOWN_ACTION',
              message: '鏈煡鐨勪簯鍑芥暟鎿嶄綔',
            },
            ok: false,
          },
        });
      },
    },
  };
  const { createCloudApi } = require('../miniprogram/utils/cloud-api');
  const api = createCloudApi(wxApi);

  let error = null;
  try {
    await api.call('wish.setWeeklyCandidate', {
      spaceId: 'space-1',
      wishId: 'wish-1',
    });
  } catch (caught) {
    error = caught;
  }

  assert.equal(error.code, 'UNKNOWN_ACTION');
  assert.equal(error.message, '云函数版本较旧，请重新部署 api 后再试');
});

test('initCloud passes env only after it is configured', () => {
  const initCalls = [];
  const wxApi = {
    cloud: {
      init(options) {
        initCalls.push(options);
      },
    },
  };
  const { initCloud } = require('../miniprogram/utils/cloud-api');

  initCloud(wxApi, { env: 'dev-abc' });
  initCloud(wxApi);

  assert.deepEqual(initCalls, [
    {
      env: 'dev-abc',
      traceUser: true,
    },
    {
      traceUser: true,
    },
  ]);
});

run();

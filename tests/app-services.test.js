const { assert, run, test } = require('./_harness');
const { initialState } = require('../miniprogram/data/mock');
const { createMemoryStorage } = require('../miniprogram/utils/store');

function createWxApi() {
  const initCalls = [];
  const callFunctionCalls = [];
  return {
    cloud: {
      callFunction(options) {
        callFunctionCalls.push(options);
        return Promise.resolve({
          result: {
            data: { ok: 'from-cloud' },
            error: null,
            ok: true,
          },
        });
      },
      init(options) {
        initCalls.push(options);
      },
    },
    getStorageSync() {
      return '';
    },
    removeStorageSync() {},
    setStorageSync() {},
    initCalls,
    callFunctionCalls,
  };
}

test('createAppServices keeps local store active when cloud is disabled', () => {
  const { createAppServices } = require('../miniprogram/utils/app-services');
  const wxApi = createWxApi();

  const services = createAppServices(wxApi, {
    cloudConfig: {
      enabled: false,
      env: '',
    },
    seedState: initialState,
    storage: createMemoryStorage(),
  });

  assert.equal(services.cloudEnabled, false);
  assert.equal(services.cloudStore, null);
  assert.equal(wxApi.initCalls.length, 0);
  assert.equal(services.store.readState().todayState, initialState.todayState);
});

test('createAppServices initializes wx.cloud and cloudStore when cloud env is configured', async () => {
  const { createAppServices } = require('../miniprogram/utils/app-services');
  const wxApi = createWxApi();

  const services = createAppServices(wxApi, {
    cloudConfig: {
      enabled: true,
      env: 'dev-abc',
    },
    seedState: initialState,
    storage: createMemoryStorage(),
  });
  const data = await services.cloudStore.bootstrap();

  assert.equal(services.cloudEnabled, true);
  assert.deepEqual(wxApi.initCalls[0], {
    env: 'dev-abc',
    traceUser: true,
  });
  assert.deepEqual(data, { ok: 'from-cloud' });
  assert.equal(wxApi.callFunctionCalls[0].data.action, 'user.bootstrap');
});

test('createAppServices does not enable cloudStore when env is still missing', () => {
  const { createAppServices } = require('../miniprogram/utils/app-services');
  const wxApi = createWxApi();

  const services = createAppServices(wxApi, {
    cloudConfig: {
      enabled: true,
      env: '',
    },
    seedState: initialState,
    storage: createMemoryStorage(),
  });

  assert.equal(services.cloudEnabled, false);
  assert.equal(services.cloudStore, null);
  assert.equal(wxApi.initCalls.length, 0);
});

run();

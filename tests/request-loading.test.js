const { assert, run, test } = require('./_harness');
const {
  createRequestLoading,
} = require('../miniprogram/utils/request-loading');

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function createWxApi() {
  const events = [];
  return {
    events,
    hideLoading() {
      events.push({ type: 'hide' });
    },
    showLoading(options) {
      events.push({ options, type: 'show' });
    },
  };
}

test('fast requests finish without flashing a loading overlay', async () => {
  const wxApi = createWxApi();
  const loading = createRequestLoading(wxApi, {
    delay: 15,
    minVisible: 0,
  });

  const end = loading.start();
  end();
  await wait(25);

  assert.deepEqual(wxApi.events, []);
});

test('slow requests show and hide a masked loading overlay', async () => {
  const wxApi = createWxApi();
  const loading = createRequestLoading(wxApi, {
    delay: 5,
    minVisible: 0,
  });

  const end = loading.start({ title: '上传中' });
  await wait(10);
  end();
  await wait(5);

  assert.deepEqual(wxApi.events, [
    {
      options: {
        mask: true,
        title: '上传中',
      },
      type: 'show',
    },
    { type: 'hide' },
  ]);
});

test('concurrent requests keep loading visible until the last request finishes', async () => {
  const wxApi = createWxApi();
  const loading = createRequestLoading(wxApi, {
    delay: 5,
    minVisible: 0,
  });

  const endFirst = loading.start();
  const endSecond = loading.start();
  await wait(10);
  endFirst();
  await wait(5);
  assert.equal(wxApi.events.filter((event) => event.type === 'hide').length, 0);
  endSecond();
  await wait(5);

  assert.equal(wxApi.events.filter((event) => event.type === 'show').length, 1);
  assert.equal(wxApi.events.filter((event) => event.type === 'hide').length, 1);
});

run();

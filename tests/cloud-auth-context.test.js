const { assert, run, test } = require('./_harness');

test('cloud auth context extracts openid from wx context', () => {
  const { requireOpenid } = require('../cloudfunctions/api/modules/auth-context');

  const result = requireOpenid({
    OPENID: 'user-openid',
  });

  assert.equal(result.openid, 'user-openid');
  assert.equal(result.response, null);
});

test('cloud auth context returns business error when cloud test has no openid', () => {
  const { requireOpenid } = require('../cloudfunctions/api/modules/auth-context');

  const result = requireOpenid({});

  assert.equal(result.openid, '');
  assert.deepEqual(result.response, {
    data: null,
    error: {
      code: 'AUTH_REQUIRED',
      message: '未获取到微信用户身份，请从小程序端调用云函数',
    },
    ok: false,
  });
});

run();

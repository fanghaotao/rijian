const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

test('active cloud session allows private tabs', () => {
  const { getCloudSpaceRedirect } = require('../miniprogram/utils/cloud-session');

  assert.equal(
    getCloudSpaceRedirect({
      status: 'bound',
      space: { _id: 'space-1', status: 'active' },
    }),
    '',
  );
});

test('pending cloud space redirects to waiting', () => {
  const { getCloudSpaceRedirect } = require('../miniprogram/utils/cloud-session');

  assert.equal(
    getCloudSpaceRedirect({
      status: 'bound',
      space: { _id: 'space-1', status: 'pending' },
    }),
    '/pages/waiting/index?spaceId=space-1',
  );
});

test('unbound and closed cloud sessions redirect explicitly', () => {
  const { getCloudSpaceRedirect } = require('../miniprogram/utils/cloud-session');

  assert.equal(
    getCloudSpaceRedirect({ status: 'unbound', space: null }),
    '/pages/welcome/index',
  );
  assert.equal(
    getCloudSpaceRedirect({
      status: 'closed',
      space: { _id: 'space-1', status: 'closed' },
    }),
    '/pages/removed-space/index',
  );
});

test('unknown session has no cloud redirect', () => {
  const {
    createUnknownCloudSession,
    getCloudSpaceRedirect,
    normalizeCloudSession,
  } = require('../miniprogram/utils/cloud-session');

  assert.deepEqual(createUnknownCloudSession(), {
    openid: '',
    space: null,
    status: 'unknown',
  });
  assert.deepEqual(normalizeCloudSession(), createUnknownCloudSession());
  assert.equal(getCloudSpaceRedirect(createUnknownCloudSession()), null);
});

test('normalized cloud session keeps the bootstrapped user profile', () => {
  const { normalizeCloudSession } = require('../miniprogram/utils/cloud-session');

  assert.deepEqual(
    normalizeCloudSession({
      openid: 'openid-a',
      space: null,
      status: 'unbound',
      user: {
        nickName: '小林',
        openid: 'openid-a',
      },
    }).user,
    {
      nickName: '小林',
      openid: 'openid-a',
    },
  );
});

test('private-space guard reads cloud session before local state', () => {
  const guardPath = path.join(__dirname, '..', 'miniprogram', 'utils', 'guards.js');
  const source = fs.readFileSync(guardPath, 'utf8');

  assert.equal(source.includes('readCloudSession'), true);
  assert.equal(source.includes('getCloudSpaceRedirect'), true);
  assert.ok(source.indexOf('readCloudSession') < source.indexOf('readState'));
});

run();

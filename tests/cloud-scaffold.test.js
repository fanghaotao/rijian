const fs = require('node:fs');
const path = require('node:path');
const { assert, run, test } = require('./_harness');

const repoRoot = path.join(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function readJson(relativePath) {
  return JSON.parse(read(relativePath));
}

function expectFile(relativePath) {
  assert.equal(fs.existsSync(path.join(repoRoot, relativePath)), true, `${relativePath} should exist`);
}

test('project config declares the confirmed app id and cloud function root', () => {
  const config = readJson('project.config.json');
  const miniprogramConfig = readJson('miniprogram/project.config.json');

  assert.equal(config.cloudfunctionRoot, 'cloudfunctions/');
  assert.equal(config.miniprogramRoot, 'miniprogram/');
  assert.equal(config.appid, 'wx128ae439d082d60a');
  assert.equal(miniprogramConfig.appid, 'wx128ae439d082d60a');
});

test('miniprogram cloud config points to the confirmed cloud environment', () => {
  const { cloudConfig } = require('../miniprogram/config/cloud');

  assert.deepEqual(cloudConfig, {
    enabled: true,
    env: 'cloud1-d7g5ci6sybc6a9fbf',
  });
});

test('api cloud function scaffold exists with wx-server-sdk and dynamic env', () => {
  expectFile('cloudfunctions/api/index.js');
  expectFile('cloudfunctions/api/package.json');
  expectFile('cloudfunctions/api/config.json');

  const packageJson = readJson('cloudfunctions/api/package.json');
  assert.equal(packageJson.dependencies['wx-server-sdk'], 'latest');

  const index = read('cloudfunctions/api/index.js');
  assert.equal(index.includes('cloud.DYNAMIC_CURRENT_ENV'), true);
  assert.equal(index.includes('cloud.getWXContext()'), true);
  assert.equal(index.includes('createCloudDataAdapter'), true);
  assert.equal(index.includes('handlers[action]'), true);
  assert.equal(index.includes('runScheduledNotifications'), true);
  const functionConfig = readJson('cloudfunctions/api/config.json');
  assert.deepEqual(functionConfig.permissions.openapi, [
    'subscribeMessage.getCategory',
    'subscribeMessage.getPubTemplateKeyWordsById',
    'subscribeMessage.getPubTemplateTitleList',
    'subscribeMessage.getTemplateList',
    'subscribeMessage.send',
  ]);
  assert.equal(functionConfig.triggers[0].type, 'timer');
  assert.equal(functionConfig.triggers[0].config, '0 */5 * * * * *');
});

test('api deploy build flattens modules for the current WeChat CLI packer', () => {
  const deployScript = read('scripts/prepare-api-deploy.js');

  assert.match(deployScript, /_tmp-cloud-deploy/);
  assert.match(deployScript, /assertInsideWorkspace\(outputRoot\)/);
  assert.match(deployScript, /fs\.rmSync\(outputRoot/);
  assert.match(deployScript, /source\.replace\(\/\\\.\\\/modules\\\/\//);
  assert.match(deployScript, /entry\.isFile\(\)/);
  assert.match(deployScript, /copyFile\(path\.join\(sourceRoot, 'config\.json'\)/);
});

test('cloud function modules define response helpers, collections, and action handlers', () => {
  expectFile('cloudfunctions/api/modules/response.js');
  expectFile('cloudfunctions/api/modules/collections.js');
  expectFile('cloudfunctions/api/modules/handlers.js');

  const response = require('../cloudfunctions/api/modules/response');
  assert.deepEqual(response.ok({ id: 1 }), {
    data: { id: 1 },
    error: null,
    ok: true,
  });
  assert.deepEqual(response.fail('NO_SPACE', '没有可用的小空间'), {
    data: null,
    error: {
      code: 'NO_SPACE',
      message: '没有可用的小空间',
    },
    ok: false,
  });

  const { collections } = require('../cloudfunctions/api/modules/collections');
  assert.deepEqual(Object.keys(collections), [
    'auditLogs',
    'importantDays',
    'invitations',
    'mediaAssets',
    'notificationDeliveries',
    'notificationSubscriptions',
    'reminderSettings',
    'spaceMembers',
    'spaces',
    'timelineRecords',
    'todayStates',
    'users',
    'wishes',
  ]);

  const { handlers } = require('../cloudfunctions/api/modules/handlers');
  for (const action of [
    'user.bootstrap',
    'space.create',
    'invitation.accept',
    'today.submit',
    'today.respond',
    'wish.create',
    'wish.setWeeklyCandidate',
    'wish.react',
    'wish.addSupplement',
    'record.list',
    'record.manageOwnContent',
    'importantDay.upsert',
    'notification.status',
    'notification.publicTemplateKeywords',
    'notification.publicTemplates',
    'notification.platformTemplates',
    'notification.recordSubscription',
  ]) {
    assert.equal(typeof handlers[action], 'function', `${action} should have a handler`);
  }
});

run();

const { assert, run, test } = require('./_harness');

function createApp(options) {
  const calls = [];
  const settings = options || {};
  return {
    calls,
    cloudSession: {
      openid: 'openid-a',
      space: { _id: 'space-1', status: 'active' },
      status: 'bound',
    },
    cloudStore: new Proxy(
      {},
      {
        get(target, method) {
          return async (payload) => {
            calls.push({ method, payload });
            return settings[method];
          };
        },
      },
    ),
    readCloudSession() {
      return this.cloudSession;
    },
    setCloudSession(session) {
      this.cloudSession = session;
    },
  };
}

test('cloud documents normalize ids and media preview values', () => {
  const { normalizeDocument, normalizeRecord } = require('../miniprogram/utils/cloud-docs');

  assert.deepEqual(
    normalizeDocument({
      _id: 'record-1',
      media: [{ fileID: 'cloud://image-1', type: 'image' }],
    }),
    {
      _id: 'record-1',
      id: 'record-1',
      media: [
        {
          fileID: 'cloud://image-1',
          previewUrl: 'cloud://image-1',
          type: 'image',
        },
      ],
    },
  );
  assert.deepEqual(
    normalizeRecord(
      {
        _id: 'record-2',
        title: '今天的小事',
        traces: [
          { text: '我的一半', userId: 'openid-a' },
          { text: 'TA 的一半', userId: 'openid-b' },
        ],
      },
      'openid-a',
    ).traces.map((trace) => trace.userId),
    ['me', 'partner'],
  );
  assert.equal(
    normalizeRecord(
      {
        _id: 'record-partner-trace',
        createdBy: 'openid-b',
        status: 'pending_partner',
        traces: [
          { text: 'TA 先留下的这一半', userId: 'openid-b' },
        ],
      },
      'openid-a',
    ).partnerTrace.text,
    'TA 先留下的这一半',
  );
  assert.equal(
    normalizeRecord(
      {
        _id: 'record-archived',
        createdBy: 'openid-b',
        status: 'archived',
      },
      'openid-a',
    ).canRespond,
    true,
  );
  assert.equal(
    normalizeRecord(
      {
        _id: 'record-archived-own',
        createdBy: 'openid-a',
        status: 'archived',
      },
      'openid-a',
    ).canRespond,
    false,
  );
});

test('today service combines today state and records with pending ownership', async () => {
  const { createTodayService } = require('../miniprogram/utils/today-service');
  const app = createApp({
    getToday: {
      todayState: {
        dailyAction: { id: 'action-1', title: '今天的小事' },
        status: 'waiting_partner',
      },
    },
    listRecords: {
      records: [
        {
          _id: 'record-me',
          createdBy: 'openid-a',
          date: '2026-06-18',
          status: 'pending_partner',
          title: '我留下的',
        },
        {
          _id: 'record-partner',
          createdBy: 'openid-b',
          date: '2026-06-18',
          status: 'pending_partner',
          title: 'TA 留下的',
        },
      ],
    },
  });

  const result = await createTodayService(app, {}).load();

  assert.equal(result.pendingRecord.id, 'record-partner');
  assert.equal(result.waitingRecord.id, 'record-me');
  assert.equal(result.todayState, 'waiting_partner');
  assert.deepEqual(
    app.calls.map((call) => call.method),
    ['getToday', 'listRecords'],
  );
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
});

test('wish and space services automatically include the current space id', async () => {
  const { createWishService } = require('../miniprogram/utils/wish-service');
  const { createSpaceService } = require('../miniprogram/utils/space-service');
  const app = createApp({
    createWish: { wish: { _id: 'wish-1', title: '一起散步' } },
    listImportantDays: { importantDays: [] },
  });

  const wish = await createWishService(app).create({ title: '一起散步' });
  await createSpaceService(app).listImportantDays();

  assert.equal(wish.id, 'wish-1');
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
  assert.equal(app.calls[1].payload.spaceId, 'space-1');
});

test('anniversary service exposes wall detail featured and archive operations', async () => {
  const {
    createAnniversaryService,
    findAnniversaryPlan,
  } = require('../miniprogram/utils/anniversary-service');
  const app = createApp({
    archiveAnniversary: { anniversary: { _id: 'anniversary-1', isArchived: true } },
    getAnniversary: {
      anniversary: {
        _id: 'anniversary-1',
        coverFileID: 'cloud://cover',
        memories: [{ _id: 'record-1', createdBy: 'openid-a' }],
      },
      plans: [{ _id: 'wish-1' }],
    },
    listAnniversaries: {
      anniversaries: [{ _id: 'anniversary-1' }],
      homeAnniversary: { _id: 'anniversary-1' },
    },
    setFeaturedAnniversary: {
      anniversary: { _id: 'anniversary-1', isFeatured: true },
    },
    upsertAnniversary: {
      anniversary: { _id: 'anniversary-1', title: '在一起' },
    },
  });
  const service = createAnniversaryService(app, {});

  const wall = await service.list();
  const detail = await service.get('anniversary-1');
  await service.upsert({ title: '在一起' });
  await service.setFeatured('anniversary-1', true);
  await service.archive('anniversary-1');

  assert.equal(wall.homeAnniversary.id, 'anniversary-1');
  assert.equal(detail.anniversary.coverPreviewUrl, 'cloud://cover');
  assert.equal(detail.anniversary.memories[0].id, 'record-1');
  assert.equal(detail.plans[0].id, 'wish-1');
  assert.equal(
    findAnniversaryPlan(
      [
        { id: 'done-plan', anniversaryYear: '2026', status: 'done' },
        { id: 'paused-plan', anniversaryYear: '2025', status: 'paused' },
      ],
      '2026',
    ).id,
    'done-plan',
  );
  assert.deepEqual(
    app.calls.map((call) => call.method),
    [
      'listAnniversaries',
      'getAnniversary',
      'upsertAnniversary',
      'setFeaturedAnniversary',
      'archiveAnniversary',
    ],
  );
  assert.equal(app.calls.every((call) => call.payload.spaceId === 'space-1'), true);
});

test('notification service requests configured templates and records decisions', async () => {
  const { createNotificationService } = require('../miniprogram/utils/notification-service');
  const app = createApp({
    getNotificationStatus: {
      configuredTypes: ['daily_action', 'anniversary'],
      subscriptions: [],
      templates: [
        { configured: true, id: 'template-daily', type: 'daily_action' },
        { configured: true, id: 'template-anniversary', type: 'anniversary' },
      ],
    },
    recordNotificationSubscription: {
      subscriptions: [],
    },
  });
  const requests = [];
  const wxApi = {
    requestSubscribeMessage(options) {
      requests.push(options.tmplIds);
      options.success({
        'template-anniversary': 'reject',
        'template-daily': 'accept',
        errMsg: 'requestSubscribeMessage:ok',
      });
    },
  };
  const service = createNotificationService(app, wxApi);
  await service.getStatus();
  const result = await service.request(['daily_action', 'anniversary']);

  assert.deepEqual(requests[0], ['template-daily', 'template-anniversary']);
  assert.deepEqual(result.acceptedTypes, ['daily_action']);
  assert.deepEqual(
    app.calls.map((call) => call.method),
    ['getNotificationStatus', 'recordNotificationSubscription'],
  );
  assert.equal(app.calls[1].payload.decisions['template-daily'], 'accept');
  assert.equal(app.calls[1].payload.decisions['template-anniversary'], 'reject');
});

test('notification service can inspect templates already selected in WeChat', async () => {
  const { createNotificationService } = require('../miniprogram/utils/notification-service');
  const app = createApp({
    listPlatformNotificationTemplates: {
      templates: [{ id: 'template-existing', title: '日程提醒' }],
    },
  });

  const templates = await createNotificationService(app, {}).listPlatformTemplates();

  assert.equal(templates[0].id, 'template-existing');
  assert.equal(app.calls[0].method, 'listPlatformNotificationTemplates');
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
});

test('notification service requests a shared WeChat template only once', async () => {
  const { createNotificationService } = require('../miniprogram/utils/notification-service');
  const app = createApp({
    getNotificationStatus: {
      configuredTypes: ['daily_action', 'anniversary'],
      subscriptions: [],
      templates: [
        { configured: true, id: 'template-shared', type: 'daily_action' },
        { configured: true, id: 'template-shared', type: 'anniversary' },
      ],
    },
    recordNotificationSubscription: {
      subscriptions: [],
    },
  });
  const requests = [];
  const wxApi = {
    requestSubscribeMessage(options) {
      requests.push(options.tmplIds);
      options.success({
        'template-shared': 'accept',
        errMsg: 'requestSubscribeMessage:ok',
      });
    },
  };
  const service = createNotificationService(app, wxApi);
  await service.getStatus();
  const result = await service.request(['daily_action', 'anniversary']);

  assert.deepEqual(requests[0], ['template-shared']);
  assert.deepEqual(result.acceptedTypes, ['daily_action', 'anniversary']);
  assert.deepEqual(app.calls[1].payload.decisions, {
    'template-shared': 'accept',
  });
});

test('notification request never performs a cloud fetch inside an unprepared user click', async () => {
  const { createNotificationService } = require('../miniprogram/utils/notification-service');
  const app = createApp({
    getNotificationStatus: {
      configuredTypes: ['daily_action'],
      subscriptions: [],
      templates: [{ configured: true, id: 'template-daily', type: 'daily_action' }],
    },
  });
  let requested = false;
  const service = createNotificationService(app, {
    requestSubscribeMessage() {
      requested = true;
    },
  });

  const result = await service.request(['daily_action']);

  assert.equal(result.prepared, false);
  assert.equal(requested, false);
  assert.deepEqual(app.calls, []);
});

test('wish service persists weekly candidates, fixed reactions, and supplements', async () => {
  const { createWishService } = require('../miniprogram/utils/wish-service');
  const app = createApp({
    addWishSupplement: {
      wish: { _id: 'wish-1', supplements: [{ kind: 'place', value: '河边' }] },
    },
    reactToWish: {
      wish: { _id: 'wish-1', reactions: [{ text: '这个不错' }] },
    },
    setWishWeeklyCandidate: {
      wish: { _id: 'wish-1', isWeeklyCandidate: true },
    },
  });
  const service = createWishService(app);

  await service.setWeeklyCandidate('wish-1', true);
  await service.react('wish-1', '这个不错');
  await service.addSupplement('wish-1', {
    kind: 'place',
    value: '河边',
  });

  assert.deepEqual(
    app.calls.map((call) => call.method),
    ['setWishWeeklyCandidate', 'reactToWish', 'addWishSupplement'],
  );
  assert.equal(app.calls[0].payload.isWeeklyCandidate, true);
  assert.equal(app.calls[1].payload.reaction, '这个不错');
  assert.equal(app.calls[2].payload.kind, 'place');
  assert.equal(app.calls.every((call) => call.payload.spaceId === 'space-1'), true);
});

test('wish service returns the linked record when a wish is completed', async () => {
  const { createWishService } = require('../miniprogram/utils/wish-service');
  const app = createApp({
    updateWishStatus: {
      record: {
        _id: 'record-wish-1',
        status: 'completed_together',
        wishId: 'wish-1',
      },
      wish: {
        _id: 'wish-1',
        completedRecordId: 'record-wish-1',
        status: 'done',
      },
    },
  });

  const result = await createWishService(app).complete('wish-1');

  assert.equal(result.wish.id, 'wish-1');
  assert.equal(result.record.id, 'record-wish-1');
  assert.equal(app.calls[0].payload.status, 'done');
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
});

test('timeline service only exposes partner-created pending records for response', async () => {
  const { createTimelineService } = require('../miniprogram/utils/timeline-service');
  const app = createApp({
    listRecords: {
      records: [
        { _id: 'mine', createdBy: 'openid-a', status: 'pending_partner' },
        { _id: 'theirs', createdBy: 'openid-b', status: 'pending_partner' },
      ],
    },
  });

  const result = await createTimelineService(app).list();

  assert.equal(result.pendingRecord.id, 'theirs');
  assert.equal(result.records.length, 2);
});

test('timeline service manages only the current member content through the record API', async () => {
  const { createTimelineService } = require('../miniprogram/utils/timeline-service');
  const app = createApp({
    manageRecordOwnContent: {
      record: {
        _id: 'record-1',
        moods: [{ userId: 'openid-a', value: '开心' }],
        status: 'responded',
      },
    },
  });
  const service = createTimelineService(app);

  const record = await service.manageOwnContent('record-1', {
    contentId: 'trace-1',
    contentType: 'trace',
    operation: 'update',
    value: '新的文字',
  });

  assert.equal(record.id, 'record-1');
  assert.equal(app.calls[0].method, 'manageRecordOwnContent');
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
  assert.equal(app.calls[0].payload.contentType, 'trace');
  assert.equal(app.calls[0].payload.operation, 'update');
});

test('today service sends the selected response type to the cloud store', async () => {
  const { createTodayService } = require('../miniprogram/utils/today-service');
  const app = createApp({
    respondToday: {
      record: { _id: 'record-1', status: 'completed_together' },
      todayState: { _id: 'space-1_2026-06-18', status: 'saved' },
    },
  });

  const result = await createTodayService(app, {}).respond('record-1', {
    media: [],
    mood: '开心',
    responseText: '我也完成了',
    responseType: 'completed',
  });

  assert.equal(app.calls[0].payload.responseType, 'completed');
  assert.equal(result.record.status, 'completed_together');
});

test('today service starts an anniversary memory action', async () => {
  const { createTodayService } = require('../miniprogram/utils/today-service');
  const app = createApp({
    startTodayFromAnniversary: {
      anniversary: { _id: 'anniversary-1' },
      todayState: {
        _id: 'space-1_today',
        dailyAction: {
          anniversaryId: 'anniversary-1',
          source: 'anniversary',
        },
        status: 'accepted',
      },
    },
  });

  const result = await createTodayService(app, {}).startFromAnniversary(
    'anniversary-1',
    { anniversaryYear: '2025' },
  );

  assert.equal(result.todayState.dailyAction.anniversaryId, 'anniversary-1');
  assert.equal(app.calls[0].method, 'startTodayFromAnniversary');
  assert.equal(app.calls[0].payload.spaceId, 'space-1');
  assert.equal(app.calls[0].payload.anniversaryYear, '2025');
});

test('today service chooses and changes recommendations within the current space mode', async () => {
  const { createTodayService } = require('../miniprogram/utils/today-service');
  const app = createApp({
    changeToday: {
      todayState: { _id: 'space-1_today', status: 'idle' },
    },
    getToday: {
      todayState: {
        date: '2026-06-19',
        dailyAction: null,
        status: 'idle',
      },
    },
    listRecords: {
      records: [],
    },
  });
  app.cloudSession.space.mode = '半异地';
  const service = createTodayService(app, {});
  const { selectDailyRecommendation } = require('../miniprogram/utils/action-recommender');

  const loaded = await service.load();
  const current = loaded.dailyAction;
  await service.change(current);
  const changeCall = app.calls.find((call) => call.method === 'changeToday');

  assert.equal(
    current.id,
    selectDailyRecommendation({
      date: '2026-06-19',
      mode: app.cloudSession.space.mode,
    }).id,
  );
  assert.ok(['半异地', '都适合'].includes(current.scene));
  assert.ok(['半异地', '都适合'].includes(changeCall.payload.dailyAction.scene));
  assert.notEqual(changeCall.payload.dailyAction.id, current.id);
});

run();

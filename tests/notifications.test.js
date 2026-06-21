const { assert, run, test } = require('./_harness');
const { createMemoryDataAdapter } = require('../cloudfunctions/api/modules/memory-data-adapter');
const { handlers } = require('../cloudfunctions/api/modules/handlers');
const { collections } = require('../cloudfunctions/api/modules/collections');
const {
  buildTemplateData,
  sendNotification,
} = require('../cloudfunctions/api/modules/notifications');
const {
  isReminderWindow,
  runScheduledNotifications,
} = require('../cloudfunctions/api/modules/notification-scheduler');
const {
  createNotificationConfig,
} = require('../cloudfunctions/api/modules/notification-config');

function createContext(openid, db, payload, cloud) {
  return {
    cloud,
    db,
    openid,
    payload: payload || {},
    wxContext: {
      OPENID: openid,
    },
  };
}

async function call(db, openid, action, payload, cloud) {
  return handlers[action](createContext(openid, db, payload, cloud));
}

async function createActiveSpace(db) {
  const created = await call(db, 'openid-a', 'space.create', {
    myName: '小林',
    partnerName: '阿宁',
  });
  const invitation = await call(db, 'openid-a', 'invitation.create', {
    spaceId: created.data.space._id,
  });
  await call(db, 'openid-b', 'invitation.accept', {
    code: invitation.data.invitation.code,
    nickName: '阿宁',
  });
  return created.data.space._id;
}

function withTemplateConfig(callback) {
  const previousTemplates = process.env.NOTIFICATION_TEMPLATES_JSON;
  const previousState = process.env.NOTIFICATION_MINIPROGRAM_STATE;
  process.env.NOTIFICATION_TEMPLATES_JSON = JSON.stringify({
    anniversary: {
      fields: { date: 'date2', note: 'thing3', title: 'thing1' },
      id: 'template-anniversary',
    },
    daily_action: {
      fields: { note: 'thing3', time: 'time2', title: 'thing1' },
      id: 'template-daily',
    },
    partner_joined: {
      fields: { name: 'name2', note: 'thing3', title: 'thing1' },
      id: 'template-partner',
    },
    pending_response: {
      fields: { note: 'thing4', sender: 'name2', time: 'time3', title: 'thing1' },
      id: 'template-pending',
    },
    response_received: {
      fields: { note: 'thing4', responder: 'name2', time: 'time3', title: 'thing1' },
      id: 'template-response',
    },
  });
  process.env.NOTIFICATION_MINIPROGRAM_STATE = 'trial';
  return Promise.resolve()
    .then(callback)
    .finally(() => {
      if (previousTemplates === undefined) {
        delete process.env.NOTIFICATION_TEMPLATES_JSON;
      } else {
        process.env.NOTIFICATION_TEMPLATES_JSON = previousTemplates;
      }
      if (previousState === undefined) {
        delete process.env.NOTIFICATION_MINIPROGRAM_STATE;
      } else {
        process.env.NOTIFICATION_MINIPROGRAM_STATE = previousState;
      }
    });
}

test('notification config is environment-driven and template data follows keyword limits', async () => {
  await withTemplateConfig(() => {
    const config = createNotificationConfig(process.env);
    const data = buildTemplateData(config.types.pending_response, {
      note: '打开小空间看看对方留下的内容，这段文字会被限制到二十个字符以内。',
      sender: '一个非常非常长的称呼',
      time: '21:30',
      title: '睡前各说一件今天的小开心',
    });

    assert.equal(config.miniprogramState, 'trial');
    assert.equal(config.types.pending_response.id, 'template-pending');
    assert.equal(config.types.pending_response.ready, true);
    assert.equal(Array.from(data.thing1.value).length <= 20, true);
    assert.equal(Array.from(data.name2.value).length <= 10, true);
    assert.equal(data.time3.value, '21:30');
  });
});

test('project notification defaults map the four selected WeChat templates', () => {
  const config = createNotificationConfig({});

  assert.equal(config.miniprogramState, 'trial');
  assert.equal(
    config.types.daily_action.id,
    'lzT-6jZi9uJiUZp2yanO4o_bzP0L-eeXxCJdiO5NYUM',
  );
  assert.equal(
    config.types.pending_response.id,
    config.types.daily_action.id,
  );
  assert.deepEqual(config.types.anniversary.fields, {
    date: 'time5',
    note: 'thing2',
    title: 'thing4',
  });
  assert.deepEqual(config.types.response_received.fields, {
    note: 'thing5',
    responder: 'name3',
    time: 'time4',
    title: 'thing1',
  });
  assert.equal(
    Object.values(config.types).every((template) => template.ready),
    true,
  );
});

test('reminder window starts at the configured minute and supports midnight rollover', () => {
  assert.equal(isReminderWindow('21:32', { hour: 21, minute: 30 }), false);
  assert.equal(isReminderWindow('21:32', { hour: 21, minute: 35 }), true);
  assert.equal(isReminderWindow('23:58', { hour: 0, minute: 0 }), true);
  assert.equal(isReminderWindow('23:58', { hour: 0, minute: 3 }), false);
});

test('recorded subscription is consumed after one successful cloud send', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    const sent = [];
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send(payload) {
            sent.push(payload);
            return { errCode: 0, errMsg: 'openapi.subscribeMessage.send:ok' };
          },
        },
      },
    };

    const recorded = await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-response': 'accept' },
      spaceId,
    });
    assert.equal(recorded.ok, true);
    assert.equal(recorded.data.subscriptions[0].remainingCount, 1);
    const reminderSettings = await db.get(
      collections.reminderSettings,
      `${spaceId}_openid-a`,
    );
    assert.equal(reminderSettings.reminderTime, '21:30');

    const result = await sendNotification(
      { cloud, db },
      {
        dedupeKey: 'response:record-1',
        page: 'pages/timeline-detail/index?id=record-1',
        recipientOpenid: 'openid-a',
        sourceId: 'record-1',
        spaceId,
        type: 'response_received',
        values: {
          note: '打开小空间看看。',
          responder: '阿宁',
          time: '21:30',
          title: '一起散步',
        },
      },
    );

    assert.equal(result.sent, true);
    assert.equal(sent[0].templateId, 'template-response');
    assert.equal(sent[0].miniprogramState, 'trial');
    const subscription = await db.get(
      collections.notificationSubscriptions,
      recorded.data.subscriptions[0]._id,
    );
    assert.equal(subscription.remainingCount, 0);

    const duplicate = await sendNotification(
      { cloud, db },
      {
        dedupeKey: 'response:record-1',
        page: 'pages/timeline-detail/index?id=record-1',
        recipientOpenid: 'openid-a',
        sourceId: 'record-1',
        spaceId,
        type: 'response_received',
        values: { title: '一起散步' },
      },
    );
    assert.equal(duplicate.sent, false);
    assert.equal(sent.length, 1);
  });
});

test('shared templates are supported while fieldless configuration stays disabled', () => {
  const config = createNotificationConfig({
    NOTIFICATION_TEMPLATES_JSON: JSON.stringify({
      anniversary: {
        fields: { title: 'thing1' },
        id: 'same-template',
      },
      daily_action: {
        fields: { title: 'thing1' },
        id: 'same-template',
      },
      pending_response: {
        fields: {},
        id: 'fieldless-template',
      },
    }),
  });

  assert.equal(config.types.anniversary.ready, true);
  assert.equal(config.types.daily_action.ready, true);
  assert.equal(config.types.pending_response.ready, false);
});

test('shared template grant is visible to every mapped notification type', async () => {
  const previousTemplates = process.env.NOTIFICATION_TEMPLATES_JSON;
  process.env.NOTIFICATION_TEMPLATES_JSON = JSON.stringify({
    anniversary: {
      fields: { title: 'thing1' },
      id: 'template-shared',
    },
    daily_action: {
      fields: { title: 'thing1' },
      id: 'template-shared',
    },
  });
  try {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-shared': 'accept' },
      spaceId,
    });
    const status = await call(db, 'openid-a', 'notification.status', { spaceId });
    const anniversary = status.data.subscriptions.find(
      (item) => item.type === 'anniversary',
    );
    const daily = status.data.subscriptions.find(
      (item) => item.type === 'daily_action',
    );

    assert.equal(anniversary.remainingCount, 1);
    assert.equal(daily.remainingCount, 1);
    assert.equal(anniversary.templateId, daily.templateId);
  } finally {
    if (previousTemplates === undefined) {
      delete process.env.NOTIFICATION_TEMPLATES_JSON;
    } else {
      process.env.NOTIFICATION_TEMPLATES_JSON = previousTemplates;
    }
  }
});

test('scheduler sends only the highest-priority due notification and deduplicates it', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-b', 'reminder.update', {
      anniversaryReminderEnabled: true,
      pendingReminderEnabled: true,
      reminderTime: '21:30',
      spaceId,
      todayReminderEnabled: true,
    });
    await call(db, 'openid-b', 'notification.recordSubscription', {
      decisions: {
        'template-daily': 'accept',
        'template-pending': 'accept',
      },
      spaceId,
    });
    await db.set(collections.timelineRecords, 'record-pending', {
      _id: 'record-pending',
      createdAt: '2026-06-19T12:00:00.000Z',
      createdBy: 'openid-a',
      spaceId,
      status: 'pending_partner',
      title: '睡前说一件小开心',
    });
    const sent = [];
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send(payload) {
            sent.push(payload);
            return { errCode: 0 };
          },
        },
      },
    };

    const first = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T13:31:00.000Z',
    );
    const second = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T13:32:00.000Z',
    );

    assert.equal(first.due, 1);
    assert.equal(first.results[0].result.sent, true);
    assert.equal(sent[0].templateId, 'template-pending');
    assert.equal(sent[0].page, 'pages/respond/index?id=record-pending');
    assert.equal(sent[0].data.thing4.value.includes('小林'), true);
    assert.equal(second.results[0].result.reason, 'duplicate');
    assert.equal(sent.length, 1);
  });
});

test('pending response reminder is sent only once for the same unresolved record across days', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-b', 'reminder.update', {
      anniversaryReminderEnabled: false,
      pendingReminderEnabled: true,
      reminderTime: '21:30',
      spaceId,
      todayReminderEnabled: false,
    });
    await call(db, 'openid-b', 'notification.recordSubscription', {
      decisions: { 'template-pending': 'accept' },
      spaceId,
    });
    await call(db, 'openid-b', 'notification.recordSubscription', {
      decisions: { 'template-pending': 'accept' },
      spaceId,
    });
    await db.set(collections.timelineRecords, 'record-pending-once', {
      _id: 'record-pending-once',
      createdAt: '2026-06-19T12:00:00.000Z',
      createdBy: 'openid-a',
      spaceId,
      status: 'pending_partner',
      title: '睡前说一件小开心',
    });
    const sent = [];
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send(payload) {
            sent.push(payload);
            return { errCode: 0 };
          },
        },
      },
    };

    const first = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T13:31:00.000Z',
    );
    const nextDay = await runScheduledNotifications(
      { cloud, db },
      '2026-06-20T13:31:00.000Z',
    );

    assert.equal(first.results[0].result.sent, true);
    assert.equal(nextDay.results[0].result.reason, 'duplicate');
    assert.equal(sent.length, 1);
  });
});

test('notification status returns configured templates and remaining grants', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-anniversary': 'accept' },
      spaceId,
    });

    const status = await call(db, 'openid-a', 'notification.status', { spaceId });

    assert.equal(status.ok, true);
    assert.equal(status.data.configuredTypes.includes('anniversary'), true);
    assert.equal(
      status.data.subscriptions.find((item) => item.type === 'anniversary').remainingCount,
      1,
    );
  });
});

test('platform template discovery returns selected WeChat templates', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const cloud = {
    openapi: {
      subscribeMessage: {
        async getTemplateList() {
          return {
            data: [
              {
                content: '提醒事项:{{thing1.DATA}}\n提醒时间:{{time2.DATA}}',
                example: '提醒事项:一起散步\n提醒时间:21:30',
                priTmplId: 'template-existing',
                title: '日程提醒',
                type: 2,
              },
            ],
          };
        },
      },
    },
  };

  const result = await call(
    db,
    'openid-a',
    'notification.platformTemplates',
    { spaceId },
    cloud,
  );

  assert.equal(result.ok, true);
  assert.deepEqual(result.data.templates, [
    {
      content: '提醒事项:{{thing1.DATA}}\n提醒时间:{{time2.DATA}}',
      example: '提醒事项:一起散步\n提醒时间:21:30',
      id: 'template-existing',
      title: '日程提醒',
      type: 2,
    },
  ]);
});

test('public template discovery returns account categories, titles, and keyword definitions', async () => {
  const db = createMemoryDataAdapter();
  const spaceId = await createActiveSpace(db);
  const cloud = {
    openapi: {
      subscribeMessage: {
        async getCategory() {
          return {
            data: [
              { id: 1, name: '工具' },
              { id: 2, name: '社交' },
            ],
          };
        },
        async getPubTemplateKeyWordsById(payload) {
          assert.deepEqual(payload, { tid: '401' });
          return {
            count: 3,
            data: [
              { example: '一起散步', kid: 1, name: '提醒事项', rule: 'thing' },
              { example: '21:30', kid: 2, name: '提醒时间', rule: 'time' },
              { example: '今晚见', kid: 3, name: '温馨提示', rule: 'thing' },
            ],
          };
        },
        async getPubTemplateTitleList(payload) {
          assert.deepEqual(payload, {
            ids: '1,2',
            limit: 30,
            start: 0,
          });
          return {
            count: 1,
            data: [
              { categoryId: 2, tid: 401, title: '日程提醒', type: 2 },
            ],
          };
        },
      },
    },
  };

  const templates = await call(
    db,
    'openid-a',
    'notification.publicTemplates',
    { spaceId },
    cloud,
  );
  const keywords = await call(
    db,
    'openid-a',
    'notification.publicTemplateKeywords',
    { spaceId, tid: '401' },
    cloud,
  );

  assert.equal(templates.ok, true);
  assert.deepEqual(templates.data.categories, [
    { id: 1, name: '工具' },
    { id: 2, name: '社交' },
  ]);
  assert.deepEqual(templates.data.templates, [
    { categoryId: 2, tid: '401', title: '日程提醒', type: 2 },
  ]);
  assert.equal(keywords.ok, true);
  assert.equal(keywords.data.keywords[0].name, '提醒事项');
  assert.equal(keywords.data.keywords[1].rule, 'time');
});

test('business events queue notifications and the timer delivers them later', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-response': 'accept' },
      spaceId,
    });
    const submitted = await call(db, 'openid-a', 'today.submit', {
      dailyAction: {
        id: 'action-1',
        source: 'system',
        title: '一起散步十分钟',
      },
      date: '2026-06-19',
      note: '我先留下这一半。',
      spaceId,
    });
    await call(db, 'openid-b', 'today.respond', {
      recordId: submitted.data.record._id,
      responseType: 'seen',
      spaceId,
    });
    const queued = await db.where(collections.notificationDeliveries, {
      status: 'queued',
    });
    assert.equal(
      queued.some((item) => item.type === 'response_received'),
      true,
    );

    const sent = [];
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send(payload) {
            sent.push(payload);
            return { errCode: 0 };
          },
        },
      },
    };
    const result = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T12:01:00.000Z',
    );

    assert.equal(
      result.queued.results.some((item) => item.result.sent),
      true,
    );
    assert.equal(sent[0].templateId, 'template-response');
    assert.equal(
      sent[0].page,
      `pages/timeline-detail/index?id=${submitted.data.record._id}`,
    );
  });
});

test('closing a space cancels queued business notifications', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    const submitted = await call(db, 'openid-a', 'today.submit', {
      dailyAction: {
        id: 'action-close-notification',
        source: 'system',
        title: '一起散步十分钟',
      },
      date: '2026-06-19',
      note: '我先留下这一半。',
      spaceId,
    });
    await call(db, 'openid-b', 'today.respond', {
      recordId: submitted.data.record._id,
      responseType: 'seen',
      spaceId,
    });

    const closed = await call(db, 'openid-a', 'space.close', { spaceId });
    const deliveries = await db.where(collections.notificationDeliveries, {
      sourceId: submitted.data.record._id,
      type: 'response_received',
    });

    assert.equal(closed.ok, true);
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].status, 'canceled');
    assert.equal(deliveries[0].cancelReason, 'space_closed');
  });
});

test('transient send failures stay queued and stop after three attempts', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-daily': 'accept' },
      spaceId,
    });
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send() {
            const error = new Error('temporary network error');
            error.errCode = 43108;
            throw error;
          },
        },
      },
    };
    const input = {
      dedupeKey: 'daily:retry-test',
      page: 'pages/today/index',
      recipientOpenid: 'openid-a',
      sourceId: '2026-06-19',
      spaceId,
      type: 'daily_action',
      values: {
        note: '看看今天。',
        time: '21:30',
        title: '今日小行动',
      },
    };

    const first = await sendNotification({ cloud, db }, input);
    const second = await sendNotification({ cloud, db }, input);
    const third = await sendNotification({ cloud, db }, input);

    assert.equal(first.reason, 'retry_queued');
    assert.equal(first.delivery.values.title, '今日小行动');
    assert.equal(second.reason, 'retry_queued');
    assert.equal(third.reason, 'send_failed');
    assert.equal(third.delivery.status, 'failed');
    assert.equal(third.delivery.attempts, 3);
  });
});

test('scheduled reminder retry keeps its original template values', async () => {
  await withTemplateConfig(async () => {
    const db = createMemoryDataAdapter();
    const spaceId = await createActiveSpace(db);
    await call(db, 'openid-a', 'reminder.update', {
      anniversaryReminderEnabled: false,
      pendingReminderEnabled: false,
      reminderTime: '21:30',
      spaceId,
      todayReminderEnabled: true,
    });
    await call(db, 'openid-a', 'notification.recordSubscription', {
      decisions: { 'template-daily': 'accept' },
      spaceId,
    });
    let attempts = 0;
    const sent = [];
    const cloud = {
      openapi: {
        subscribeMessage: {
          async send(payload) {
            attempts += 1;
            sent.push(payload);
            if (attempts === 1) {
              const error = new Error('temporary');
              error.errCode = 43108;
              throw error;
            }
            return { errCode: 0 };
          },
        },
      },
    };

    const first = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T13:31:00.000Z',
    );
    const second = await runScheduledNotifications(
      { cloud, db },
      '2026-06-19T13:36:00.000Z',
    );

    assert.equal(first.results[0].result.reason, 'retry_queued');
    assert.equal(second.queued.results[0].result.sent, true);
    assert.equal(sent[0].data.thing1.value, '今天，一起做件小事');
    assert.equal(sent[1].data.thing1.value, '今天，一起做件小事');
    assert.equal(sent[1].data.time2.value, '21:30');
  });
});

run();

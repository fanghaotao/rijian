const crypto = require('crypto');
const { collections } = require('./collections');
const {
  createNotificationConfig,
  getPublicNotificationConfig,
} = require('./notification-config');
const { fail, ok } = require('./response');
const { requireActiveMember } = require('./space-guards');
const { now } = require('./time');

const SUBSCRIPTION_DECISIONS = new Set(['accept', 'reject', 'ban', 'filter']);

function createStableId(prefix, value) {
  const digest = crypto.createHash('sha1').update(String(value)).digest('hex');
  return `${prefix}-${digest}`;
}

function getSubscriptionId(openid, templateId) {
  return createStableId('subscription', `${openid}:${templateId}`);
}

function addHours(timestamp, hours) {
  const date = new Date(timestamp || now());
  date.setUTCHours(date.getUTCHours() + hours);
  return date.toISOString();
}

function clipText(value, limit) {
  return Array.from(String(value || '')).slice(0, limit).join('');
}

function normalizeTemplateValue(keyword, value) {
  const key = String(keyword || '');
  if (key.startsWith('thing')) {
    return clipText(value, 20);
  }
  if (key.startsWith('name')) {
    return clipText(value, 10);
  }
  if (key.startsWith('phrase')) {
    return clipText(value, 5);
  }
  if (key.startsWith('number')) {
    return clipText(value, 32);
  }
  if (key.startsWith('character_string')) {
    return clipText(value, 32);
  }
  return clipText(value, 32);
}

function buildTemplateData(template, values) {
  return Object.entries(template.fields || {}).reduce(
    (result, [semanticName, keyword]) => {
      const value = values && values[semanticName];
      if (!keyword || value === undefined || value === null || value === '') {
        return result;
      }
      result[keyword] = {
        value: normalizeTemplateValue(keyword, value),
      };
      return result;
    },
    {},
  );
}

async function getNotificationStatus(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const config = createNotificationConfig();
  const subscriptions = [];
  for (const type of Object.keys(config.types)) {
    const template = config.types[type];
    const subscription = template.id
      ? await context.db.get(
          collections.notificationSubscriptions,
          getSubscriptionId(context.openid, template.id),
        )
      : null;
    subscriptions.push({
      lastDecision: subscription ? subscription.lastDecision : '',
      remainingCount: subscription ? subscription.remainingCount || 0 : 0,
      templateId: template.id,
      type,
      updatedAt: subscription ? subscription.updatedAt : '',
    });
  }
  return ok({
    ...getPublicNotificationConfig(config),
    subscriptions,
  });
}

function getPlatformTemplateMethod(cloud) {
  const subscribeMessage =
    cloud &&
    cloud.openapi &&
    cloud.openapi.subscribeMessage;
  if (
    subscribeMessage &&
    typeof subscribeMessage.getTemplateList === 'function'
  ) {
    return subscribeMessage.getTemplateList.bind(subscribeMessage);
  }
  return null;
}

function getSubscribeMessageMethod(cloud, methodName) {
  const subscribeMessage =
    cloud &&
    cloud.openapi &&
    cloud.openapi.subscribeMessage;
  if (
    subscribeMessage &&
    typeof subscribeMessage[methodName] === 'function'
  ) {
    return subscribeMessage[methodName].bind(subscribeMessage);
  }
  return null;
}

function normalizePublicTemplateLimit(value) {
  const limit = Number(value || 30);
  if (!Number.isInteger(limit) || limit < 1) {
    return 30;
  }
  return Math.min(limit, 30);
}

function normalizePublicTemplateStart(value) {
  const start = Number(value || 0);
  return Number.isInteger(start) && start >= 0 ? start : 0;
}

async function listPublicNotificationTemplates(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const getCategory = getSubscribeMessageMethod(
    context.cloud,
    'getCategory',
  );
  const getPubTemplateTitleList = getSubscribeMessageMethod(
    context.cloud,
    'getPubTemplateTitleList',
  );
  if (!getCategory || !getPubTemplateTitleList) {
    return fail(
      'NOTIFICATION_PUBLIC_TEMPLATE_API_UNAVAILABLE',
      '暂时无法读取微信公共模板库',
    );
  }
  try {
    const categoryResult = await getCategory({});
    const categories = ((categoryResult && categoryResult.data) || []).map(
      (item) => ({
        id: Number(item.id),
        name: item.name || '',
      }),
    );
    const allowedIds = new Set(categories.map((item) => String(item.id)));
    const requestedIds = Array.isArray(context.payload.categoryIds)
      ? context.payload.categoryIds
          .map((item) => String(item))
          .filter((item) => allowedIds.has(item))
      : [];
    const categoryIds = requestedIds.length
      ? requestedIds
      : [...allowedIds];
    const limit = normalizePublicTemplateLimit(context.payload.limit);
    const start = normalizePublicTemplateStart(context.payload.start);
    if (!categoryIds.length) {
      return ok({
        categories,
        count: 0,
        limit,
        start,
        templates: [],
      });
    }
    const titleResult = await getPubTemplateTitleList({
      ids: categoryIds.join(','),
      limit,
      start,
    });
    return ok({
      categories,
      count: Number((titleResult && titleResult.count) || 0),
      limit,
      start,
      templates: ((titleResult && titleResult.data) || []).map((item) => ({
        categoryId: Number(item.categoryId),
        tid: String(item.tid || ''),
        title: item.title || '',
        type: Number(item.type || 0),
      })),
    });
  } catch (error) {
    return fail(
      'NOTIFICATION_PUBLIC_TEMPLATE_LIST_FAILED',
      error.message || '微信公共模板读取失败',
    );
  }
}

async function getPublicNotificationTemplateKeywords(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const tid = String(context.payload.tid || '').trim();
  if (!tid) {
    return fail(
      'NOTIFICATION_PUBLIC_TEMPLATE_ID_REQUIRED',
      '缺少微信公共模板 ID',
    );
  }
  const getPubTemplateKeyWordsById = getSubscribeMessageMethod(
    context.cloud,
    'getPubTemplateKeyWordsById',
  );
  if (!getPubTemplateKeyWordsById) {
    return fail(
      'NOTIFICATION_PUBLIC_TEMPLATE_API_UNAVAILABLE',
      '暂时无法读取微信模板关键词',
    );
  }
  try {
    const result = await getPubTemplateKeyWordsById({ tid });
    return ok({
      count: Number((result && result.count) || 0),
      keywords: ((result && result.data) || []).map((item) => ({
        example: item.example || '',
        kid: Number(item.kid),
        name: item.name || '',
        rule: item.rule || '',
      })),
      tid,
    });
  } catch (error) {
    return fail(
      'NOTIFICATION_PUBLIC_TEMPLATE_KEYWORDS_FAILED',
      error.message || '微信模板关键词读取失败',
    );
  }
}

async function listPlatformNotificationTemplates(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const getTemplate = getPlatformTemplateMethod(context.cloud);
  if (!getTemplate) {
    return fail('NOTIFICATION_TEMPLATE_API_UNAVAILABLE', '暂时无法读取微信订阅模板');
  }
  try {
    const result = await getTemplate({});
    const templates = (result && result.data) || [];
    return ok({
      templates: templates.map((item) => ({
        content: item.content || '',
        example: item.example || '',
        id: item.priTmplId || '',
        title: item.title || '',
        type: item.type || 0,
      })),
    });
  } catch (error) {
    return fail(
      'NOTIFICATION_TEMPLATE_LIST_FAILED',
      error.message || '微信订阅模板读取失败',
    );
  }
}

async function recordNotificationSubscription(context) {
  const guard = await requireActiveMember(context);
  if (guard.error) {
    return guard.error;
  }
  const config = createNotificationConfig();
  const decisions = context.payload.decisions || {};
  const timestamp = now();
  const reminderSettingsId = `${context.payload.spaceId}_${context.openid}`;
  const reminderSettings = await context.db.get(
    collections.reminderSettings,
    reminderSettingsId,
  );
  if (!reminderSettings) {
    await context.db.set(collections.reminderSettings, reminderSettingsId, {
      anniversaryReminderEnabled: true,
      createdAt: timestamp,
      openid: context.openid,
      pendingReminderEnabled: true,
      reminderTime: '21:30',
      spaceId: context.payload.spaceId,
      todayReminderEnabled: true,
      updatedAt: timestamp,
    });
  }
  const subscriptions = [];
  for (const [templateIdValue, decisionValue] of Object.entries(decisions)) {
    const templateId = String(templateIdValue || '').trim();
    const matchingTypes = Object.values(config.types)
      .filter((template) => template.ready && template.id === templateId)
      .map((template) => template.type);
    if (!matchingTypes.length) {
      return fail('NOTIFICATION_TEMPLATE_INVALID', '通知模板不正确');
    }
    const decision = String(decisionValue || '');
    if (!SUBSCRIPTION_DECISIONS.has(decision)) {
      return fail('NOTIFICATION_DECISION_INVALID', '订阅结果不正确');
    }
    const id = getSubscriptionId(context.openid, templateId);
    const existing = await context.db.get(collections.notificationSubscriptions, id);
    const remainingCount =
      decision === 'accept'
        ? Number((existing && existing.remainingCount) || 0) + 1
        : decision === 'ban'
          ? 0
          : Number((existing && existing.remainingCount) || 0);
    const subscription = await context.db.set(
      collections.notificationSubscriptions,
      id,
      {
        createdAt: existing ? existing.createdAt : timestamp,
        lastDecision: decision,
        lastRequestedAt: timestamp,
        openid: context.openid,
        remainingCount,
        spaceId: context.payload.spaceId,
        templateId,
        types: matchingTypes,
        updatedAt: timestamp,
      },
    );
    subscriptions.push(subscription);
  }
  return ok({ subscriptions });
}

async function updateDelivery(context, deliveryId, patch) {
  const existing = await context.db.get(collections.notificationDeliveries, deliveryId);
  const timestamp = now();
  return context.db.set(collections.notificationDeliveries, deliveryId, {
    ...(existing || {}),
    ...patch,
    createdAt: existing ? existing.createdAt : timestamp,
    updatedAt: timestamp,
  });
}

async function enqueueNotification(context, input) {
  const deliveryId = createStableId(
    'notification',
    `${input.recipientOpenid}:${input.type}:${input.dedupeKey}`,
  );
  const existing = await context.db.get(collections.notificationDeliveries, deliveryId);
  if (existing) {
    return { delivery: existing, queued: false, reason: 'duplicate' };
  }
  const timestamp = now();
  const delivery = await context.db.set(collections.notificationDeliveries, deliveryId, {
    attempts: 0,
    createdAt: timestamp,
    dedupeKey: input.dedupeKey,
    expiresAt: input.expiresAt || addHours(timestamp, 24),
    page: input.page || '',
    recipientOpenid: input.recipientOpenid,
    sourceId: input.sourceId || '',
    spaceId: input.spaceId || '',
    status: 'queued',
    type: input.type,
    updatedAt: timestamp,
    values: input.values || {},
  });
  return { delivery, queued: true };
}

async function safeEnqueueNotification(context, input) {
  try {
    return await enqueueNotification(context, input);
  } catch (error) {
    return {
      errorMessage: error.message || '',
      queued: false,
      reason: 'internal_error',
    };
  }
}

function getOpenapiResultCode(result) {
  if (!result) {
    return 0;
  }
  return Number(result.errCode || result.errcode || 0);
}

async function sendNotification(context, input) {
  const config = createNotificationConfig();
  const template = config.types[input.type];
  if (!template) {
    return { reason: 'invalid_type', sent: false };
  }
  if (!template.ready) {
    return { reason: 'template_not_configured', sent: false };
  }
  if (
    !context.cloud ||
    !context.cloud.openapi ||
    !context.cloud.openapi.subscribeMessage ||
    typeof context.cloud.openapi.subscribeMessage.send !== 'function'
  ) {
    return { reason: 'sender_unavailable', sent: false };
  }

  const deliveryId = createStableId(
    'notification',
    `${input.recipientOpenid}:${input.type}:${input.dedupeKey}`,
  );
  const previous = await context.db.get(collections.notificationDeliveries, deliveryId);
  if (previous && previous.status === 'sent') {
    return { delivery: previous, reason: 'duplicate', sent: false };
  }

  const subscriptionId = getSubscriptionId(input.recipientOpenid, template.id);
  const subscription = await context.db.get(
    collections.notificationSubscriptions,
    subscriptionId,
  );
  if (!subscription || Number(subscription.remainingCount || 0) <= 0) {
    return { reason: 'not_subscribed', sent: false };
  }

  const data = buildTemplateData(template, input.values || {});
  if (!Object.keys(data).length) {
    const delivery = await updateDelivery(context, deliveryId, {
      dedupeKey: input.dedupeKey,
      errorCode: 47003,
      errorMessage: '模板字段和通知数据没有匹配项',
      failedAt: now(),
      page: input.page || '',
      recipientOpenid: input.recipientOpenid,
      sourceId: input.sourceId || '',
      spaceId: input.spaceId || '',
      status: 'failed',
      type: input.type,
      values: input.values || {},
    });
    return {
      delivery,
      errorCode: 47003,
      reason: 'template_fields_not_configured',
      sent: false,
    };
  }

  const attempts = Number((previous && previous.attempts) || 0) + 1;
  await updateDelivery(context, deliveryId, {
    attempts,
    dedupeKey: input.dedupeKey,
    errorCode: 0,
    errorMessage: '',
    page: input.page || '',
    recipientOpenid: input.recipientOpenid,
    sourceId: input.sourceId || '',
    spaceId: input.spaceId || '',
    status: 'sending',
    type: input.type,
    values: input.values || {},
  });

  try {
    const result = await context.cloud.openapi.subscribeMessage.send({
      data,
      lang: config.lang,
      miniprogramState: config.miniprogramState,
      page: input.page || '',
      templateId: template.id,
      touser: input.recipientOpenid,
    });
    const errorCode = getOpenapiResultCode(result);
    if (errorCode !== 0) {
      const error = new Error(result.errMsg || result.errmsg || '订阅消息发送失败');
      error.errCode = errorCode;
      throw error;
    }
    const timestamp = now();
    const delivery = await updateDelivery(context, deliveryId, {
      response: result || {},
      sentAt: timestamp,
      status: 'sent',
    });
    await context.db.update(collections.notificationSubscriptions, subscriptionId, {
      lastSentAt: timestamp,
      remainingCount: Math.max(0, Number(subscription.remainingCount || 0) - 1),
      updatedAt: timestamp,
    });
    return { delivery, sent: true };
  } catch (error) {
    const errorCode = Number(error.errCode || error.errcode || 0);
    const permanentErrorCodes = new Set([40037, 43101, 43107, 45168, 47003]);
    const shouldRetry = !permanentErrorCodes.has(errorCode) && attempts < 3;
    const delivery = await updateDelivery(context, deliveryId, {
      errorCode,
      errorMessage: error.message || '订阅消息发送失败',
      failedAt: now(),
      status: shouldRetry ? 'queued' : 'failed',
    });
    if (errorCode === 43101) {
      await context.db.update(collections.notificationSubscriptions, subscriptionId, {
        lastDecision: 'consumed',
        remainingCount: 0,
        updatedAt: now(),
      });
    }
    return {
      delivery,
      errorCode,
      reason:
        errorCode === 43101
          ? 'subscription_consumed'
          : shouldRetry
            ? 'retry_queued'
            : 'send_failed',
      sent: false,
    };
  }
}

async function safeSendNotification(context, input) {
  try {
    return await sendNotification(context, input);
  } catch (error) {
    return {
      errorMessage: error.message || '',
      reason: 'internal_error',
      sent: false,
    };
  }
}

module.exports = {
  buildTemplateData,
  enqueueNotification,
  getPublicNotificationTemplateKeywords,
  getNotificationStatus,
  listPublicNotificationTemplates,
  listPlatformNotificationTemplates,
  recordNotificationSubscription,
  safeEnqueueNotification,
  safeSendNotification,
  sendNotification,
};

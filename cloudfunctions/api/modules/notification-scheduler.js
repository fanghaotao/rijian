const { decorateAnniversary } = require('./anniversary-rules');
const { collections } = require('./collections');
const { sendNotification } = require('./notifications');
const { getBusinessDateText, getCalendarDateText, now } = require('./time');

function getChinaClock(timestamp) {
  const date = new Date(timestamp || now());
  const china = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return {
    dateText: china.toISOString().slice(0, 10),
    hour: china.getUTCHours(),
    minute: china.getUTCMinutes(),
  };
}

function parseReminderTime(value) {
  const match = String(value || '').match(/^(\d{2}):(\d{2})$/);
  if (!match) {
    return null;
  }
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

function isReminderWindow(reminderTime, clock) {
  const target = parseReminderTime(reminderTime);
  if (!target) {
    return false;
  }
  const targetMinutes = target.hour * 60 + target.minute;
  const currentMinutes = clock.hour * 60 + clock.minute;
  const minutesAfterTarget =
    (currentMinutes - targetMinutes + 24 * 60) % (24 * 60);
  return minutesAfterTarget >= 0 && minutesAfterTarget < 5;
}

function getMemberName(space, openid) {
  return (
    (space.memberNames && space.memberNames[openid]) ||
    (openid === space.createdBy ? '我' : 'TA')
  );
}

async function processQueuedNotifications(context, timestamp) {
  const runAt = timestamp || now();
  const queued = await context.db.where(collections.notificationDeliveries, {
    status: 'queued',
  });
  const sorted = queued.sort((left, right) =>
    String(left.createdAt || '').localeCompare(String(right.createdAt || '')),
  );
  const deliveriesByOpenid = new Map();
  for (const delivery of sorted) {
    if (!deliveriesByOpenid.has(delivery.recipientOpenid)) {
      deliveriesByOpenid.set(delivery.recipientOpenid, []);
    }
    deliveriesByOpenid.get(delivery.recipientOpenid).push(delivery);
  }
  const processed = await Promise.all(
    [...deliveriesByOpenid.entries()].map(async ([openid, deliveries]) => {
      let lastResult = { reason: 'nothing_to_send', sent: false };
      for (const delivery of deliveries) {
        if (delivery.expiresAt && String(delivery.expiresAt) < String(runAt)) {
          await context.db.update(collections.notificationDeliveries, delivery._id, {
            expiredAt: runAt,
            status: 'expired',
            updatedAt: runAt,
          });
          lastResult = { reason: 'expired', sent: false };
          continue;
        }
        const space = delivery.spaceId
          ? await context.db.get(collections.spaces, delivery.spaceId)
          : null;
        if (
          !space ||
          space.status !== 'active' ||
          !(space.members || []).includes(delivery.recipientOpenid)
        ) {
          await context.db.update(collections.notificationDeliveries, delivery._id, {
            canceledAt: runAt,
            cancelReason: 'space_inactive',
            status: 'canceled',
            updatedAt: runAt,
          });
          lastResult = { reason: 'space_inactive', sent: false };
          continue;
        }
        lastResult = await sendNotification(context, {
          dedupeKey: delivery.dedupeKey,
          page: delivery.page,
          recipientOpenid: delivery.recipientOpenid,
          sourceId: delivery.sourceId,
          spaceId: delivery.spaceId,
          type: delivery.type,
          values: delivery.values,
        });
        if (
          lastResult.sent ||
          !['not_subscribed', 'template_not_configured'].includes(lastResult.reason)
        ) {
          break;
        }
      }
      return {
        attempted:
          lastResult.sent ||
          ![
            'nothing_to_send',
            'expired',
            'not_subscribed',
            'space_inactive',
            'template_not_configured',
          ].includes(lastResult.reason),
        openid,
        result: lastResult,
      };
    }),
  );
  const attemptedOpenids = new Set(
    processed.filter((item) => item.attempted).map((item) => item.openid),
  );
  return {
    attemptedOpenids,
    checked: queued.length,
    results: processed.map(({ openid, result }) => ({ openid, result })),
  };
}

async function getPendingCandidate(context, settings, space, timestamp) {
  if (!settings.pendingReminderEnabled) {
    return null;
  }
  const records = await context.db.where(collections.timelineRecords, {
    spaceId: settings.spaceId,
    status: 'pending_partner',
  });
  const pending = records
    .filter((record) => record.createdBy !== settings.openid)
    .sort((left, right) =>
      String(right.createdAt || '').localeCompare(String(left.createdAt || '')),
    )[0];
  if (!pending) {
    return null;
  }
  return {
    dedupeKey: `pending:${pending._id}`,
    page: `pages/respond/index?id=${pending._id}`,
    recipientOpenid: settings.openid,
    sourceId: pending._id,
    spaceId: settings.spaceId,
    type: 'pending_response',
    values: {
      note: `${getMemberName(space, pending.createdBy)} 留下了内容，打开看看。`,
      sender: getMemberName(space, pending.createdBy),
      time: settings.reminderTime,
      title: pending.title,
    },
  };
}

async function getAnniversaryCandidate(context, settings, timestamp) {
  if (!settings.anniversaryReminderEnabled) {
    return null;
  }
  const todayText = getCalendarDateText(timestamp);
  const stored = await context.db.where(collections.importantDays, {
    spaceId: settings.spaceId,
  });
  const upcoming = stored
    .filter(
      (item) =>
        !item.isArchived &&
        item.reminderEnabled !== false,
    )
    .map((item) => decorateAnniversary(item, todayText))
    .filter(
      (item) =>
        item.daysUntilNext >= 0 &&
        item.daysUntilNext <= 7,
    )
    .sort((left, right) => left.daysUntilNext - right.daysUntilNext)[0];
  if (!upcoming) {
    return null;
  }
  return {
    dedupeKey: `anniversary:${upcoming._id}:${upcoming.nextDateText}`,
    page: `pages/anniversary-detail/index?id=${upcoming._id}`,
    recipientOpenid: settings.openid,
    sourceId: upcoming._id,
    spaceId: settings.spaceId,
    type: 'anniversary',
    values: {
      date: upcoming.nextDateText,
      note:
        upcoming.daysUntilNext === 0
          ? '就是今天，给彼此留下一点纪念吧。'
          : `还有 ${upcoming.daysUntilNext} 天，可以轻轻想想怎么过。`,
      title: upcoming.title,
    },
  };
}

async function getDailyCandidate(context, settings, timestamp) {
  if (!settings.todayReminderEnabled) {
    return null;
  }
  const businessDate = getBusinessDateText(timestamp);
  const state = await context.db.get(
    collections.todayStates,
    `${settings.spaceId}_${businessDate}`,
  );
  if (state && state.status && state.status !== 'idle') {
    return null;
  }
  return {
    dedupeKey: `daily:${settings.spaceId}:${settings.openid}:${businessDate}`,
    page: 'pages/today/index',
    recipientOpenid: settings.openid,
    sourceId: businessDate,
    spaceId: settings.spaceId,
    type: 'daily_action',
    values: {
      note: '不用做得很大，看看今天适合一起做什么。',
      time: settings.reminderTime,
      title: '今天，一起做件小事',
    },
  };
}

async function dispatchForSettings(context, settings, timestamp) {
  const space = await context.db.get(collections.spaces, settings.spaceId);
  if (!space || space.status !== 'active' || !(space.members || []).includes(settings.openid)) {
    return { reason: 'space_inactive', sent: false };
  }
  const candidates = [
    await getPendingCandidate(context, settings, space, timestamp),
    await getAnniversaryCandidate(context, settings, timestamp),
    await getDailyCandidate(context, settings, timestamp),
  ].filter(Boolean);

  let lastResult = { reason: 'nothing_to_send', sent: false };
  for (const candidate of candidates) {
    lastResult = await sendNotification(context, candidate);
    if (lastResult.sent) {
      return lastResult;
    }
    if (!['not_subscribed', 'template_not_configured'].includes(lastResult.reason)) {
      return lastResult;
    }
  }
  return lastResult;
}

async function runScheduledNotifications(context, timestamp) {
  const clock = getChinaClock(timestamp);
  const queued = await processQueuedNotifications(context, timestamp);
  const allSettings = await context.db.where(collections.reminderSettings, {});
  const dueSettings = allSettings.filter(
    (settings) =>
      !queued.attemptedOpenids.has(settings.openid) &&
      isReminderWindow(settings.reminderTime, clock),
  );
  const results = await Promise.all(
    dueSettings.map(async (settings) => ({
      openid: settings.openid,
      result: await dispatchForSettings(context, settings, timestamp),
      spaceId: settings.spaceId,
    })),
  );
  return {
    checked: allSettings.length,
    due: dueSettings.length,
    queued: {
      checked: queued.checked,
      results: queued.results,
    },
    results,
    runAt: timestamp || now(),
  };
}

module.exports = {
  dispatchForSettings,
  getChinaClock,
  isReminderWindow,
  processQueuedNotifications,
  runScheduledNotifications,
};

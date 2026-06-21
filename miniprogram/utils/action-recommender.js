const { dailyActions } = require('../data/daily-actions');

const SENSITIVE_CATEGORIES = new Set(['表达回应', '关系经营']);

function getBusinessDateText(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    return getBusinessDateText();
  }
  return new Date(date.getTime() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getDayType(date) {
  const day = new Date(`${getBusinessDateText(date)}T12:00:00.000Z`).getUTCDay();
  if (day === 5) {
    return 'friday';
  }
  if (day === 0 || day === 6) {
    return 'weekend';
  }
  return 'weekday';
}

function isRemoteMode(mode) {
  return String(mode || '').includes('半异地');
}

function isSceneCompatible(action, remoteMode) {
  if (remoteMode) {
    return action.scene === '半异地' || action.scene === '都适合';
  }
  return action.scene === '同城' || action.scene === '都适合';
}

function getPriority(action, options) {
  const remoteMode = isRemoteMode(options.mode);
  const dayType = getDayType(options.date);
  const currentCategory = options.currentAction && options.currentAction.category;
  let priority = 0;

  if (remoteMode && action.scene !== '半异地') {
    priority += 20;
  }

  if (dayType === 'weekday') {
    if (action.difficulty !== '轻松' || action.minutes < 5 || action.minutes > 15) {
      priority += 10;
    }
  } else if (!['约会', '美食'].includes(action.category)) {
    priority += 10;
  }

  if (SENSITIVE_CATEGORIES.has(currentCategory) && SENSITIVE_CATEGORIES.has(action.category)) {
    priority += 30;
  }

  return priority;
}

function getRecommendationPool(options) {
  const settings = options || {};
  const remoteMode = isRemoteMode(settings.mode);
  return dailyActions
    .filter((action) => isSceneCompatible(action, remoteMode))
    .map((action, index) => ({
      action,
      index,
      priority: getPriority(action, settings),
    }))
    .sort((left, right) => left.priority - right.priority || left.index - right.index)
    .map((item) => item.action);
}

function hashSeed(value) {
  return Array.from(String(value || '')).reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    0,
  );
}

function selectDailyRecommendation(options) {
  const settings = options || {};
  const pool = getRecommendationPool(settings);
  if (!pool.length) {
    return null;
  }
  const topPriority = getPriority(pool[0], settings);
  const preferred = pool.filter((action) => getPriority(action, settings) === topPriority);
  const seed = `${getBusinessDateText(settings.date)}:${isRemoteMode(settings.mode) ? 'remote' : 'local'}`;
  return preferred[hashSeed(seed) % preferred.length];
}

function getNextRecommendation(currentId, options) {
  const settings = options || {};
  const pool = getRecommendationPool(settings);
  if (!pool.length) {
    return null;
  }
  if (pool.length === 1) {
    return pool[0];
  }

  const currentAction = settings.currentAction || pool.find((action) => action.id === currentId);
  if (currentAction && SENSITIVE_CATEGORIES.has(currentAction.category)) {
    const nonSensitive = pool.find(
      (action) => action.id !== currentId && !SENSITIVE_CATEGORIES.has(action.category),
    );
    if (nonSensitive) {
      return nonSensitive;
    }
  }

  const currentIndex = pool.findIndex((action) => action.id === currentId);
  if (currentIndex < 0) {
    return pool[0];
  }
  return pool[(currentIndex + 1) % pool.length];
}

module.exports = {
  getBusinessDateText,
  getNextRecommendation,
  getRecommendationPool,
  selectDailyRecommendation,
};

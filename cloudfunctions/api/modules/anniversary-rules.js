const DAY_MS = 24 * 60 * 60 * 1000;

const ANNIVERSARY_TYPES = new Set(['annual', 'count_up', 'one_time']);

const CATEGORY_LABELS = {
  first_meet: '第一次',
  home: '我们的家',
  relationship: '在一起',
  travel: '共同旅行',
  wedding: '婚姻',
  custom: '专属纪念',
};

function isDateText(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function parseDateText(value) {
  if (!isDateText(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatDateText(date) {
  return date.toISOString().slice(0, 10);
}

function daysBetween(from, to) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

function createOccurrence(origin, year) {
  const month = origin.getUTCMonth();
  const day = origin.getUTCDate();
  const occurrence = new Date(Date.UTC(year, month, day));
  if (occurrence.getUTCMonth() !== month) {
    return new Date(Date.UTC(year, month + 1, 0));
  }
  return occurrence;
}

function getOccurrenceDateText(dateText, year) {
  const origin = parseDateText(dateText);
  const targetYear = Number(year);
  if (!origin || !Number.isInteger(targetYear)) {
    return '';
  }
  return formatDateText(createOccurrence(origin, targetYear));
}

function getNextOccurrence(origin, today, type) {
  if (type === 'one_time') {
    return origin;
  }
  if (today < origin) {
    return origin;
  }
  const thisYear = createOccurrence(origin, today.getUTCFullYear());
  return thisYear >= today
    ? thisYear
    : createOccurrence(origin, today.getUTCFullYear() + 1);
}

function getCompletedYears(origin, today) {
  if (today < origin) {
    return 0;
  }
  let years = today.getUTCFullYear() - origin.getUTCFullYear();
  const thisYear = createOccurrence(origin, today.getUTCFullYear());
  if (today < thisYear) {
    years -= 1;
  }
  return Math.max(0, years);
}

function getCountdownText(type, daysUntilNext) {
  if (daysUntilNext === 0) {
    return '就是今天';
  }
  if (daysUntilNext === 1) {
    return '明天';
  }
  if (daysUntilNext > 1) {
    return `还有 ${daysUntilNext} 天`;
  }
  if (type === 'one_time') {
    return `已经过去 ${Math.abs(daysUntilNext)} 天`;
  }
  return '';
}

function getElapsedText(type, elapsedDays, completedYears, daysUntilNext) {
  if (type === 'count_up') {
    return elapsedDays > 0 ? `已经一起 ${elapsedDays} 天` : `还有 ${daysUntilNext} 天开始`;
  }
  if (type === 'annual') {
    return completedYears > 0 ? `已经共同走过 ${completedYears} 年` : '第一年，正在发生';
  }
  if (daysUntilNext >= 0) {
    return '正在期待这一天';
  }
  return `这一天已经过去 ${Math.abs(daysUntilNext)} 天`;
}

function decorateAnniversary(anniversary, todayText, memories) {
  const origin = parseDateText(anniversary.dateText);
  const today = parseDateText(todayText);
  if (!origin || !today) {
    return {
      ...anniversary,
      categoryLabel: CATEGORY_LABELS[anniversary.category] || '专属纪念',
      countdownText: '',
      elapsedText: '',
      memories: memories || [],
    };
  }

  const type = ANNIVERSARY_TYPES.has(anniversary.type)
    ? anniversary.type
    : 'annual';
  const nextOccurrence = getNextOccurrence(origin, today, type);
  const daysUntilNext = daysBetween(today, nextOccurrence);
  const elapsedDays = today >= origin ? daysBetween(origin, today) + 1 : 0;
  const completedYears = getCompletedYears(origin, today);
  const normalizedMemories = [...(memories || [])].sort(
    (left, right) => String(right.date || '').localeCompare(String(left.date || '')),
  );

  return {
    ...anniversary,
    categoryLabel: CATEGORY_LABELS[anniversary.category] || '专属纪念',
    completedYears,
    countdownText: getCountdownText(type, daysUntilNext),
    daysUntilNext,
    elapsedDays,
    elapsedText: getElapsedText(type, elapsedDays, completedYears, daysUntilNext),
    isToday: daysUntilNext === 0,
    isUpcomingWithin7Days: daysUntilNext >= 0 && daysUntilNext <= 7,
    memories: normalizedMemories,
    memoryCount: normalizedMemories.length,
    nextDateText: formatDateText(nextOccurrence),
    type,
    typeLabel:
      type === 'count_up' ? '累计相伴' : type === 'one_time' ? '一次约定' : '每年纪念',
  };
}

function sortAnniversaries(items) {
  return [...items].sort((left, right) => {
    if (Boolean(left.isFeatured) !== Boolean(right.isFeatured)) {
      return left.isFeatured ? -1 : 1;
    }
    const leftDays = left.daysUntilNext >= 0 ? left.daysUntilNext : Number.MAX_SAFE_INTEGER;
    const rightDays = right.daysUntilNext >= 0 ? right.daysUntilNext : Number.MAX_SAFE_INTEGER;
    if (leftDays !== rightDays) {
      return leftDays - rightDays;
    }
    return String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
  });
}

function selectHomeAnniversary(items) {
  const active = (items || []).filter((item) => !item.isArchived);
  const upcoming = active
    .filter((item) => item.reminderEnabled !== false && item.isUpcomingWithin7Days)
    .sort((left, right) => left.daysUntilNext - right.daysUntilNext);
  if (upcoming.length) {
    return upcoming[0];
  }
  const featured = active.find((item) => item.isFeatured);
  if (featured) {
    return featured;
  }
  return sortAnniversaries(active)[0] || null;
}

module.exports = {
  ANNIVERSARY_TYPES,
  CATEGORY_LABELS,
  decorateAnniversary,
  getOccurrenceDateText,
  isDateText,
  selectHomeAnniversary,
  sortAnniversaries,
};

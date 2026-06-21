const { assert, run, test } = require('./_harness');
const {
  decorateAnniversary,
  getOccurrenceDateText,
  selectHomeAnniversary,
  sortAnniversaries,
} = require('../cloudfunctions/api/modules/anniversary-rules');

test('count-up anniversaries show elapsed days and the next annual occurrence', () => {
  const anniversary = decorateAnniversary(
    {
      _id: 'anniversary-1',
      category: 'relationship',
      dateText: '2024-06-18',
      title: '在一起',
      type: 'count_up',
    },
    '2026-06-19',
  );

  assert.equal(anniversary.elapsedDays, 732);
  assert.equal(anniversary.completedYears, 2);
  assert.equal(anniversary.daysUntilNext, 364);
  assert.equal(anniversary.nextDateText, '2027-06-18');
  assert.equal(anniversary.elapsedText, '已经一起 732 天');
});

test('annual and one-time anniversaries keep different countdown semantics', () => {
  const annual = decorateAnniversary(
    { dateText: '2022-06-20', title: '第一次旅行', type: 'annual' },
    '2026-06-19',
  );
  const oneTime = decorateAnniversary(
    { dateText: '2026-06-18', title: '搬家日', type: 'one_time' },
    '2026-06-19',
  );

  assert.equal(annual.daysUntilNext, 1);
  assert.equal(annual.countdownText, '明天');
  assert.equal(annual.isUpcomingWithin7Days, true);
  assert.equal(oneTime.daysUntilNext, -1);
  assert.equal(oneTime.countdownText, '已经过去 1 天');
});

test('home anniversary lets a seven-day upcoming date override the pinned date', () => {
  const pinned = decorateAnniversary(
    {
      _id: 'pinned',
      dateText: '2024-12-01',
      isFeatured: true,
      title: '在一起',
      type: 'count_up',
    },
    '2026-06-19',
  );
  const upcoming = decorateAnniversary(
    {
      _id: 'upcoming',
      dateText: '2023-06-21',
      isFeatured: false,
      title: '第一次旅行',
      type: 'annual',
    },
    '2026-06-19',
  );

  assert.equal(selectHomeAnniversary([pinned, upcoming])._id, 'upcoming');
  assert.equal(sortAnniversaries([upcoming, pinned])[0]._id, 'pinned');
});

test('February 29 anniversaries use the last valid day in non-leap years', () => {
  const anniversary = decorateAnniversary(
    { dateText: '2024-02-29', title: '特别的一天', type: 'annual' },
    '2025-02-27',
  );

  assert.equal(anniversary.nextDateText, '2025-02-28');
  assert.equal(anniversary.daysUntilNext, 1);
});

test('historical anniversary occurrence uses the selected year and leap-day fallback', () => {
  assert.equal(getOccurrenceDateText('2024-06-19', 2025), '2025-06-19');
  assert.equal(getOccurrenceDateText('2024-02-29', 2025), '2025-02-28');
});

run();

const { assert, run, test } = require('./_harness');

test('formal daily action library contains 48 complete unique actions', () => {
  const { dailyActions } = require('../miniprogram/data/daily-actions');

  assert.equal(dailyActions.length, 48);
  assert.equal(new Set(dailyActions.map((action) => action.id)).size, 48);

  for (const action of dailyActions) {
    for (const field of [
      'id',
      'category',
      'title',
      'scene',
      'minutes',
      'durationText',
      'difficulty',
      'hint',
      'completionHint',
      'source',
      'tags',
    ]) {
      assert.ok(action[field], `${action.id || 'unknown'} should include ${field}`);
    }
    assert.equal(action.source, 'system');
    assert.equal(Array.isArray(action.tags), true);
  }
});

test('recommendation pool filters actions by relationship mode', () => {
  const { getRecommendationPool } = require('../miniprogram/utils/action-recommender');

  const localPool = getRecommendationPool({
    date: '2026-06-22',
    mode: '同城但忙碌',
  });
  const remotePool = getRecommendationPool({
    date: '2026-06-22',
    mode: '半异地',
  });

  assert.ok(localPool.length > 0);
  assert.ok(remotePool.length > 0);
  assert.equal(localPool.some((action) => action.scene === '半异地'), false);
  assert.equal(remotePool.some((action) => action.scene === '同城'), false);
  assert.equal(remotePool[0].scene, '半异地');
});

test('weekday recommendation is light while Friday and weekend prefer date or food', () => {
  const { selectDailyRecommendation } = require('../miniprogram/utils/action-recommender');

  const monday = selectDailyRecommendation({
    date: '2026-06-22',
    mode: '同城但忙碌',
  });
  const friday = selectDailyRecommendation({
    date: '2026-06-19',
    mode: '同城但忙碌',
  });
  const saturday = selectDailyRecommendation({
    date: '2026-06-20',
    mode: '同城但忙碌',
  });

  assert.equal(monday.difficulty, '轻松');
  assert.ok(monday.minutes >= 5 && monday.minutes <= 15);
  assert.ok(['约会', '美食'].includes(friday.category));
  assert.ok(['约会', '美食'].includes(saturday.category));
});

test('daily recommendation is stable and change avoids repeats and heavy-category streaks', () => {
  const {
    getNextRecommendation,
    selectDailyRecommendation,
  } = require('../miniprogram/utils/action-recommender');

  const options = {
    date: '2026-06-22',
    mode: '同城但忙碌',
  };
  const first = selectDailyRecommendation(options);
  const repeated = selectDailyRecommendation(options);
  const next = getNextRecommendation(first.id, {
    ...options,
    currentAction: first,
  });
  const afterRelationship = getNextRecommendation('G01', {
    ...options,
    currentAction: {
      category: '关系经营',
      id: 'G01',
    },
  });

  assert.equal(repeated.id, first.id);
  assert.notEqual(next.id, first.id);
  assert.equal(['表达回应', '关系经营'].includes(afterRelationship.category), false);
});

test('recommendation date follows the 04:00 China business-day boundary', () => {
  const {
    getBusinessDateText,
    selectDailyRecommendation,
  } = require('../miniprogram/utils/action-recommender');

  assert.equal(getBusinessDateText('2026-06-21T19:59:59.000Z'), '2026-06-21');
  assert.equal(getBusinessDateText('2026-06-21T20:00:00.000Z'), '2026-06-22');
  assert.equal(
    selectDailyRecommendation({
      date: '2026-06-21T19:59:59.000Z',
      mode: '同城但忙碌',
    }).id,
    selectDailyRecommendation({
      date: '2026-06-21',
      mode: '同城但忙碌',
    }).id,
  );
});

run();

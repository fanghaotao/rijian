const { assert, run, test } = require('./_harness');

function createRecordingApi() {
  const calls = [];
  return {
    api: {
      call(action, payload) {
        calls.push({ action, payload });
        return Promise.resolve({ action, payload });
      },
    },
    calls,
  };
}

test('cloud store maps space and invitation methods to backend actions', async () => {
  const { api, calls } = createRecordingApi();
  const { createCloudStore } = require('../miniprogram/utils/cloud-store');
  const store = createCloudStore(api);

  await store.bootstrap();
  await store.createSpace({ names: '小林 和 阿宁' });
  await store.createInvitation({ spaceId: 'space-1' });
  await store.acceptInvitation({ code: 'ABC123' });
  await store.closeSpace({ spaceId: 'space-1' });

  assert.deepEqual(
    calls.map((call) => call.action),
    ['user.bootstrap', 'space.create', 'invitation.create', 'invitation.accept', 'space.close'],
  );
});

test('cloud store maps today and timeline methods to backend actions', async () => {
  const { api, calls } = createRecordingApi();
  const { createCloudStore } = require('../miniprogram/utils/cloud-store');
  const store = createCloudStore(api);

  await store.getToday({ spaceId: 'space-1' });
  await store.acceptToday({ spaceId: 'space-1' });
  await store.changeToday({ spaceId: 'space-1' });
  await store.startTodayFromAnniversary({ anniversaryId: 'anniversary-1', spaceId: 'space-1' });
  await store.startTodayFromWish({ spaceId: 'space-1', wishId: 'wish-1' });
  await store.submitToday({ spaceId: 'space-1' });
  await store.appendToday({ recordId: 'record-1', spaceId: 'space-1' });
  await store.respondToday({ recordId: 'record-1', spaceId: 'space-1' });
  await store.listRecords({ spaceId: 'space-1' });
  await store.getRecord({ recordId: 'record-1', spaceId: 'space-1' });
  await store.manageRecordOwnContent({
    contentId: 'trace-1',
    contentType: 'trace',
    operation: 'remove',
    recordId: 'record-1',
    spaceId: 'space-1',
  });

  assert.deepEqual(
    calls.map((call) => call.action),
    [
      'today.get',
      'today.accept',
      'today.change',
      'today.startFromAnniversary',
      'today.startFromWish',
      'today.submit',
      'today.append',
      'today.respond',
      'record.list',
      'record.get',
      'record.manageOwnContent',
    ],
  );
});

test('cloud store maps content, reminder, and media methods to backend actions', async () => {
  const { api, calls } = createRecordingApi();
  const { createCloudStore } = require('../miniprogram/utils/cloud-store');
  const store = createCloudStore(api);

  await store.listWishes({ spaceId: 'space-1' });
  await store.createWish({ spaceId: 'space-1', title: '一起吃晚饭' });
  await store.setWishWeeklyCandidate({ isWeeklyCandidate: true, spaceId: 'space-1', wishId: 'wish-1' });
  await store.reactToWish({ reaction: '这个不错', spaceId: 'space-1', wishId: 'wish-1' });
  await store.addWishSupplement({ kind: 'place', spaceId: 'space-1', value: '河边', wishId: 'wish-1' });
  await store.updateWishStatus({ spaceId: 'space-1', wishId: 'wish-1', status: 'done' });
  await store.listImportantDays({ spaceId: 'space-1' });
  await store.upsertImportantDay({ spaceId: 'space-1', title: '纪念日' });
  await store.listAnniversaries({ spaceId: 'space-1' });
  await store.getAnniversary({ anniversaryId: 'anniversary-1', spaceId: 'space-1' });
  await store.upsertAnniversary({ spaceId: 'space-1', title: '在一起' });
  await store.setFeaturedAnniversary({ anniversaryId: 'anniversary-1', spaceId: 'space-1' });
  await store.archiveAnniversary({ anniversaryId: 'anniversary-1', spaceId: 'space-1' });
  await store.getNotificationStatus({ spaceId: 'space-1' });
  await store.listPublicNotificationTemplates({ spaceId: 'space-1' });
  await store.getPublicNotificationTemplateKeywords({
    spaceId: 'space-1',
    tid: 'template-title-1',
  });
  await store.listPlatformNotificationTemplates({ spaceId: 'space-1' });
  await store.recordNotificationSubscription({
    decisions: { 'template-anniversary': 'accept' },
    spaceId: 'space-1',
  });
  await store.getReminderSettings({ spaceId: 'space-1' });
  await store.updateReminderSettings({ spaceId: 'space-1', todayReminderEnabled: true });
  await store.registerMedia({ fileID: 'cloud://image-1', spaceId: 'space-1' });

  assert.deepEqual(
    calls.map((call) => call.action),
    [
      'wish.list',
      'wish.create',
      'wish.setWeeklyCandidate',
      'wish.react',
      'wish.addSupplement',
      'wish.updateStatus',
      'importantDay.list',
      'importantDay.upsert',
      'anniversary.list',
      'anniversary.get',
      'anniversary.upsert',
      'anniversary.setFeatured',
      'anniversary.archive',
      'notification.status',
      'notification.publicTemplates',
      'notification.publicTemplateKeywords',
      'notification.platformTemplates',
      'notification.recordSubscription',
      'reminder.get',
      'reminder.update',
      'media.register',
    ],
  );
});

run();

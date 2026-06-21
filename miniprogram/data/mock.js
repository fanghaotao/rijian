const dailyAction = {
  id: 'action-1',
  title: '睡前各说一件今天的小开心',
  hint: '今天也可以只留下一点点。',
  tags: ['5 分钟', '很轻松', '半异地也适合'],
  source: 'system',
};

const pendingRecord = {
  id: 'record-pending-1',
  date: '2026-06-17',
  actionTitle: dailyAction.title,
  status: 'pending_me',
  partnerTrace: {
    userId: 'partner',
    text: '今天最开心的是下班路上看到晚霞。',
  },
  traces: [
    {
      userId: 'partner',
      type: 'text',
      text: '今天最开心的是下班路上看到晚霞。',
    },
  ],
};

const wishes = [
  {
    id: 'wish-1',
    title: '找一家没去过的小店吃晚饭',
    description: '不用很远，选一个下班后能到的地方。',
    category: '想吃',
    createdBy: '阿宁',
    iconText: '吃',
    status: 'active',
    isWeeklyCandidate: true,
  },
  {
    id: 'wish-2',
    title: '周末去河边散步',
    description: '如果这周都很忙，就只走二十分钟。',
    category: '想去',
    createdBy: '小林',
    iconText: '去',
    status: 'active',
    isWeeklyCandidate: false,
  },
  {
    id: 'wish-3',
    title: '一起整理一张旅行清单',
    description: '不用订票，先把想去的地方写下来。',
    category: '想一起做',
    createdBy: '阿宁',
    iconText: '做',
    status: 'continued',
    isWeeklyCandidate: false,
  },
];

const timelineRecords = [
  {
    id: 'record-1',
    date: '2026-06-17',
    title: dailyAction.title,
    source: '今日小行动',
    status: 'responded',
    traces: [
      { userId: 'me', type: 'text', text: '我说今天晚饭很好吃。' },
      { userId: 'partner', type: 'text', text: 'TA 说路上看到了晚霞。' },
    ],
  },
  {
    id: 'record-2',
    date: '2026-06-16',
    title: '找一家没去过的小店吃晚饭',
    source: '来自愿望池',
    status: 'completed',
    traces: [
      { userId: 'me', type: 'text', text: '这家店可以加入下次清单。' },
      { userId: 'partner', type: 'text', text: '甜品比想象中好吃。' },
    ],
  },
];

const space = {
  id: 'space-1',
  isBound: false,
  names: '小林 和 阿宁',
  openedAt: '2026-06-17',
  mode: '同城但忙碌',
  note: '这是只属于你们两个人的小空间。',
};

const importantDays = [
  {
    id: 'day-1',
    title: '在一起纪念日',
    dateText: '7 月 7 日',
    hint: '还有 20 天',
  },
];

const reminderSettings = {
  pendingReminderEnabled: true,
  reminderTime: '21:30',
  todayReminderEnabled: true,
};

const initialState = {
  dailyAction,
  importantDays,
  pendingRecord,
  reminderSettings,
  space,
  timelineRecords,
  todayState: 'idle',
  wishes,
};

module.exports = {
  dailyAction,
  importantDays,
  initialState,
  pendingRecord,
  reminderSettings,
  space,
  timelineRecords,
  wishes,
};

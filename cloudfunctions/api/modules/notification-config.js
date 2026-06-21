const NOTIFICATION_TYPES = {
  anniversary: {
    label: '纪念日提醒',
    purpose: '在纪念日临近 7 天时提醒你。',
  },
  daily_action: {
    label: '今日小行动提醒',
    purpose: '在你设置的时间提醒你打开今天。',
  },
  partner_joined: {
    label: '伴侣加入提醒',
    purpose: 'TA 接受邀请后通知你进入小空间。',
  },
  pending_response: {
    label: '待回应提醒',
    purpose: '对方留下内容后，在提醒时间通知你。',
  },
  response_received: {
    label: '收到回应提醒',
    purpose: '对方回应你留下的内容后通知你。',
  },
};

const DEFAULT_NOTIFICATION_TEMPLATES = {
  anniversary: {
    fields: {
      date: 'time5',
      note: 'thing2',
      title: 'thing4',
    },
    id: '0aGfpw6dF0e5xRSGOffl9qDEw5Sfm2jPC-pRyr3VA8k',
  },
  daily_action: {
    fields: {
      note: 'thing2',
      time: 'time8',
      title: 'thing1',
    },
    id: 'lzT-6jZi9uJiUZp2yanO4o_bzP0L-eeXxCJdiO5NYUM',
  },
  partner_joined: {
    fields: {
      name: 'thing1',
      note: 'thing2',
      time: 'time4',
    },
    id: '3Bm-G8Hm0zpeH6QLJzuuGoc3Et7uWWbBclYhW2Dr_YA',
  },
  pending_response: {
    fields: {
      note: 'thing2',
      time: 'time8',
      title: 'thing1',
    },
    id: 'lzT-6jZi9uJiUZp2yanO4o_bzP0L-eeXxCJdiO5NYUM',
  },
  response_received: {
    fields: {
      note: 'thing5',
      responder: 'name3',
      time: 'time4',
      title: 'thing1',
    },
    id: '9pzJoKx4VCxa4w4R_N9fO5RkTDzIb9YwtbrmVVm2cDM',
  },
};

function parseTemplates(value) {
  if (!value) {
    return {};
  }
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (error) {
    return {};
  }
}

function normalizeTemplate(type, source) {
  const metadata = NOTIFICATION_TYPES[type];
  const template = source && typeof source === 'object' ? source : {};
  return {
    fields:
      template.fields && typeof template.fields === 'object'
        ? template.fields
        : {},
    id: String(template.id || '').trim(),
    label: metadata.label,
    purpose: metadata.purpose,
    type,
  };
}

function createNotificationConfig(env) {
  const source = env || process.env;
  const configuredTemplates = parseTemplates(
    source.NOTIFICATION_TEMPLATES_JSON,
  );
  const templates = {
    ...DEFAULT_NOTIFICATION_TEMPLATES,
    ...configuredTemplates,
  };
  const types = Object.keys(NOTIFICATION_TYPES).reduce((result, type) => {
    result[type] = normalizeTemplate(type, templates[type]);
    return result;
  }, {});
  Object.values(types).forEach((template) => {
    template.ready = Boolean(
      template.id &&
      Object.keys(template.fields).length,
    );
  });
  const miniprogramState = ['developer', 'trial', 'formal'].includes(
    source.NOTIFICATION_MINIPROGRAM_STATE,
  )
    ? source.NOTIFICATION_MINIPROGRAM_STATE
    : 'trial';
  return {
    lang: 'zh_CN',
    miniprogramState,
    types,
  };
}

function getPublicNotificationConfig(config) {
  const source = config || createNotificationConfig();
  return {
    configuredTypes: Object.values(source.types)
      .filter((item) => item.ready)
      .map((item) => item.type),
    templates: Object.values(source.types).map((item) => ({
      configured: Boolean(item.ready),
      id: item.id,
      label: item.label,
      purpose: item.purpose,
      type: item.type,
    })),
  };
}

module.exports = {
  DEFAULT_NOTIFICATION_TEMPLATES,
  NOTIFICATION_TYPES,
  createNotificationConfig,
  getPublicNotificationConfig,
};

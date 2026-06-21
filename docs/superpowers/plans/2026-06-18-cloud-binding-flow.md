# 情侣绑定云端闭环 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让两个真实微信账号通过云函数完成创建空间、分享邀请、接受邀请和进入同一 active 空间。

**Architecture:** 保留尚未迁移页面使用的本地 store，新增独立的 `binding-service` 统一调用 `cloudStore` 并维护 `app.cloudSession`。绑定页面只处理表单、loading、错误提示和路由；私密空间守卫优先读取云会话，云会话未知时才兼容旧本地状态。

**Tech Stack:** 原生微信小程序、腾讯云开发 `wx.cloud.callFunction`、Node.js 自定义测试 harness、PowerShell 微信开发者工具 CLI。

---

### Task 1: 云会话状态与路由判断

**Files:**
- Create: `miniprogram/utils/cloud-session.js`
- Modify: `miniprogram/app.js`
- Modify: `miniprogram/utils/guards.js`
- Test: `tests/cloud-session.test.js`
- Test: `tests/flow-closure.test.js`

- [ ] **Step 1: 写云会话失败测试**

测试要求：

```js
const {
  createUnknownCloudSession,
  getCloudSpaceRedirect,
  normalizeCloudSession,
} = require('../miniprogram/utils/cloud-session');

test('active cloud session allows private tabs', () => {
  assert.equal(
    getCloudSpaceRedirect({
      status: 'bound',
      space: { _id: 'space-1', status: 'active' },
    }),
    '',
  );
});

test('pending cloud space redirects to waiting', () => {
  assert.equal(
    getCloudSpaceRedirect({
      status: 'bound',
      space: { _id: 'space-1', status: 'pending' },
    }),
    '/pages/waiting/index?spaceId=space-1',
  );
});

test('unbound and closed cloud sessions redirect explicitly', () => {
  assert.equal(
    getCloudSpaceRedirect({ status: 'unbound', space: null }),
    '/pages/welcome/index',
  );
  assert.equal(
    getCloudSpaceRedirect({
      status: 'closed',
      space: { _id: 'space-1', status: 'closed' },
    }),
    '/pages/removed-space/index',
  );
});

test('unknown session has no cloud redirect', () => {
  assert.deepEqual(createUnknownCloudSession(), {
    openid: '',
    space: null,
    status: 'unknown',
  });
  assert.equal(getCloudSpaceRedirect(createUnknownCloudSession()), null);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-session.test.js
```

Expected: FAIL，提示找不到 `miniprogram/utils/cloud-session`。

- [ ] **Step 3: 实现云会话 helper**

`cloud-session.js` 提供：

```js
function createUnknownCloudSession() {
  return {
    openid: '',
    space: null,
    status: 'unknown',
  };
}

function normalizeCloudSession(input) {
  const session = input || {};
  return {
    openid: session.openid || '',
    space: session.space || null,
    status: session.status || 'unknown',
  };
}

function getCloudSpaceRedirect(input) {
  const session = normalizeCloudSession(input);
  const space = session.space;

  if (session.status === 'unknown') {
    return null;
  }
  if (session.status === 'closed' || (space && space.status === 'closed')) {
    return '/pages/removed-space/index';
  }
  if (session.status === 'unbound' || !space) {
    return '/pages/welcome/index';
  }
  if (space.status === 'pending') {
    return `/pages/waiting/index?spaceId=${encodeURIComponent(space._id || '')}`;
  }
  return '';
}

module.exports = {
  createUnknownCloudSession,
  getCloudSpaceRedirect,
  normalizeCloudSession,
};
```

在 `app.js` 初始化并提供：

```js
this.cloudSession = createUnknownCloudSession();

readCloudSession() {
  return this.cloudSession;
},

setCloudSession(session) {
  this.cloudSession = normalizeCloudSession(session);
  return this.cloudSession;
},
```

`guards.js` 先读取 `getCloudSpaceRedirect(app.readCloudSession())`；返回 `null` 时才调用旧的 `getPrivateSpaceRedirect(app.readState())`。

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-session.test.js
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\flow-closure.test.js
```

Expected: PASS。

- [ ] **Step 5: 提交**

```powershell
git add miniprogram/utils/cloud-session.js miniprogram/app.js miniprogram/utils/guards.js tests/cloud-session.test.js tests/flow-closure.test.js
git commit -m "feat: add cloud binding session state"
```

### Task 2: 可复用按钮 loading 状态

**Files:**
- Modify: `miniprogram/components/action-button/index.js`
- Modify: `miniprogram/components/action-button/index.wxml`
- Test: `tests/cloud-binding-pages.test.js`

- [ ] **Step 1: 写失败测试**

```js
test('action button supports loading and prevents duplicate taps', () => {
  expectContains('components/action-button/index.js', 'loading');
  expectContains('components/action-button/index.js', 'this.properties.loading');
  expectContains('components/action-button/index.wxml', 'loading="{{loading}}"');
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: FAIL，因为组件尚无 `loading` 属性。

- [ ] **Step 3: 实现 loading**

组件增加：

```js
loading: {
  type: Boolean,
  value: false,
},
```

点击守卫改成：

```js
if (this.properties.disabled || this.properties.loading) {
  return;
}
```

按钮模板增加：

```xml
loading="{{loading}}"
disabled="{{disabled || loading}}"
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: PASS。

- [ ] **Step 5: 提交**

```powershell
git add miniprogram/components/action-button tests/cloud-binding-pages.test.js
git commit -m "feat: add loading state to action button"
```

### Task 3: 绑定云服务

**Files:**
- Create: `miniprogram/utils/binding-service.js`
- Test: `tests/binding-service.test.js`

- [ ] **Step 1: 写绑定服务失败测试**

使用记录型 `cloudStore` 测试以下行为：

```js
function createApp(options) {
  const settings = options || {};
  const calls = [];
  let cloudSession = {
    openid: '',
    space: null,
    status: 'unknown',
  };

  function record(method, payload, result) {
    calls.push({ method, payload });
    return Promise.resolve(result);
  }

  return {
    calls,
    cloudStore: {
      acceptInvitation(payload) {
        return record('acceptInvitation', payload, settings.acceptResult);
      },
      bootstrap(payload) {
        return record('bootstrap', payload, settings.bootstrapResult);
      },
      createInvitation(payload) {
        return record('createInvitation', payload, settings.invitationResult);
      },
      createSpace(payload) {
        return record('createSpace', payload, settings.spaceResult);
      },
    },
    readCloudSession() {
      return cloudSession;
    },
    setCloudSession(session) {
      cloudSession = session;
      return cloudSession;
    },
  };
}

test('bootstrap stores the returned cloud session', async () => {
  const app = createApp({
    bootstrapResult: {
      openid: 'openid-a',
      space: null,
      status: 'unbound',
    },
  });
  const service = createBindingService(app);

  const result = await service.bootstrap();

  assert.equal(result.status, 'unbound');
  assert.deepEqual(app.readCloudSession(), result);
});

test('create flow creates space before invitation', async () => {
  const app = createApp({
    spaceResult: { space: { _id: 'space-1', status: 'pending' } },
    invitationResult: { invitation: { code: 'ABC123', spaceId: 'space-1' } },
  });
  const service = createBindingService(app);

  const result = await service.createSpaceInvitation({
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    note: '这是只属于你们两个人的小空间。',
  });

  assert.deepEqual(app.calls.map((item) => item.method), [
    'createSpace',
    'createInvitation',
  ]);
  assert.equal(result.invitation.code, 'ABC123');
  assert.equal(app.readCloudSession().space._id, 'space-1');
});

test('accept invitation stores active space', async () => {
  const app = createApp({
    acceptResult: { space: { _id: 'space-1', status: 'active' } },
  });
  const service = createBindingService(app);

  await service.acceptInvitation('ABC123');

  assert.equal(app.readCloudSession().status, 'bound');
  assert.equal(app.readCloudSession().space.status, 'active');
});

test('invitation retry reuses the already-created pending space', async () => {
  const app = createApp({
    invitationResult: { invitation: { code: 'ABC123', spaceId: 'space-1' } },
  });
  app.setCloudSession({
    openid: 'openid-a',
    space: { _id: 'space-1', status: 'pending' },
    status: 'bound',
  });
  const service = createBindingService(app);

  await service.createSpaceInvitation({
    mode: '同城但忙碌',
    names: '小林 和 阿宁',
    note: '这是只属于你们两个人的小空间。',
    spaceId: 'space-1',
  });

  assert.deepEqual(app.calls.map((item) => item.method), [
    'createInvitation',
  ]);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\binding-service.test.js
```

Expected: FAIL，提示找不到 `binding-service`。

- [ ] **Step 3: 实现绑定服务**

对外 API：

```js
function createBindingService(app) {
  function requireCloudStore() {
    if (!app || !app.cloudStore) {
      const error = new Error('云服务尚未准备好');
      error.code = 'CLOUD_NOT_READY';
      throw error;
    }
    return app.cloudStore;
  }

  return {
    async bootstrap() {
      const result = await requireCloudStore().bootstrap();
      app.setCloudSession(result);
      return result;
    },

    async createSpaceInvitation(payload) {
      const { spaceId, ...spacePayload } = payload;
      const currentSession = app.readCloudSession();
      const space = spaceId
        ? currentSession.space || { _id: spaceId, status: 'pending' }
        : (await requireCloudStore().createSpace(spacePayload)).space;
      app.setCloudSession({
        openid: currentSession.openid,
        space,
        status: 'bound',
      });
      try {
        const invitationResult = await requireCloudStore().createInvitation({
          spaceId: space._id,
        });
        return {
          invitation: invitationResult.invitation,
          space,
        };
      } catch (error) {
        error.spaceId = space._id;
        throw error;
      }
    },

    async acceptInvitation(code) {
      const result = await requireCloudStore().acceptInvitation({ code });
      app.setCloudSession({
        openid: app.readCloudSession().openid,
        space: result.space,
        status: 'bound',
      });
      return result;
    },
  };
}
```

额外导出：

```js
function getCloudErrorMessage(error) {
  const messages = {
    CLOUD_NOT_READY: '云服务还没有准备好，请稍后重试',
    INVITE_NOT_FOUND: '这份邀请已经失效',
    INVITE_NOT_PENDING: '这份邀请已经被使用或失效',
    INVITE_CREATOR_CANNOT_ACCEPT: '不能接受自己发出的邀请',
    SPACE_NOT_PENDING: '这个小空间已经不能加入',
  };
  return messages[error && error.code] || (error && error.message) || '刚刚没有成功，请再试一次';
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\binding-service.test.js
```

Expected: PASS。

- [ ] **Step 5: 提交**

```powershell
git add miniprogram/utils/binding-service.js tests/binding-service.test.js
git commit -m "feat: add cloud binding service"
```

### Task 4: 欢迎页与创建空间页接云端

**Files:**
- Modify: `miniprogram/pages/welcome/index.js`
- Modify: `miniprogram/pages/welcome/index.wxml`
- Modify: `miniprogram/pages/create-space/index.js`
- Modify: `miniprogram/pages/create-space/index.wxml`
- Test: `tests/cloud-binding-pages.test.js`

- [ ] **Step 1: 写页面接入失败测试**

测试静态集成约束：

```js
test('welcome bootstraps cloud binding state', () => {
  expectContains('pages/welcome/index.js', 'createBindingService');
  expectContains('pages/welcome/index.js', 'await this.bindingService.bootstrap()');
  expectNotContains('pages/welcome/index.js', 'getApp().readState()');
});

test('create space submits cloud space and invitation flow', () => {
  expectContains('pages/create-space/index.js', 'createSpaceInvitation');
  expectContains('pages/create-space/index.js', 'invitation.code');
  expectContains('pages/create-space/index.js', 'pendingSpaceId');
  expectNotContains('pages/create-space/index.js', 'getApp().patchState');
  expectContains('pages/create-space/index.wxml', 'loading="{{submitting}}"');
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: FAIL。

- [ ] **Step 3: 改造欢迎页**

`onLoad` 创建服务，`onShow` 调用 `bootstrap`：

```js
const { createBindingService, getCloudErrorMessage } = require('../../utils/binding-service');
const { getCloudSpaceRedirect } = require('../../utils/cloud-session');

Page({
  data: {
    loading: false,
  },

  onLoad() {
    this.bindingService = createBindingService(getApp());
  },

  async onShow() {
    if (this.data.loading) {
      return;
    }
    this.setData({ loading: true });
    try {
      const session = await this.bindingService.bootstrap();
      const redirectUrl = getCloudSpaceRedirect(session);
      if (redirectUrl === '') {
        wx.switchTab({ url: '/pages/today/index' });
      } else if (redirectUrl && !redirectUrl.startsWith('/pages/welcome/')) {
        wx.redirectTo({ url: redirectUrl });
      }
    } catch (error) {
      wx.showToast({ icon: 'none', title: getCloudErrorMessage(error) });
    } finally {
      this.setData({ loading: false });
    }
  },
});
```

欢迎页按钮在 bootstrap 期间 disabled。

- [ ] **Step 4: 改造创建空间页**

在页面 `data` 中增加：

```js
pendingSpaceId: '',
submitting: false,
```

`handleNext`：

```js
async handleNext() {
  if (this.data.submitting) {
    return;
  }
  const myName = this.data.myName.trim();
  const partnerName = this.data.partnerName.trim();
  if (!myName || !partnerName) {
    wx.showToast({ icon: 'none', title: '先写下你们怎么称呼彼此' });
    return;
  }

  this.setData({ submitting: true });
  try {
    const result = await this.bindingService.createSpaceInvitation({
      mode: this.data.mode,
      names: `${myName} 和 ${partnerName}`,
      note: '这是只属于你们两个人的小空间。',
      spaceId: this.data.pendingSpaceId,
    });
    const query = [
      `spaceId=${encodeURIComponent(result.space._id)}`,
      `code=${encodeURIComponent(result.invitation.code)}`,
      `myName=${encodeURIComponent(myName)}`,
      `partnerName=${encodeURIComponent(partnerName)}`,
      `mode=${encodeURIComponent(this.data.mode)}`,
    ].join('&');
    wx.navigateTo({ url: `/pages/invite/index?${query}` });
  } catch (error) {
    if (error && error.spaceId) {
      this.setData({ pendingSpaceId: error.spaceId });
    }
    wx.showToast({ icon: 'none', title: getCloudErrorMessage(error) });
  } finally {
    this.setData({ submitting: false });
  }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: PASS。

- [ ] **Step 6: 提交**

```powershell
git add miniprogram/pages/welcome miniprogram/pages/create-space tests/cloud-binding-pages.test.js
git commit -m "feat: connect space creation to cloud"
```

### Task 5: 邀请分享与接受邀请接云端

**Files:**
- Modify: `miniprogram/pages/invite/index.js`
- Modify: `miniprogram/pages/accept-invite/index.js`
- Modify: `miniprogram/pages/accept-invite/index.wxml`
- Test: `tests/cloud-binding-pages.test.js`

- [ ] **Step 1: 写失败测试**

```js
test('invite share path carries the invitation code', () => {
  expectContains('pages/invite/index.js', 'code');
  expectContains('pages/invite/index.js', '/pages/accept-invite/index?code=');
  expectContains('pages/invite/index.js', '/pages/waiting/index?spaceId=');
});

test('accept invite validates code and calls cloud service', () => {
  expectContains('pages/accept-invite/index.js', 'createBindingService');
  expectContains('pages/accept-invite/index.js', 'acceptInvitation(this.data.code)');
  expectContains('pages/accept-invite/index.wxml', 'loading="{{submitting}}"');
  expectContains('pages/accept-invite/index.wxml', 'disabled="{{!code || submitting}}"');
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: FAIL。

- [ ] **Step 3: 改造邀请页**

`onLoad` 保存 `spaceId` 和 `code`，分享：

```js
onShareAppMessage() {
  return {
    path: `/pages/accept-invite/index?code=${encodeURIComponent(this.data.code)}`,
    title: `${this.data.myName} 邀请你打开一个小空间`,
  };
}
```

进入等待页：

```js
wx.navigateTo({
  url: `/pages/waiting/index?spaceId=${encodeURIComponent(this.data.spaceId)}`,
});
```

- [ ] **Step 4: 改造接受邀请页**

读取分享参数并调用服务：

```js
onLoad(query) {
  this.bindingService = createBindingService(getApp());
  this.setData({
    code: decodeURIComponent(query.code || '').trim().toUpperCase(),
  });
},

async handleAccept() {
  if (!this.data.code || this.data.submitting) {
    wx.showToast({ icon: 'none', title: '这份邀请缺少有效信息' });
    return;
  }
  this.setData({ submitting: true });
  try {
    await this.bindingService.acceptInvitation(this.data.code);
    wx.redirectTo({ url: '/pages/bind-success/index' });
  } catch (error) {
    wx.showToast({ icon: 'none', title: getCloudErrorMessage(error) });
  } finally {
    this.setData({ submitting: false });
  }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: PASS。

- [ ] **Step 6: 提交**

```powershell
git add miniprogram/pages/invite miniprogram/pages/accept-invite tests/cloud-binding-pages.test.js
git commit -m "feat: connect invitation sharing and acceptance"
```

### Task 6: 等待确认、绑定成功与守卫闭环

**Files:**
- Modify: `miniprogram/pages/waiting/index.js`
- Modify: `miniprogram/pages/waiting/index.wxml`
- Modify: `miniprogram/pages/bind-success/index.js`
- Test: `tests/cloud-binding-pages.test.js`
- Test: `tests/flow-closure.test.js`

- [ ] **Step 1: 写失败测试**

```js
test('waiting page verifies active space before continuing', () => {
  expectContains('pages/waiting/index.js', 'await this.bindingService.bootstrap()');
  expectContains('pages/waiting/index.js', "session.space.status === 'active'");
  expectContains('pages/waiting/index.wxml', 'loading="{{checking}}"');
});

test('bind success does not mutate local binding state', () => {
  expectNotContains('pages/bind-success/index.js', 'patchState');
  expectNotContains('pages/bind-success/index.js', 'isBound');
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
```

Expected: FAIL。

- [ ] **Step 3: 改造等待页**

```js
async handleDone() {
  if (this.data.checking) {
    return;
  }
  this.setData({ checking: true });
  try {
    const session = await this.bindingService.bootstrap();
    if (session.space && session.space.status === 'active') {
      wx.redirectTo({ url: '/pages/bind-success/index' });
      return;
    }
    wx.showToast({ icon: 'none', title: 'TA 还没有接受邀请' });
  } catch (error) {
    wx.showToast({ icon: 'none', title: getCloudErrorMessage(error) });
  } finally {
    this.setData({ checking: false });
  }
}
```

- [ ] **Step 4: 清理绑定成功页本地写入**

删除 `onShow()` 中的 `readState()`、`patchState()` 和 `isBound` 修改，只保留进入今日、愿望池的导航方法。

- [ ] **Step 5: 运行测试确认通过**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\cloud-binding-pages.test.js
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tests\flow-closure.test.js
```

Expected: PASS。

- [ ] **Step 6: 提交**

```powershell
git add miniprogram/pages/waiting miniprogram/pages/bind-success tests/cloud-binding-pages.test.js tests/flow-closure.test.js
git commit -m "feat: complete cloud binding navigation"
```

### Task 7: 全量验证、部署与双账号 QA

**Files:**
- Modify: `docs/prd/云函数部署与开发者工具QA-v0.1.md`
- Modify: `docs/prd/后端云开发实施路线-v0.1.md`

- [ ] **Step 1: 运行全部 JS 语法检查**

```powershell
$node = 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$files = Get-ChildItem -Path .\miniprogram, .\cloudfunctions, .\tests -Recurse -Filter *.js
foreach ($file in $files) {
  & $node --check $file.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Write-Output "syntax checked $($files.Count) js files"
```

Expected: exit code 0。

- [ ] **Step 2: 运行全部测试**

```powershell
$node = 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$tests = Get-ChildItem -Path .\tests -Filter *.test.js | Sort-Object Name
foreach ($test in $tests) {
  & $node $test.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Write-Output "ran $($tests.Count) test files"
```

Expected: 所有测试通过。

- [ ] **Step 3: 部署最新 api 云函数**

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-api-cloudfunction.ps1 -Port 46320
```

Expected: `success: true`，随后 `cloud functions info` 显示 `api` 为 `Active`。

- [ ] **Step 4: 微信开发者工具双账号 QA**

1. A 清除本地缓存后进入欢迎页。
2. A 创建空间，确认 `spaces`、`space_members`、`invitations` 出现记录。
3. A 分享邀请卡片，确认路径包含 `code`。
4. B 从卡片打开并接受邀请。
5. 确认 `invitations.status` 为 `accepted`，`spaces.status` 为 `active`。
6. A 在等待页点击继续。
7. A/B Console 分别调用 `user.bootstrap`，确认 `space._id` 相同。

- [ ] **Step 5: 更新 PRD 状态**

记录：

- 绑定主链路已从本地 mock 迁移到云端。
- 双账号 QA 的实际结果。
- 下一阶段为今日小行动云端迁移。

- [ ] **Step 6: 最终提交**

```powershell
git add docs/prd/云函数部署与开发者工具QA-v0.1.md docs/prd/后端云开发实施路线-v0.1.md
git commit -m "docs: record cloud binding flow verification"
```

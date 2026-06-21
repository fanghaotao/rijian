# 情侣绑定云端闭环设计

## 目标

把当前演示用的本地绑定流程迁移到腾讯云开发，让两个真实微信账号完成：

> 未绑定 -> 创建空间 -> 生成邀请 -> 微信分享 -> 接受邀请 -> 双方进入同一空间

本阶段只迁移绑定主链路，不同时迁移今日行动、愿望池、时间线和“我们”页的数据。

## 范围

涉及页面：

- `welcome`
- `create-space`
- `invite`
- `waiting`
- `accept-invite`
- `bind-success`

涉及云端 action：

- `user.bootstrap`
- `space.create`
- `invitation.create`
- `invitation.accept`

## 页面与数据流

### 欢迎页

页面显示时调用 `cloudStore.bootstrap()`。

- `status: "unbound"`：停留欢迎页。
- `status: "bound"` 且空间为 `pending`：进入等待页。
- `status: "bound"` 且空间为 `active`：进入今日 Tab。
- `status: "closed"`：进入已解除页面。
- 请求失败：保留欢迎页并显示可重试提示，不回退到本地绑定状态。

### 创建空间

用户填写双方称呼和相处状态后调用：

```js
cloudStore.createSpace({
  names,
  mode,
  note
})
```

成功后取得 `space._id`，立即调用：

```js
cloudStore.createInvitation({
  spaceId: space._id
})
```

成功后进入邀请页，并携带 `spaceId`、邀请 `code`、称呼和相处状态。

任何一步失败都停留当前页，按钮恢复可点击，并显示错误提示。禁止只创建本地假空间。

如果空间创建成功、邀请创建失败，页面保留已创建的 `spaceId`。用户重试时只重新调用 `invitation.create`，不重复创建空间。

### 邀请页

微信分享卡片路径必须携带邀请 code：

```text
/pages/accept-invite/index?code=ABC123
```

页面保存后端返回的 `spaceId` 和 `code`。用户点击“已发给 TA”后进入等待页，等待页携带 `spaceId`。

### 接受邀请页

页面从分享路径读取 `code`。没有 code 时禁止接受，并提示邀请无效。

点击接受后调用：

```js
cloudStore.acceptInvitation({ code })
```

成功后进入绑定成功页。失败时按后端错误展示提示，包括邀请不存在、已使用、已过期或不能接受自己创建的邀请。

第一版不新增邀请详情查询接口，因此接受前继续使用通用邀请说明；创建者称呼等详情在后续版本补充。

### 等待页

点击“TA 已接受，继续”时重新调用 `cloudStore.bootstrap()`：

- 空间为 `active`：进入绑定成功页。
- 空间仍为 `pending`：提示“TA 还没有接受邀请”。
- 空间不存在或请求失败：保留页面并提示重试。

第一版不做实时监听和自动轮询，避免增加无必要的云调用。用户主动点击确认即可。

### 绑定成功页

绑定成功页不再修改本地 `space.isBound`。它只展示成功状态，并提供进入今日或愿望池的入口。

进入主 Tab 后，现有页面暂时仍使用本地业务数据；下一阶段再迁移今日行动。

## 应用状态边界

`app.js` 保留本地 store，供尚未迁移的页面继续运行；同时新增轻量云会话状态，保存最近一次 bootstrap 结果：

```js
cloudSession: {
  openid: '',
  space: null,
  status: 'unknown'
}
```

绑定流程只信任云端会话判断绑定状态，不读取或写入本地 `space.isBound`。

现有四个主 Tab 的守卫在本阶段做最小兼容改造：

- `cloudSession.status === "bound"` 且云端空间为 `active`：允许进入。
- `cloudSession.status === "closed"`：进入已解除页面。
- `cloudSession.status === "unbound"`：进入欢迎页。
- `cloudSession.status === "unknown"`：兼容读取旧本地状态，避免尚未迁移页面启动时闪退。

守卫本身不发起异步请求；欢迎页、等待页和接受邀请成功流程负责刷新 `cloudSession`。下一阶段迁移今日页时，再把主 Tab 的页面数据切换为云端接口。

## 交互状态

所有提交按钮具备：

- `loading`：请求期间防止重复提交。
- `disabled`：缺少必要输入或邀请 code 时不可提交。
- 错误提示：使用 `wx.showToast({ icon: "none" })`。

页面跳转只发生在云端 action 成功后。

## 安全规则

- openid 只来自 `cloud.getWXContext()`。
- 小程序端不能传入或伪造 openid。
- 分享链接只携带随机邀请 code，不携带 openid。
- 接受邀请仍由云函数校验创建者、邀请状态和空间状态。
- 数据库集合保持“小程序端不可直接读写”，所有绑定操作经过云函数。

## 测试

自动测试覆盖：

- 欢迎页按 bootstrap 状态路由。
- 创建空间成功后继续创建邀请。
- 创建邀请失败时不进入邀请页。
- 分享路径包含邀请 code。
- 接受页缺少 code 时拒绝提交。
- 接受邀请成功后进入绑定成功页。
- 等待页仅在空间变为 active 后继续。
- 绑定成功页不再写本地绑定状态。
- 私密空间守卫优先使用云会话状态，并在云会话未知时兼容本地状态。

开发者工具双账号 QA：

1. A 打开小程序，bootstrap 返回 `unbound`。
2. A 创建空间并分享邀请。
3. B 从分享卡片进入并接受。
4. B bootstrap 返回该 active 空间。
5. A 在等待页点击继续，bootstrap 返回同一个 active 空间。
6. A/B 读取到相同的 `space._id`。

## 暂不处理

- 邀请详情查询和接受页动态展示创建者资料。
- 邀请取消、重新生成和过期后的页面闭环。
- 等待页实时监听或轮询。
- 主 Tab 全量云端数据迁移。
- 一个用户多个情侣空间。

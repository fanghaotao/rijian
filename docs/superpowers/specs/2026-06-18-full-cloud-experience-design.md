# 剩余业务全量云端迁移设计

## 目标

在情侣绑定云端闭环已经通过真实双账号验收的基础上，把剩余 P0 页面从本地 mock/store 迁移到腾讯云开发，让两个账号可以真实体验：

> 今日小行动 -> 留下记录 -> 对方回应 -> 时间线归档  
> 愿望池 -> 今天就做 -> 完成  
> 重要日子、提醒设置、关闭空间

本轮完成后，本地 store 只保留尚未删除的演示数据和兼容代码，不再作为 P0 业务数据来源。

## 总体架构

页面不直接拼接云函数 action，也不直接处理云端 `_id`。

数据路径：

```text
页面
  -> 领域服务
  -> cloud-store
  -> cloud-api
  -> api 云函数
  -> 云数据库 / 云存储
```

新增四组领域服务：

- `today-service`：今日状态、待回应、提交、补充、回应和图片上传。
- `wish-service`：愿望列表、新增、状态更新和推进到今天。
- `timeline-service`：时间线列表、详情和待回应记录。
- `space-service`：空间资料、重要日子、提醒设置和关闭空间。

公共适配层负责：

- `_id` 转换为页面使用的 `id`。
- 云端 media 转换为页面可预览的数据。
- 读取当前 `spaceId` 和 `openid`。
- 统一业务错误文案。

## 后端修复

### `today.change`

当前实现复用了 `today.accept`，会把“换一个推荐”直接写成 `accepted`。

修复后：

- `today.change` 接收新的 `dailyAction`。
- 写入 `today_states` 时状态保持 `idle`。
- 不生成时间线记录。
- 只有用户点击“接受”时才进入 `accepted`。

### 当前空间选择

一个用户关闭旧空间后可以创建新空间。`user.bootstrap` 查找成员关系时必须：

1. 优先返回 `active` 空间。
2. 其次返回 `pending` 空间。
3. 最后才返回最近的 `closed` 空间。

避免旧 closed 空间遮住新空间。

### 今日待回应语义

`record.list` 返回同一空间全部记录后，前端依据：

- `status === "pending_partner"`
- `createdBy`
- 当前 `openid`

推导：

- `createdBy === openid`：我已留下，等待 TA。
- `createdBy !== openid`：TA 已留下，轮到我回应。

本轮不新增单独的 pending-record 接口。

## 数据适配

### 标准 ID

页面统一使用：

```js
{
  id: cloudDocument._id
}
```

服务调用云函数时再传回原 ID：

```js
{
  wishId: wish.id,
  recordId: record.id,
  dayId: day.id
}
```

### 时间线记录

标准页面记录：

```js
{
  id,
  date,
  title,
  source,
  status,
  mood,
  media: [
    {
      fileID,
      type,
      previewUrl
    }
  ],
  traces,
  wishId,
  createdBy
}
```

云存储 `fileID` 可直接用于 `wx.previewImage`。如果运行环境需要临时链接，服务层使用 `wx.cloud.getTempFileURL` 批量转换并填入 `previewUrl`；转换失败时继续保留 `fileID`。

## 今日小行动

### 首页加载

今日页显示时并行读取：

- `today.get`
- `record.list`

如果云端今日状态为 `idle` 且没有 `dailyAction`，使用本地任务库选择一个系统推荐，仅用于展示，不立刻写数据库。

页面根据 today state 和待回应记录生成：

- `recommendation`
- `accepted`
- `waiting_partner`
- `pending_me`
- `saved`

### 换一个

从本地任务库选择不同任务，调用修复后的 `today.change`，云端保持 `idle`。

### 接受

调用 `today.accept`，写入任务并进入 `accepted`，然后打开完成页。

### 完成与补充

完成页先上传本地图片：

```js
wx.cloud.uploadFile
```

随后：

- 首次完成调用 `today.submit`。
- “再补一句”调用 `today.append`。
- 成功后调用 `media.register` 登记 media asset。

记录本身已保存 fileID，因此 `media.register` 失败时：

- 不撤销已经成功的记录。
- 提示“记录已保存，图片索引稍后补充”。
- 时间线仍可通过记录中的 fileID 查看图片。

### 回应

回应页加载 `record.get`，提交时上传图片并调用 `today.respond`。

“我看见了”与“补上我这一半”共用接口：

- 一键回应使用默认 `responseText: "我看见了"`。
- 用户补充时提交输入文字、心情和图片。

成功后今日状态进入 `saved`。

## 愿望池

### 列表与详情

- `wish.list` 获取全部愿望。
- 页面按 status 判断可操作状态。
- 详情页从已加载列表查找；刷新或直接进入详情时重新调用 `wish.list`。

### 新增

调用 `wish.create`，成功后进入真实愿望详情。

### 状态操作

调用 `wish.updateStatus`：

- `paused`
- `done`
- `active`

### 今天就做

调用 `today.startFromWish`。

成功后：

- 愿望变为 `picked_today`。
- 今日状态进入 `accepted`。
- 跳转今日完成页。

后端继续负责阻止未完成今日行动被覆盖。

## 时间线

### 列表

调用 `record.list`，服务层转换 ID、媒体和 createdBy。

列表顶部展示当前用户需要回应的 pending record；自己创建且等待对方的记录保留在普通时间线中，不显示“回应”按钮。

### 详情

调用 `record.get`。

详情展示：

- 双方 traces
- 心情
- 图片
- 日期与来源

只有记录处于 `pending_partner` 且不是当前用户创建时，展示回应入口。

## 我们与设置

### 我们页

并行读取：

- 当前 `cloudSession.space`
- `importantDay.list`
- `record.list`

展示空间资料、首个重要日子和最近记录。

### 重要日子

- 新增和编辑统一调用 `importantDay.upsert`。
- 编辑页通过 `importantDay.list` 找到对应 day。

### 提醒设置

- 加载调用 `reminder.get`。
- 保存调用 `reminder.update`。

本轮只持久化设置，不接微信订阅消息发送。

### 关闭空间

调用 `space.close`。

成功后：

- 更新 `cloudSession` 为 closed。
- 跳转已解除页。
- 已解除页创建新空间时清空本地云会话并回到欢迎页。

云端数据不物理删除。

## 页面交互标准

所有异步页面遵循：

- 加载期间显示轻量 loading。
- 写入期间按钮禁用，防重复提交。
- 云端成功后才跳转或刷新。
- 错误使用 `wx.showToast({ icon: "none" })`。
- 页面 `onShow` 可重新请求，确保从子页面返回后数据刷新。
- 不使用本地 store 做成功兜底或双写。

## 安全边界

- openid 仅来自 `cloud.getWXContext()`。
- 所有共同数据写入经过云函数成员校验。
- 页面不直接访问云数据库集合。
- 所有 action 必须携带当前 `spaceId`。
- 图片目录按 `spaceId/recordId/date` 组织。
- 关闭空间后，云函数拒绝业务写入。

## 自动测试

新增测试覆盖：

- 云文档适配 `_id -> id`。
- 今日组合状态和待回应归属判断。
- `today.change` 保持 idle。
- bootstrap 优先 active/pending 空间。
- 图片上传后记录携带 fileID。
- media.register 失败不撤销记录。
- 愿望 CRUD 和今天就做页面接入。
- 时间线列表与详情接入。
- 重要日子、提醒和关闭空间接入。
- P0 页面不再调用本地业务写入方法。

保留并运行现有所有测试。

## 真实体验 QA

两个账号完成：

1. A 接受今日推荐并留下文字、心情和图片。
2. B 打开后看到待回应，完成一键回应或补充回应。
3. A/B 时间线看到同一条完整记录和图片。
4. A 新增愿望，B 可以看到。
5. B 把愿望推进到今天并完成。
6. A 新增重要日子，B 的“我们”页可以看到。
7. 修改提醒设置，退出再进入后仍保留。
8. 关闭空间后，两端写操作被拒绝。

## 版本交付

- 云函数重新部署到 `cloud1-d7g5ci6sybc6a9fbf`。
- 小程序上传为开发版本 `0.1.1`。
- 用户在微信公众平台将 `0.1.1` 设为体验版。
- 双账号 QA 通过后，进入体验问题修复。

## 暂不处理

- 离线编辑和冲突合并。
- 实时数据库监听。
- 微信订阅消息实际推送。
- 图片删除和云存储清理。
- 多情侣空间切换。
- 数据导出和批量删除。

# 剩余业务全量云端迁移 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 移除 P0 主体验对本地 mock/store 的依赖，让今日行动、愿望池、时间线、我们与设置全部使用腾讯云开发数据。

**Architecture:** 新增云文档适配与四个领域服务，页面只负责 UI 状态和导航。后端先修正 `today.change` 与当前空间选择，再逐组迁移页面；图片先上传云存储，再随记录写入并登记 media asset。

**Tech Stack:** 原生微信小程序、腾讯云开发、Node.js 自定义测试 harness、PowerShell 微信开发者工具 CLI。

---

### Task 1: 修复后端状态语义

**Files:**
- Modify: `cloudfunctions/api/modules/today-records.js`
- Modify: `cloudfunctions/api/modules/spaces.js`
- Test: `tests/cloud-api-today-actions.test.js`
- Test: `tests/cloud-api-space.test.js`

- [ ] 写失败测试：`today.change` 写入新推荐后状态为 `idle`。
- [ ] 写失败测试：同一用户同时存在 closed 与 pending/active membership 时优先返回 pending/active。
- [ ] 运行两个测试文件，确认失败原因对应旧实现。
- [ ] 实现 `setIdleToday`，让 `changeToday` 不再复用 `acceptToday`。
- [ ] 对 memberships 按空间状态优先级 `active > pending > closed` 选择。
- [ ] 运行测试确认通过。

### Task 2: 云文档适配与领域服务

**Files:**
- Create: `miniprogram/utils/cloud-docs.js`
- Create: `miniprogram/utils/today-service.js`
- Create: `miniprogram/utils/wish-service.js`
- Create: `miniprogram/utils/timeline-service.js`
- Create: `miniprogram/utils/space-service.js`
- Modify: `miniprogram/app.js`
- Test: `tests/cloud-docs.test.js`
- Test: `tests/cloud-domain-services.test.js`

- [ ] 写失败测试：`_id` 统一转换为 `id`，media 保留 `fileID` 和可预览 URL。
- [ ] 写失败测试：领域服务自动携带 cloudSession 的 `spaceId` 和 `openid`。
- [ ] 写失败测试：今日加载并行合并 today 与 records，并正确区分 `pending_me` / `waiting_partner`。
- [ ] 写失败测试：图片上传后调用 submit/respond，再调用 `media.register`；登记失败不推翻主记录。
- [ ] 实现公共适配与四个领域服务。
- [ ] 在 `app.js` 初始化并暴露领域服务。
- [ ] 运行服务测试确认通过。

### Task 3: 今日行动全流程迁移

**Files:**
- Modify: `miniprogram/pages/today/index.js`
- Modify: `miniprogram/pages/action-detail/index.js`
- Modify: `miniprogram/pages/action-complete/index.js`
- Modify: `miniprogram/pages/action-saved/index.js`
- Modify: `miniprogram/pages/respond/index.js`
- Modify: 对应 WXML 的 loading/disabled 绑定
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写失败测试：上述页面不再调用本地 store 写入。
- [ ] 今日页从 `todayService.load()` 读取数据。
- [ ] 接受、换一个、提交、补充、回应全部调用 today service。
- [ ] 完成页和回应页上传最多 3 张图片。
- [ ] 保存页通过 `record.get` 读取记录。
- [ ] 运行页面集成测试。

### Task 4: 愿望池迁移

**Files:**
- Modify: `miniprogram/pages/wishes/index.js`
- Modify: `miniprogram/pages/add-wish/index.js`
- Modify: `miniprogram/pages/wish-detail/index.js`
- Modify: `miniprogram/pages/pick-wish/index.js`
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写失败测试：愿望页面不再调用 `readState/upsertWish/updateWishStatus/patchState`。
- [ ] 列表与详情使用 `wish.list`。
- [ ] 新增使用 `wish.create`。
- [ ] 搁置、完成、恢复使用 `wish.updateStatus`。
- [ ] 今天就做使用 `today.startFromWish`。
- [ ] 运行页面集成测试。

### Task 5: 时间线迁移

**Files:**
- Modify: `miniprogram/pages/timeline/index.js`
- Modify: `miniprogram/pages/timeline-detail/index.js`
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写失败测试：时间线页面不再读取本地 state。
- [ ] 列表调用 `record.list` 并分组。
- [ ] 仅展示属于当前用户的待回应入口。
- [ ] 详情调用 `record.get`，展示 mood、traces 和云图片。
- [ ] 运行页面集成测试。

### Task 6: 我们、重要日子、提醒和关闭空间迁移

**Files:**
- Modify: `miniprogram/pages/us/index.js`
- Modify: `miniprogram/pages/important-day-edit/index.js`
- Modify: `miniprogram/pages/reminder-settings/index.js`
- Modify: `miniprogram/pages/close-space/index.js`
- Modify: `miniprogram/pages/removed-space/index.js`
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写失败测试：这些页面不再调用本地业务读写。
- [ ] 我们页并行加载空间、重要日子和最近记录。
- [ ] 重要日子使用 list/upsert。
- [ ] 提醒使用 get/update。
- [ ] 关闭空间使用 `space.close` 并更新 cloudSession。
- [ ] 已解除页清空 cloudSession 后进入欢迎页。
- [ ] 运行页面集成测试。

### Task 7: 全量验证与体验版

**Files:**
- Modify: `docs/prd/后端云开发实施路线-v0.1.md`
- Modify: `docs/prd/云函数部署与开发者工具QA-v0.1.md`

- [ ] 检查所有 JS 语法。
- [ ] 运行全部测试。
- [ ] 搜索 P0 页面，确认无本地业务读写残留。
- [ ] 部署最新 `api` 云函数。
- [ ] 查询云函数状态为 `Active`。
- [ ] 上传小程序开发版本 `0.1.1`。
- [ ] 记录双账号体验 QA 步骤。

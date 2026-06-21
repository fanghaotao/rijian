# 今日小行动核心闭环补全 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 补齐 04:00 业务日、跨日自然归档、自定义小行动和四种回应语义，让今日主流程符合既有 V0.1 PRD。

**Architecture:** 日期规则集中在云函数时间模块；今日记录模块负责状态和待续愿望的原子语义；前端继续通过 today service 调用云端，不在页面复制业务规则。自定义行动复用 `today.accept`，避免新增没有必要的后端 action。

**Tech Stack:** 原生微信小程序、腾讯云开发、Node.js 自定义测试 harness。

---

### Task 1: 业务日与跨日归档

**Files:**
- Modify: `cloudfunctions/api/modules/time.js`
- Modify: `cloudfunctions/api/modules/today-records.js`
- Modify: `miniprogram/utils/cloud-docs.js`
- Test: `tests/cloud-api-today-records.test.js`
- Test: `tests/cloud-domain-services.test.js`

- [ ] 写业务日 `03:59/04:00` 边界失败测试。
- [ ] 写旧 `pending_partner` 记录加载后变为 `archived` 的失败测试。
- [ ] 运行两个测试文件，确认因缺少业务日和归档逻辑而失败。
- [ ] 在 `time.js` 实现 `getBusinessDateText`。
- [ ] 在读取今日状态和时间线前懒归档旧记录。
- [ ] 在前端标准化记录中保留已归档记录的可回应归属。
- [ ] 重新运行两个测试文件并确认通过。

### Task 2: 自定义小行动

**Files:**
- Modify: `miniprogram/app.json`
- Create: `miniprogram/pages/custom-action/index.js`
- Create: `miniprogram/pages/custom-action/index.json`
- Create: `miniprogram/pages/custom-action/index.wxml`
- Create: `miniprogram/pages/custom-action/index.wxss`
- Modify: `miniprogram/pages/today/index.js`
- Modify: `miniprogram/pages/today/index.wxml`
- Modify: `miniprogram/components/today-action-card/index.js`
- Modify: `miniprogram/components/today-action-card/index.wxml`
- Test: `tests/manifest.test.js`
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写页面注册、首页入口、20 字限制和 `todayService.accept` 调用的失败测试。
- [ ] 运行两个测试文件并确认失败原因正确。
- [ ] 新增自定义行动页面，复用现有导航、输入和按钮组件。
- [ ] 首页推荐态增加“自定义”入口。
- [ ] 创建后调用 `todayService.accept` 并跳转完成页。
- [ ] 重新运行两个测试文件并确认通过。

### Task 3: 四种回应语义

**Files:**
- Modify: `cloudfunctions/api/modules/today-records.js`
- Modify: `miniprogram/utils/today-service.js`
- Modify: `miniprogram/utils/cloud-docs.js`
- Modify: `miniprogram/pages/respond/index.js`
- Modify: `miniprogram/pages/respond/index.wxml`
- Modify: `miniprogram/pages/respond/index.wxss`
- Modify: `miniprogram/components/pending-response-card/index.js`
- Modify: `miniprogram/components/pending-response-card/index.wxml`
- Modify: `miniprogram/components/timeline-record-card/index.wxml`
- Modify: `miniprogram/pages/timeline-detail/index.wxml`
- Test: `tests/cloud-api-today-records.test.js`
- Test: `tests/cloud-domain-services.test.js`
- Test: `tests/cloud-experience-pages.test.js`

- [ ] 写 `seen/completed/note/later` 的失败测试。
- [ ] 写自己回应自己、重复回应被拒绝的失败测试。
- [ ] 写 `later` 创建或恢复 `continued` 愿望且不重复创建的失败测试。
- [ ] 运行三个测试文件并确认失败原因正确。
- [ ] 后端按 `responseType` 更新记录、今日状态和来源愿望。
- [ ] service 透传 `responseType`，页面增加快捷回应选择。
- [ ] 时间线补齐已共同完成和已归档标签。
- [ ] 重新运行三个测试文件并确认通过。

### Task 4: 文档与定向验证

**Files:**
- Modify: `docs/prd/后端云开发数据与接口设计-v0.1.md`
- Modify: `docs/prd/项目开发交接-v0.1.md`

- [ ] 更新业务日、记录状态、`responseType` 和待续愿望字段。
- [ ] 对本轮修改的 JavaScript 文件运行语法检查。
- [ ] 只运行本计划涉及的测试文件，不做全量回归。
- [ ] 记录仍待推进的 P0 缺口：自己内容管理、愿望轻回应、本周候选、相处偏好。


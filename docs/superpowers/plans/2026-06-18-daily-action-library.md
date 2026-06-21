# 正式今日小行动任务库与推荐规则 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 48 条产品任务迁移为正式数据模块，并让今日推荐按空间模式和星期场景稳定筛选。

**Architecture:** 任务内容、纯推荐算法和云端 today service 分层。推荐器不依赖微信 API，便于用 Node 测试；today service 只在云端当天没有已保存推荐时选择任务。

**Tech Stack:** 原生微信小程序、CommonJS、Node.js 自定义测试 harness。

---

### Task 1: 正式任务库

**Files:**
- Create: `miniprogram/data/daily-actions.js`
- Create: `tests/daily-action-library.test.js`

- [ ] 写失败测试，要求任务数为 48、ID 唯一、字段完整。
- [ ] 运行 `daily-action-library.test.js`，确认因模块不存在失败。
- [ ] 按《今日小行动任务库 V0.2》录入 48 条任务。
- [ ] 重新运行测试并确认通过。

### Task 2: 推荐规则

**Files:**
- Create: `miniprogram/utils/action-recommender.js`
- Modify: `tests/daily-action-library.test.js`

- [ ] 写同城/半异地筛选失败测试。
- [ ] 写工作日、周五、周末优先级失败测试。
- [ ] 写关系类降频、日期稳定和换一个不重复失败测试。
- [ ] 运行测试，确认因推荐器不存在失败。
- [ ] 实现纯函数候选池、稳定选择和下一个推荐。
- [ ] 重新运行测试并确认通过。

### Task 3: 接入 today service

**Files:**
- Modify: `miniprogram/utils/today-service.js`
- Modify: `tests/cloud-domain-services.test.js`
- Modify: `tests/cloud-experience-pages.test.js`

- [ ] 写失败测试，要求 today service 根据 `cloudSession.space.mode` 选择推荐。
- [ ] 写静态失败测试，禁止 `today-service.js` 引用 `data/mock.js`。
- [ ] 运行两个测试文件并确认失败。
- [ ] 用推荐器替换 mock 和 3 条硬编码推荐。
- [ ] 确保云端已有 `dailyAction` 时不重新推荐。
- [ ] 重新运行两个测试文件并确认通过。

### Task 4: 文档与定向验证

**Files:**
- Modify: `docs/prd/项目开发交接-v0.1.md`

- [ ] 更新正式任务库和推荐规则状态。
- [ ] 检查新增及修改 JavaScript 文件语法。
- [ ] 只运行任务库、领域服务、页面约束和今日状态相关测试，不做全量回归。


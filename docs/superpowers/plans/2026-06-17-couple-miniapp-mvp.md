# Couple Mini Program MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first native WeChat Mini Program implementation for the couple space MVP P0 front-end loop.

**Architecture:** Use a native WeChat Mini Program with local mock data, reusable components, and pure state helpers. Keep backend, login, storage, and real invitation persistence out of this slice so the P0 front-end loop can be verified quickly.

**Tech Stack:** WeChat Mini Program, JavaScript CommonJS, WXML, WXSS, Node.js script tests.

---

### Task 1: Test Harness And State Tests

**Files:**
- Create: `tests/_harness.js`
- Create: `tests/state.test.js`
- Create: `tests/manifest.test.js`

- [x] **Step 1: Write a local test harness**

Create `tests/_harness.js` with a tiny `test(name, fn)` registry and `run()` function using `node:assert/strict`.

- [x] **Step 2: Write failing state tests**

Cover today priority, idle recommendation, gentle waiting copy, wish picking, timeline grouping, and immutable one-tap response.

- [x] **Step 3: Write failing manifest tests**

Assert `miniprogram/app.json` contains binding prerequisite pages, the five P0 core pages, privacy/close pages, four product tabs, and all component units.

- [x] **Step 4: Run tests and verify RED**

Run:

```powershell
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' 'tests\state.test.js'
& 'C:\Users\s\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' 'tests\manifest.test.js'
```

Expected before implementation: missing `miniprogram/utils/state` and missing `miniprogram/app.json`.

### Task 2: Mini Program Shell And State Core

**Files:**
- Create: `project.config.json`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/sitemap.json`
- Create: `miniprogram/data/mock.js`
- Create: `miniprogram/utils/state.js`

- [x] **Step 1: Add native WeChat Mini Program config**

Create the `miniprogram/` root and declare binding, Today, Respond, Wishes, Timeline, Us, Privacy, Close, and Removed pages in `app.json`.

- [x] **Step 2: Add global style tokens**

Put the V0.1 visual tokens into `app.wxss`: warm canvas, paper cards, note cards, typography, spacing, and card radii.

- [x] **Step 3: Add mock data**

Create one daily action, one pending record, three wishes, two timeline records, one space profile, and one important day.

- [x] **Step 4: Implement pure state helpers**

Implement `resolveTodayViewModel`, `pickWishCandidate`, `groupTimelineRecords`, and `applyRecordResponse`.

### Task 3: Reusable Components

**Files:**
- Create component units under `miniprogram/components/`.

- [x] **Step 1: Add primitive components**

Create `action-button` and `status-chip`.

- [x] **Step 2: Add relationship-action components**

Create `today-action-card` and `pending-response-card`.

- [x] **Step 3: Add wish, timeline, and settings components**

Create `wish-candidate-card`, `wish-row`, `timeline-record-card`, `space-identity-card`, `important-day-card`, and `setting-row`.

### Task 4: Core Pages

**Files:**
- Create: `miniprogram/pages/today/index.*`
- Create: `miniprogram/pages/respond/index.*`
- Create: `miniprogram/pages/wishes/index.*`
- Create: `miniprogram/pages/timeline/index.*`
- Create: `miniprogram/pages/us/index.*`

- [x] **Step 1: Implement Today page**

Use `resolveTodayViewModel` and `today-action-card` to display pending, idle, accepted, waiting, and saved states.

- [x] **Step 2: Implement Respond page**

Use `pending-response-card`, one text area, and one submit action to create a responded record locally.

- [x] **Step 3: Implement Wishes page**

Use `pickWishCandidate`, `wish-candidate-card`, and `wish-row` to push a wish into today's action.

- [x] **Step 4: Implement Timeline page**

Use `groupTimelineRecords` and `timeline-record-card` to render date groups and a soft pending entry.

- [x] **Step 5: Implement Us page**

Use identity, important day, recent record, and setting row components.

### Task 5: Binding, Privacy, And Close Pages

**Files:**
- Create: `miniprogram/pages/welcome/index.*`
- Create: `miniprogram/pages/create-space/index.*`
- Create: `miniprogram/pages/invite/index.*`
- Create: `miniprogram/pages/waiting/index.*`
- Create: `miniprogram/pages/accept-invite/index.*`
- Create: `miniprogram/pages/bind-success/index.*`
- Create: `miniprogram/pages/privacy-data/index.*`
- Create: `miniprogram/pages/close-space/index.*`
- Create: `miniprogram/pages/removed-space/index.*`
- Modify: `miniprogram/app.json`
- Modify: `miniprogram/pages/us/index.js`

- [x] **Step 1: Implement binding prerequisite pages**

Create the welcome, create-space, invite, waiting, accept-invite, and bind-success pages. Put these before the private-space tabs in `app.json`.

- [x] **Step 2: Implement privacy and close-space pages**

Create privacy-data, close-space, and removed-space pages. Wire the Us page settings rows to navigate to privacy and close-space pages.

- [x] **Step 3: Verify route coverage**

Run `tests/manifest.test.js` and confirm the test reports 3/3 passing.

### Task 6: Docs And Verification

**Files:**
- Create: `docs/prd/开发设计-v0.1.md`
- Modify: `docs/prd/README.md`

- [x] **Step 1: Write the technical design PRD**

Record architecture, routes, components, state helpers, data model, implementation scope, and verification commands.

- [x] **Step 2: Update the PRD index**

Add `开发设计-v0.1.md` and adjust the next-step list.

- [x] **Step 3: Run verification**

Run both Node script tests and confirm `state.test.js` reports 6/6 passing and `manifest.test.js` reports 3/3 passing.

# 云函数部署与开发者工具 QA V0.1

## 当前环境

- AppID：`wx128ae439d082d60a`
- 云环境 ID：`cloud1-d7g5ci6sybc6a9fbf`
- 云函数目录：`cloudfunctions/api`
- 微信开发者工具 CLI：`E:\微信web开发者工具\cli.bat`

## 部署命令

已固化为脚本：

```powershell
.\scripts\deploy-api-cloudfunction.ps1 -Port <开发者工具当前服务端口>
```

脚本会自动从正在运行的 `wechatdevtools` 进程定位 `cli.bat`。

由于微信开发者工具 CLI 在本项目环境中直接上传包含 `modules/` 子目录的云函数时出现过 `EISDIR`，脚本会先在系统临时目录生成一个扁平化部署包：

- `cloudfunctions/api/index.js` 会复制到临时包，并把 `require('./modules/...')` 改成 `require('./...')`。
- `cloudfunctions/api/modules/*.js` 会复制到临时包根目录。
- 源码目录结构保持不变，只在部署时使用临时包。

脚本实际执行：

```powershell
& '<微信开发者工具目录>\cli.bat' cloud functions deploy `
  --env cloud1-d7g5ci6sybc6a9fbf `
  --paths '<系统临时目录>\couple-space-cloudfunctions\api' `
  --project C:\Users\s\Documents\人生导师 `
  --remote-npm-install `
  --port <开发者工具当前服务端口>
```

说明：

- `--paths` 使用脚本生成的临时扁平包，规避 CLI 对子目录上传的兼容问题。
- `--remote-npm-install` 让云端安装 `wx-server-sdk`，避免上传本地 `node_modules`。
- 如果 CLI 自动化服务未启动，先在微信开发者工具里打开项目，并确认已登录当前 AppID 的开发者账号。

## 当前 CLI 探测结果

- 已找到 CLI：`E:\微信web开发者工具\cli.bat`。
- `cloud functions deploy --help` 可正常返回，确认支持云函数部署。
- 微信开发者工具服务端口会在重启后变化。本次最新端口为 `17371`，此前使用过 `46320`。
- `islogin --port 17371` 返回 `{"login":true}`。
- 已执行 `auto --trust-project --port 17371`，当前项目可被 CLI 自动化识别。
- 直接使用 `--names api` 或直接 `--paths cloudfunctions/api` 上传时，CLI 曾因 `modules/` 子目录返回 `EISDIR`。
- 改用临时扁平包后，部署结果为 `success: true`、`filesCount: 13`、`packSize: 9.8 KB`。
- 2026-06-18 本轮最新部署结果为 `success: true`、`filesCount: 14`、`packSize: 11.1 KB`。
- 2026-06-19 愿望池与时间线关联批次重新部署成功：`success: true`、`filesCount: 14`、`packSize: 13.6 KB`。
- `cloud functions info --env cloud1-d7g5ci6sybc6a9fbf --names api --project C:\Users\s\Documents\人生导师 --port 17371` 返回 `api` 状态为 `Active`，runtime 为 `Nodejs16.13`。
- 小程序已通过 CLI 编译并上传开发版本 `0.1.1`，上传包体为 `559.3 KB`。
- 2026-06-19 当前本地代码通过 CLI 预览编译，包体 `606.8 KB`；本轮未上传新开发版本。

## 2026-06-19 愿望与时间线双向关联验证

- 愿望详情运行态成功读取 `completedRecordId`，展示“已经留在时间线”卡片。
- 点击愿望关联卡后进入对应 `pages/timeline-detail/index`，记录 ID 与愿望中的 `completedRecordId` 一致。
- 时间线详情成功读取 `wishId`，展示“来自愿望池”来源卡。
- 将来源卡滚动到可见区域后点击，可返回对应 `pages/wish-detail/index`，愿望 ID 与记录中的 `wishId` 一致。
- 自动化验证结束后再次执行 CLI 预览编译，恢复真实云服务运行态。

因此当前状态：

1. 先在微信开发者工具中打开项目。
2. 确认顶部 AppID 为 `wx128ae439d082d60a`。
3. 确认云开发环境为 `cloud1-d7g5ci6sybc6a9fbf`。
4. 确认开发者工具中已开启 CLI/服务端口能力。
5. 查看开发者工具当前服务端口，运行 `.\scripts\deploy-api-cloudfunction.ps1 -Port <当前端口>` 可重新部署 `api` 云函数。
6. 小程序 Console 已真实调用 `user.bootstrap`，成功返回 openid 和 `status: "unbound"`。

## 0.1.1 定向 QA

本轮上传后优先验证：

1. 创建空间页“你的称呼”为空时不再出现示例假昵称。
2. 点击昵称输入框可以使用微信昵称输入能力，也可以直接手动填写。
3. 创建成功后重新进入，已保存的本人称呼可以预填。
4. A、B 各自新增愿望，列表和详情显示“小林 / 阿宁”等称呼，不显示 openid。
5. 新空间无数据时，愿望池、时间线、“最近留下”和重要日子均显示对应轻手账空状态。
6. “换一个”后今日状态仍为 `idle`，没有生成时间线记录；点击接受后才进入 `accepted`。

## 部署后 QA

### 云函数调用

建议优先在小程序运行态调用 `api` 云函数，因为 `user.bootstrap` 需要微信用户上下文里的 `openid`。

在开发者工具 Console 中调用：

```js
wx.cloud.callFunction({
  name: 'api',
  data: {
    action: 'user.bootstrap',
    payload: {}
  }
}).then(res => {
  console.log('bootstrap result:', res)
}).catch(err => {
  console.error('bootstrap error:', err)
})
```

预期：

- 返回 `ok: true`。
- 返回当前 `openid`。
- 未绑定用户返回 `status: "unbound"`。

如果在云函数面板里点“云端测试”，该入口通常没有真实小程序用户上下文。此时 `user.bootstrap` 可能无法拿到 `openid`，修复后的云函数会返回：

```json
{
  "ok": false,
  "data": null,
  "error": {
    "code": "AUTH_REQUIRED",
    "message": "未获取到微信用户身份，请从小程序端调用云函数"
  }
}
```

这说明云函数入口保护生效；真正的登录链路仍以小程序端 `wx.cloud.callFunction` 为准。

### 绑定闭环

当前代码状态：

- 欢迎页已调用 `user.bootstrap`。
- 创建空间页已依次调用 `space.create` 和 `invitation.create`。
- 微信分享路径已携带邀请 `code`。
- 接受邀请页已调用 `invitation.accept`。
- 等待页会重新调用 `user.bootstrap`，只在空间变为 `active` 后继续。
- 私密空间守卫优先读取云会话，绑定流程不再写本地 `space.isBound`。

1. A 端调用 `space.create`。
2. A 端调用 `invitation.create`。
3. B 端调用 `invitation.accept`。
4. A/B 再调用 `user.bootstrap`。

预期：

- 空间状态变为 `active`。
- 两端读取到同一个 `space._id`。

### 今日小行动闭环

1. 调用 `today.accept`。
2. 调用 `today.submit`。
3. 调用 `today.respond`。
4. 调用 `record.list`。

预期：

- `today.submit` 后状态为 `waiting_partner`。
- `today.respond` 后状态为 `saved`。
- 时间线出现对应记录。

### 图片闭环

1. 小程序端使用 `wx.cloud.uploadFile` 上传图片。
2. 调用 `media.register` 登记 `fileID`。
3. 调用 `record.get` 或 `record.list` 回看记录。

预期：

- 图片保存为云存储 `fileID`。
- 详情页可使用 `fileID` 预览图片。

## 常见问题

- 如果提示未登录：在微信开发者工具中重新登录小程序开发者账号。
- 如果提示无云环境权限：确认当前微信账号是该小程序管理员或开发者。
- 如果提示找不到云函数目录：确认根目录 `project.config.json` 中 `cloudfunctionRoot` 为 `cloudfunctions/`。
- 如果部署后调用失败：先看云函数日志，确认 `wx-server-sdk` 是否安装成功。

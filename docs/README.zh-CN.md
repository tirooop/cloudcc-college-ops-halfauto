# CloudCC 对象与字段自动化交付包

这份交付包只保留 CloudCC 对象 / 字段自动化相关内容，不再包含北美学校数据 pipeline。

## 包含内容

- 对象创建脚本
- 字段创建脚本
- object snapshot 脚本
- field check / lookup check 脚本
- 登录状态获取与字段创建截图脚本
- 字段定义 JSON
- 环境变量模板
- 示例 snapshot / report
- 中英文说明文档

## 目录结构

- `scripts/`
  核心脚本目录
- `defs/`
  字段定义 JSON
- `env/`
  环境模板与参数说明
- `samples/`
  示例快照与检查结果
- `docs/`
  中文 / 英文使用说明

## 建议执行顺序

1. 先准备认证
2. 先做 object snapshot
3. 再 dry-run 创建对象
4. 再 dry-run 创建字段
5. 再做 lookup / field type 复查
6. 最后才 execute

## 核心脚本说明

### 1. `object-snapshot.mjs`

用途：

- 拉取当前租户对象清单
- 根据 defs 判断哪些对象已存在、哪些缺失

建议：

- 所有创建动作前先跑一次
- 创建对象后再跑一次确认 snapshot 刷新结果

### 2. `object-create-from-snapshot.mjs`

用途：

- 根据 snapshot 里的缺失对象执行对象创建

建议：

- 先 dry-run
- 复核对象 API 名、label 后再 `--execute`

### 3. `field-create-from-snapshot.mjs`

用途：

- 基于已存在对象批量创建字段
- 会把字段分成非 lookup 与 lookup 两段执行

原因：

- lookup 字段依赖目标对象已经存在
- 先建普通字段，再建 lookup 字段，更不容易冲突

### 4. `batch-create-fields.mjs`

用途：

- 针对单个对象，按 defs 直接批量建字段

脚本里体现的重点：

- `TYPE_MAP` 定义了字段类型到 CloudCC 请求参数的映射
- `Picklist (Single)` / `Picklist (Multi-Select)` 已有明确类型映射
- `parseOptions()` 会把逗号分隔的 picklist 值转换成 CloudCC 可提交格式
- `LOOKUP_ALIASES` / `LOOKUP_FALLBACKS` 用来辅助 lookup 目标识别

## 不同字段类型如何体现

### Text / Number / Date / Checkbox

在 `batch-create-fields.mjs` 的 `TYPE_MAP` 中直接映射。

### Picklist

在 defs 里通过：

- `type: "Picklist (Single)"`
- `picklistValues: "A,B,C"`

脚本会把 `picklistValues` 解析成选项列表并随创建请求一起提交。

### Checklist / 多选类字段

如果你说的 checklist 是“多选项字段”，当前应使用：

- `type: "Picklist (Multi-Select)"`

它在脚本里映射到：

- `dtype: 'M:多选列表'`
- `fdtype: 'M'`

如果你的目标租户把 checklist 当成另一种自定义控件，需要在 `TYPE_MAP` 里新增对应映射。

### Lookup

lookup 字段必须保证：

1. 目标对象已存在
2. 目标对象 `objid/prefix/childrelationName` 能被解析
3. 不要在对象未建成时先建 lookup 字段

当前包里通过两层处理降低冲突：

1. `field-create-from-snapshot.mjs` 先建非 lookup，再建 lookup
2. `batch-create-fields.mjs` 使用 `LOOKUP_ALIASES` 和 `LOOKUP_FALLBACKS` 辅助解析目标

## Picklist 值如何复查

建议复查方式：

1. 创建前检查 defs 中 `picklistValues`
2. 创建后跑 object snapshot / field audit
3. 如有 UI 层可见页面，再确认字段选项显示是否完整

重点脚本：

- `scripts/audit-lookup-field-types.mjs`
- `scripts/lookup-guard-check.mjs`

如果需要更强的 picklist 选项审计，可以在后续补一个专门的 `picklist-audit` 脚本。

## 环境参数

重点看：

- [env/ENV_PARAMETER_GUIDE.md](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/env/ENV_PARAMETER_GUIDE.md)

最关键的环境参数包括：

- `setupBase`
- `VUE_APP_CLOUDCC_GLOBAL_URL`
- `VUE_APP_CLOUDCC_AUTH_URL`
- `VUE_APP_CLOUDCC_CLIENT_ID`
- `VUE_APP_CLOUDCC_SECRET_KEY`
- `VUE_APP_CLOUDCC_ORG_ID`
- 对象级 `objid / prefix / layoutId`

## 示例文件

- `samples/object-snapshot-latest.json`

这些示例主要用于帮助理解输出格式，不代表目标租户真实配置。

## 登录状态获取与截图

这次新增了两个只放在小仓库里的文件：

- `scripts/capture-cloudcc-login-and-field.mjs`
- `scripts/capture-cloudcc-login-and-field.ps1`

用途：

1. 自动打开浏览器
2. 让你手动完成一次 CloudCC 登录
3. 让你手动创建一个示例字段
4. 按回车后自动保存：
   - 登录后的 `storageState`
   - 创建字段请求 capture
   - 当前页面截图

PowerShell 用法：

```powershell
pwsh .\scripts\capture-cloudcc-login-and-field.ps1
```

也可以显式传参：

```powershell
pwsh .\scripts\capture-cloudcc-login-and-field.ps1 `
  -SetupBase "https://global-gw.cloudcc.com" `
  -TargetUrl "https://ap0.cloudcc.com/setup/#/settings/customobject" `
  -OutDir ".\temp-check"
```

输出文件默认落到 `temp-check/`，并且已经被 `.gitignore` 忽略，不会被误提交。


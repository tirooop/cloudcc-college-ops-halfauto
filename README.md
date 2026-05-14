# CloudCC College Ops Handoff

这是一份可转交的 CloudCC 学校数据运维交付包，包含：

- 对象 / 字段创建脚本
- object snapshot / field check / lookup check 脚本
- 北美学校数据 pipeline 配置
- 字段定义 JSON
- 环境变量模板
- 示例 snapshot / report
- 配套说明文档

## 目录结构

- `scripts/`
  CloudCC 相关核心脚本
- `config/`
  pipeline 配置
- `defs/`
  对象字段定义 JSON
- `env/`
  前端 / CloudCC 环境模板
- `docs/`
  设计文档和执行说明
- `samples/`
  示例快照和 report，便于理解产物格式

## 适用场景

这套包主要覆盖 3 类工作：

1. CloudCC 自定义对象 / 字段核对与批量创建
2. 学校 / 专业 / timeline 数据的 staging 和 import-ready 生成
3. 不同环境的 CloudCC 接入参数落地

## 建议执行顺序

### 1. 先准备环境

- 安装 Node.js 18+
- 安装依赖：`npm install`
- 按 `env/ENV_PARAMETER_GUIDE.md` 填好环境参数
- 准备 CloudCC 登录态或 access token

### 2. 先确认认证

如果走 CI / 脚本环境，优先准备以下任一项：

- `CLOUDCC_STORAGE_STATE_JSON`
- `CLOUDCC_STORAGE_STATE_BASE64`
- `CLOUDCC_ACCESS_TOKEN`

然后执行：

```bash
node scripts/prepare-cloudcc-auth.mjs --out temp-check/cloudcc-storage-state.ci.json
```

### 3. 先做 snapshot，不直接创建

```bash
node scripts/object-snapshot.mjs ^
  --defs defs/publish-browser-field-defs.json ^
  --state temp-check/cloudcc-storage-state.json ^
  --setupBase https://global-gw.cloudcc.com
```

先看输出的 `object-snapshot-latest.json`，确认哪些对象存在、哪些缺失。

### 4. dry-run 创建对象 / 字段

对象 dry-run：

```bash
node scripts/object-create-from-snapshot.mjs ^
  --snapshot temp-check/object-snapshot-latest.json ^
  --defs defs/publish-browser-field-defs.json ^
  --state temp-check/cloudcc-storage-state.json ^
  --setupBase https://global-gw.cloudcc.com
```

字段 dry-run：

```bash
node scripts/field-create-from-snapshot.mjs ^
  --defs defs/publish-browser-field-defs.json ^
  --snapshot temp-check/object-snapshot-latest.json ^
  --state temp-check/cloudcc-storage-state.json ^
  --setupBase https://global-gw.cloudcc.com
```

确认 dry-run 没问题后，再补 `--execute`。

### 5. 批量创建单个对象字段

例如给 `colleges` 创建 phase1 字段：

```bash
node scripts/batch-create-fields.mjs ^
  --defs defs/colleges-phase1-field-defs.json ^
  --object colleges ^
  --prefix a04 ^
  --objid YOUR_OBJECT_ID ^
  --label Colleges ^
  --setupBase https://global-gw.cloudcc.com
```

注意：

- `prefix`、`objid` 必须替换成目标环境真实值
- 不建议直接复用别的租户里的对象 id

### 6. 跑学校数据 pipeline

构建：

```bash
node scripts/run-college-data-pipeline.mjs --config config/college-data-pipeline.json --mode build
```

仅校验 / dry-run：

```bash
node scripts/run-college-data-pipeline.mjs --config config/college-data-pipeline.json --mode dry-run
```

执行导入动作：

```bash
node scripts/run-college-data-pipeline.mjs --config config/college-data-pipeline.json --mode execute
```

## 高风险提醒

- 不要把真实 `cloudcc-cli.config.js`、用户名、`secretKey`、`clientId`、`orgId` 直接发给外部协作者
- 不要把某个环境的 `objid`、`layoutId`、`prefix` 原样抄到另一个租户
- `config/college-data-pipeline.json` 里有本机绝对路径，需要按新环境修改
- `temp-check/cloudcc-storage-state.json` 属于敏感登录态，不应打包分发

## 重点查看文档

- `docs/CloudCC_Objects_Fields_Design.md`
- `docs/2026-04-18-cloudcc-demo-execution-playbook.md`
- `docs/custom-domain-packaging-workflow.md`
- `env/ENV_PARAMETER_GUIDE.md`
- `docs/GITHUB_PUBLISH_GUIDE.md`

## 对外发布说明

如果你准备把这份包上传到 GitHub，请先看：

- `docs/GITHUB_PUBLISH_GUIDE.md`

这份包已经做过脱敏处理，但使用前仍然需要在目标环境里补齐：

- CloudCC 租户参数
- 目标域名
- 目标对象 id / layout id / prefix
- 本机文件路径

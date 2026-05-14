# Environment Parameter Guide

这份文档专门说明：把这套脚本落到“其他环境 / 其他 CloudCC 租户 / 其他域名”时，需要改哪些参数。

## 1. 必改参数

### A. CloudCC setup / API 目标地址

适用文件：

- `env/.env.production.cauth.template`
- `env/.env.example`
- `config/college-data-pipeline.json`
- 调用脚本时的 `--setupBase`

常见参数：

- `VUE_APP_CLOUDCC_GLOBAL_URL`
- `VUE_APP_CLOUDCC_OPENCALL_URL`
- `VUE_APP_CLOUDCC_AUTH_URL`
- `setupBase`

当前默认值：

- `https://global-gw.cloudcc.com`
- `/api/openCall/common`
- `https://ccsite.cloudcc.com/api/site/getSiteToken`

什么时候要改：

- 目标不是 `global-gw`
- 目标是区域网关、私有网关或测试网关
- 前端 site token 地址不是 `ccsite.cloudcc.com`

### B. CloudCC 租户身份参数

适用文件：

- `env/.env.production.cauth.template`

必改项：

- `VUE_APP_CLOUDCC_USERNAME`
- `VUE_APP_CLOUDCC_SAFETY_MARK`
- `VUE_APP_CLOUDCC_CLIENT_ID`
- `VUE_APP_CLOUDCC_SECRET_KEY`
- `VUE_APP_CLOUDCC_ORG_ID`

说明：

- 这些值和 CloudCC 租户 / 应用配置强绑定
- 换环境后通常全部要换

### C. 站点域名参数

适用文件：

- `env/.env.production.cauth.template`

必改项：

- `VUE_APP_CLOUDCC_PRIMARY_DOMAIN`
- `VUE_APP_CLOUDCC_SECONDARY_DOMAIN`
- `VUE_APP_CLOUDCC_ENCRYPTED_PARAMS`
- `VUE_APP_PUBLIC_PATH`

什么时候要改：

- 自定义域名变了
- 从根路径部署改成子路径部署
- site token 绑定的域名变了

示例：

- 根路径：`VUE_APP_PUBLIC_PATH=/`
- 子路径：`VUE_APP_PUBLIC_PATH=/crm/`

### D. 对象级参数

适用脚本：

- `scripts/batch-create-fields.mjs`

必改项：

- `--object`
- `--prefix`
- `--objid`
- `--layout`
- `--label`

说明：

- `objid` 是目标租户对象 id
- `layout` 是目标租户 layout id
- `prefix` 也是对象元数据的一部分
- 这些值不能跨环境直接硬拷贝

## 2. 常见需要改但容易漏的参数

### A. pipeline 里的本机文件路径

文件：

- `config/college-data-pipeline.json`

重点字段：

- `inputs.fullSchoolUniverseCsv`
- `inputs.baseMerged`
- `inputs.fillSources`
- `inputs.currentCloudccExport`

其中这个值在交付包里已经被改成模板占位：

- `TODO_PATH/full-school-universe.csv`

换机器必须改，否则脚本会直接找不到文件。

### B. 导入对象开关

文件：

- `config/college-data-pipeline.json`

重点字段：

- `imports.colleges.enabled`
- `imports.colleges.executeEnabled`
- `imports.college_programs.enabled`
- `imports.application_timeline_items.enabled`

建议：

- 新环境先 `build`
- 再 `dry-run`
- 最后才打开 `executeEnabled`

### C. 登录态输入方式

脚本：

- `scripts/prepare-cloudcc-auth.mjs`

可选环境变量：

- `CLOUDCC_ACCESS_TOKEN`
- `CLOUDCC_STORAGE_STATE_JSON`
- `CLOUDCC_STORAGE_STATE_BASE64`

说明：

- CI 环境更适合用 env 注入
- 本地环境更常见是 `temp-check/cloudcc-storage-state.json`

## 3. 通常不用改的参数

这些一般是共用逻辑，不建议无原因修改：

- `VUE_APP_CLOUDCC_OPENCALL_URL=/api/openCall/common`
- 脚本相对路径
- 示例 report / snapshot 文件
- 字段定义 JSON 结构本身

## 4. 参数替换检查清单

新环境落地前，至少检查一遍：

1. `setupBase` 是否正确
2. `VUE_APP_CLOUDCC_GLOBAL_URL` 是否正确
3. `VUE_APP_CLOUDCC_AUTH_URL` 是否正确
4. 主域名 / 次域名是否正确
5. `orgId/clientId/secretKey/safetyMark` 是否是目标租户值
6. `objid/prefix/layoutId` 是否重新从目标租户确认
7. `fullSchoolUniverseCsv` 这类绝对路径是否替换
8. `executeEnabled` 是否还是关闭

## 5. 推荐迁移方式

推荐从旧环境迁移到新环境时按这个顺序：

1. 复制脚本、配置模板、defs
2. 只替换 env 和 setupBase
3. 先跑 `prepare-cloudcc-auth`
4. 再跑 `object-snapshot`
5. 根据 snapshot 重新确认目标环境 `objid/layoutId/prefix`
6. 先 dry-run
7. 最后 execute

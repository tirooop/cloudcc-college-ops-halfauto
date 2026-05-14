# GitHub Publish Guide

这份交付包已经处理成适合上传 GitHub 的安全版本：

- 不包含真实 `cloudcc-cli.config.js`
- 不包含真实 CloudCC 登录态
- 只保留 `.env` 模板，不保留真实敏感值
- 提供了脱敏的 `cloudcc-cli.config.template.js`

## 推荐仓库信息

如果你现在在 `github.com/new` 页面，建议这样填：

### Repository name

`cloudcc-college-ops-handoff`

如果你想带日期版本，也可以：

`cloudcc-college-ops-handoff-20260513`

### Description

`Sanitized CloudCC college ops handoff package with field/object setup scripts, pipeline config, env templates, and usage guides.`

### Visibility

建议：

- 对外协作不涉及敏感内部结构：`Public`
- 如果只是给客户或内部同事：`Private`

### Template / README / gitignore / license

建议：

- `No template`
- `Add README`: `Off`
- `Add .gitignore`: `No .gitignore`
- `Add license`: `No license`

原因：

- 包里已经自带 README
- 包里已经自带 `.gitignore`
- license 要看你准备怎么对外开放

## 上传前再检查一次

确认这些文件不要出现真实值：

- `env/.env.production.cauth.template`
- `env/.env.example`
- `env/cloudcc-cli.config.template.js`

其中允许保留：

- `TODO_USERNAME`
- `TODO_SECRET_KEY`
- `TODO_CLIENT_ID`
- `TODO_ORG_ID`
- `TODO_PRIMARY_DOMAIN`

这类占位符是安全的。

## 推荐上传内容

把这个目录作为仓库根目录上传：

- `config/`
- `defs/`
- `docs/`
- `env/`
- `samples/`
- `scripts/`
- `.gitignore`
- `README.md`
- `FILE_MANIFEST.txt`

## 不要上传的内容

不要把你当前大仓库根目录整个传上去。

只传这个已经整理好的目录：

- `temp-check/cloudcc-college-ops-handoff-20260513/`

不要额外把这些真实文件混进去：

- 根目录真实 `cloudcc-cli.config.js`
- 根目录真实 `.env.local`
- 任意 `cloudcc-storage-state*.json`
- 任意 cookie / token / capture 原始文件

## 发布后怎么给别人用

最稳的说法可以直接写给接收方：

1. 克隆仓库
2. 先读 `README.md`
3. 再读 `env/ENV_PARAMETER_GUIDE.md`
4. 把所有 `TODO_*` 参数替换成目标环境值
5. 先跑 snapshot 和 dry-run，不要直接 execute

## 可直接贴在仓库首页的说明

This repository is a sanitized handoff package for CloudCC college operations.
It does not include production credentials, storage state, cookies, or tenant secrets.
Replace all `TODO_*` placeholders with values from the target environment before use.


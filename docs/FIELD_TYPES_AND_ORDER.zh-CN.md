# 字段类型、创建顺序与复查说明

这份文档专门说明 3 件事：

1. 不同字段类型在脚本里如何体现
2. 为什么 lookup 要分顺序创建
3. 创建后如何复查，避免冲突和漏项

## 1. 字段类型映射位置

核心位置：

- `scripts/batch-create-fields.mjs`

重点看脚本里的：

- `TYPE_MAP`
- `parseOptions()`
- `LOOKUP_ALIASES`
- `LOOKUP_FALLBACKS`

## 2. 常见字段类型

### Text / Text Area / Number / Date / DateTime / Checkbox

这些都直接在 `TYPE_MAP` 里有映射，创建时按固定 dtype / fdtype 发送。

### Picklist Single

defs 里写法示例：

```json
{
  "fieldLabel": "Service Status",
  "apiName": "service_status",
  "type": "Picklist (Single)",
  "required": "No",
  "picklistValues": "Active,Suspended,Expired"
}
```

脚本处理逻辑：

- 读取 `picklistValues`
- 通过 `parseOptions()` 转成 CloudCC 接口需要的换行格式
- 和字段创建 payload 一起提交

### Picklist Multi-Select / Checklist 风格字段

如果业务里的 checklist 本质是“多选字段”，目前应按：

- `Picklist (Multi-Select)`

处理。

也就是：

- `dtype = M`
- `fdtype = M`

如果目标租户存在真正独立的 checklist 控件，而不是多选 picklist，则需要在 `TYPE_MAP` 中新增类型映射。

### Lookup

lookup 字段最容易出问题，因为它依赖目标对象。

需要满足：

1. 被引用对象已经存在
2. 目标对象的 `objid`
3. 目标对象的 `prefix`
4. 目标对象的 `childrelationName`

脚本内的处理方式：

- `field-create-from-snapshot.mjs`
  先创建非 lookup 字段，再创建 lookup 字段
- `batch-create-fields.mjs`
  用 `LOOKUP_ALIASES` 和 `LOOKUP_FALLBACKS` 识别 lookup 目标

## 3. 为什么要按顺序创建 lookup

推荐顺序：

1. 先创建对象
2. 再创建普通字段
3. 最后创建 lookup 字段

原因：

- 如果对象都没建好，lookup 一定失败
- 如果对象已存在但识别不到目标 `objid`，lookup 也会失败
- 如果循环依赖很多，先建普通字段能减少排查成本

## 4. 如何避免 lookup 冲突

建议做法：

1. 先跑 `object-snapshot.mjs`
2. 再跑 `object-create-from-snapshot.mjs`
3. 再跑 `field-create-from-snapshot.mjs`
4. 最后跑 `audit-lookup-field-types.mjs` 和 `lookup-guard-check.mjs`

如果某个 lookup 目标在新租户名字不同：

- 先补 `LOOKUP_ALIASES`
- 还是不行再补 `LOOKUP_FALLBACKS`

## 5. Picklist 值如何复查

复查建议：

1. 查看 defs 中 `picklistValues` 是否完整
2. 创建后检查 batch log
3. 再跑 field audit
4. 如果目标系统有 UI，去页面确认选项是否显示完整

## 6. 推荐最小执行链路

```bash
node scripts/object-snapshot.mjs
node scripts/object-create-from-snapshot.mjs
node scripts/field-create-from-snapshot.mjs
node scripts/audit-lookup-field-types.mjs
node scripts/lookup-guard-check.mjs
```


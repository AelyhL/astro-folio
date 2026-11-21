---
title: "Draft Preview Post"
description: "仅在开发环境可见的草稿测试文章，生产构建时不应出现在列表、标签、归档、RSS 或搜索索引中。"
publishDate: 2026-11-21
draft: true
tags:
  - 随想
  - DraftOnlyTag
---

## 草稿隔离校验

当 `draft: true` 时，生产构建会跳过该路由与索引条目；如果在生产产物中检索到 `DraftOnlyTag`，则说明过滤逻辑失效。

```plaintext
draft: true -> DEV visible / PROD excluded
```

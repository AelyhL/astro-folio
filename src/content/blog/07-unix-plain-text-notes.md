---
title: "Unix 组合哲学与纯文本的持久性"
description: "结构清晰的纯文本与单职责小工具，依然是个人知识库跨十年迁移最可靠的载体。"
publishDate: 2024-06-15
updatedDate: 2024-12-10
outdatedNotice: false
tags:
  - 随想
  - 系统编程
---

本文发布并更新于 2024 年，但 Frontmatter 显式设置了 `outdatedNotice: false` 作为常青文章豁免示例；同时用于验证跨天更新时间展示与 2024 年归档分组。

## 保持纯文本与可组合性

1. 以标准 Frontmatter + Markdown 记录内容；
2. 用轻量纯函数处理日期、标签与链接归一化；
3. 输出纯静态目录，不绑定特定托管平台。

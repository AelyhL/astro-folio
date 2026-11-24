---
title: "静态全文检索与 RSS 订阅端点设计"
description: "结合 Pagefind 静态索引与动态 XML/Manifest 端点，实现零后端依赖的站内搜索与订阅体验。"
publishDate: 2026-11-24
tags:
  - Astro
  - 工程实践
---

本篇完成博客第 10 篇已发布文章拼图，汇总静态站点在构建后索引（Pagefind）与规范化输出端点（`/rss.xml`、`/robots.txt`、`/site.webmanifest`）上的实现细节。

## 构建后索引与子路径兼容

`scripts/build-search.mjs` 会在 `astro build` 结束后扫描 `dist/` 内的 `data-pagefind-body` 区域生成中文分词索引，并在客户端搜索弹窗中按站点的 `trailingSlash` 规则归一化跳转链接。

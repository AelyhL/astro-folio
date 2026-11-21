---
title: "Shiki 双主题高亮与 Mermaid 图表懒加载"
description: "验证 Catppuccin Latte / Mocha 双色代码高亮、常见语言配色以及 Mermaid 流程图与时序图在主题切换下的重绘表现。"
publishDate: 2026-11-21
tags:
  - Astro
  - Mermaid
  - 工程实践
---

本篇用于验证代码块双主题高亮与 Mermaid 客户端按需渲染：页面仅在存在 `.mermaid` 节点时动态加载渲染器，并在明暗主题切换时自动重绘。

## 常见代码块样式

```bash
bun run check && bun run test && bun run build
```

```css
:root[data-theme='mocha'] {
  --color-accent: #89b4fa;
}
```

## 流程图（Flowchart）

```mermaid
flowchart LR
  Markdown["Markdown / MDX"] --> Satteri["Sätteri AST"]
  Satteri --> Shiki["Shiki 双主题"]
  Satteri --> Mermaid["Mermaid 按需渲染"]
```

## 时序图（Sequence Diagram）

```mermaid
sequenceDiagram
  participant User as 访客
  participant Router as ClientRouter
  participant Loader as MermaidRenderer
  User->>Router: 导航到文章页
  Router->>Loader: 检测到 .mermaid 节点
  Loader-->>User: 按当前主题渲染 SVG
```

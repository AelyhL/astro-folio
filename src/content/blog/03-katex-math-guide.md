---
title: "KaTeX 数学公式渲染指南"
description: "覆盖行内公式、块级公式、math 代码块、货币符号转义与代码块防误判边界。"
publishDate: 2026-11-21
tags:
  - KaTeX
  - Astro
---

本篇用于验证 `satteri-katex` 与 `detectMath` 的协同工作：仅在文章确实包含数学公式时才注入 KaTeX 样式表。

## 行内公式与转义边界

在正文中可以直接书写欧拉恒等式 $e^{i\pi} + 1 = 0$ 与二次求根公式 $x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$。当需要表示普通金额如 \$19.99 时，转义美元符不会触发公式解析。

## 块级公式

$$
\int_{-\infty}^{+\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

## 围栏 `math` 代码块

```math
\nabla \cdot \mathbf{E} = \frac{\rho}{\varepsilon_0}
```

## 普通代码块防误判

普通代码围栏内的 `$PATH` 或 `$a + b$` 应当保持原样展示，不会被误认为 LaTeX：

```sh
echo "$HOME:$PATH"
```

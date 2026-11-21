---
title: "C# Source Generators 与编译期代码生成"
description: "利用增量源生成器把反射开销前移到编译期，并顺带验证 C# 与标签大小写归并规则。"
publishDate: 2026-11-21
tags:
  - C#
  - typescript
---

本篇用于验证 `C#` 标签映射（`c-sharp`）以及小写 `typescript` 与大驼峰 `TypeScript` 在标签聚合时的自动合并行为。

## 为什么选择增量源生成器

相比运行时反射或 IL 织入，增量源生成器在编译器管线内部基于语法树按需计算，既保留 IDE 即时补全，又能做到零运行时额外分配。

```csharp
[Generator]
public sealed class RouteRegistryGenerator : IIncrementalGenerator
{
  public void Initialize(IncrementalGeneratorInitializationContext context) { }
}
```

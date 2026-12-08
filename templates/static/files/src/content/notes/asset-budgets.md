---
title: "Asset budgets are product requirements"
description: "Why cold-entry JavaScript, route startup code, and first-view CSS belong in CI."
pubDate: 2026-12-01
order: 1
---

A fast static deploy still fails the reader when the first view waits for work it
never uses. Measure the brotli bytes that actually ship, then make the budget a
CI contract instead of a performance hope.

The useful split is simple: cold-entry JavaScript for the first shell, route
startup JavaScript for each navigation, and first-view CSS for the pixels needed
before content can settle.

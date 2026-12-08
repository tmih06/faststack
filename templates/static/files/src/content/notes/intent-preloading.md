---
title: "Preload at the moment of intent"
description: "A short pattern for starting navigation work before the click without guessing wildly."
pubDate: 2026-12-03
order: 2
---

Pointer hover and keyboard focus are strong intent signals. A short settle delay
avoids starting work for accidental passes, while still giving the router time to
prepare the destination before activation.

The important boundary is ownership: the router coordinates navigation, while the
data cache decides freshness. Keeping those roles separate prevents double-fetch
traps and stale preload caches.

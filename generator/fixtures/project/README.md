# quillpool

**A drop-in for inkpool, measured.**

quillpool is the sample project the GeoHarness site generator builds in its own tests: a made-up
worker pool that stands in for a real package. Nothing here is a real benchmark.

---

**Status.** Version 0.3.0. A fixture, not a published package.

## Quick start

```js
import { Pool } from 'quillpool';

const pool = new Pool({ filename: './worker.mjs' });
console.log(await pool.run({ a: 4, b: 6 }));
```

## Migrating from inkpool

Change the import; no call changes:

```diff
- import { Pool } from 'inkpool';
+ import { Pool } from 'quillpool';
```

| area | difference |
|------|------------|
| options | every option inkpool accepts is accepted |
| events | the same events, in the same order |
| errors | messages differ; classes and codes do not |

## Compatibility

- Node.js 20 and newer.
- Linux, macOS and Windows.
- The public interface of inkpool 2.4.0; [docs/compat.md](docs/compat.md) lists every member.

## How it works

Tasks are queued in one shared buffer. Each worker takes tasks from its own inbox and steals from
its neighbours when it runs dry, so a slow task holds up nothing but itself.

## What this does not prove

One machine and one workload. Other processors, and tasks that block, will see different numbers.

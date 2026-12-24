# Guide

How to create a pool, run tasks on it and shut it down.

## Creating a pool

Pass the worker file and, if you need it, the number of threads:

```js
const pool = new Pool({ filename: './worker.mjs', maxThreads: 4 });
```

## Running tasks

`run` resolves with the value the worker returns and rejects with the error it throws.

## Shutting down

`close` waits for running tasks; `destroy` does not.

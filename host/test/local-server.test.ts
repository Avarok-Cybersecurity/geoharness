import { describe, expect, it } from 'vitest';
import type { StageContext } from '../src/stages/context.js';
import { PORT_ATTEMPTS, withLocalServer } from '../src/stages/local-server.js';

const TAKEN = 'Address already in use (socket "direct:1:default"). Please check that you are not already running a server';

/** A context whose server ends with each of `endings` in turn, and serves once they are used up. */
function context(endings: string[]): { ctx: StageContext; ports: string[]; stopped: () => number } {
  const left = [...endings];
  const ports: string[] = [];
  let next = 4000;
  let stopped = 0;
  let serving = false;
  const ctx = {
    inputs: { target: 'pages', stateDir: '/state', apiToken: '' },
    state: { build: { outputDir: '/site' } },
    io: {
      net: { freePort: () => Promise.resolve(next++) },
      fs: { makeTempDir: () => Promise.resolve('/state/dev') },
      log: { info: () => undefined },
      clock: { nowMs: () => 0, sleep: () => Promise.resolve() },
      http: { request: () => (serving ? Promise.resolve({ status: 200, headers: {}, body: '' }) : Promise.reject(new Error('refused'))) },
      proc: {
        start: (_: string, args: readonly string[]) => {
          ports.push(String(args[args.indexOf('--port') + 1]));
          const ending = left.shift();
          serving = ending === undefined;
          return {
            exited: ending === undefined ? new Promise(() => undefined) : Promise.resolve({ code: 1, stdout: '', stderr: '' }),
            output: () => ending ?? '',
            stop: () => { stopped += 1; return Promise.resolve(); },
          };
        },
      },
    },
  };
  return { ctx: ctx as unknown as StageContext, ports, stopped: () => stopped };
}

const origin = (o: string): Promise<string> => Promise.resolve(o);

describe('the local server', () => {
  it('is started on other ports when one was taken before it had it', async () => {
    const { ctx, ports, stopped } = context([TAKEN, TAKEN]);
    expect(await withLocalServer(ctx, '/', origin)).toBe('http://127.0.0.1:4004');
    expect(ports).toEqual(['4000', '4002', '4004']);
    expect(stopped()).toBe(3);
  });

  it('gives up after a bounded number of ports, with what the server said', async () => {
    const { ctx, ports } = context(Array.from({ length: PORT_ATTEMPTS + 1 }, () => TAKEN));
    await expect(withLocalServer(ctx, '/', origin)).rejects.toThrow('Address already in use');
    expect(ports).toHaveLength(PORT_ATTEMPTS);
  });

  it('is not started again when it ended for another reason', async () => {
    const { ctx, ports, stopped } = context(['Invalid config']);
    await expect(withLocalServer(ctx, '/', origin)).rejects.toThrow('Invalid config');
    expect(ports).toHaveLength(1);
    expect(stopped()).toBe(1);
  });
});

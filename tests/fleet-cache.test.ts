import { DisposableBag } from '@engine/core/disposable';
import { describe, expect, it, vi } from 'vitest';
import { createAirframeCache } from '@/aircraft/airframe-cache';

describe('airframe cache', () => {
  it('reuses pending assembly and evicts only the least recently used free airframe', async () => {
    const lifetime = new DisposableBag();
    const disposed: string[] = [];
    const load = vi.fn<(name: string, bag: DisposableBag) => Promise<{ name: string }>>(
      async (name, bag) => {
        bag.add(() => disposed.push(name));
        return { name };
      },
    );
    const cache = createAirframeCache(lifetime, load);
    const a = cache.acquire('a');
    const duplicate = cache.acquire('a');
    expect(a.ready).toBe(duplicate.ready);
    expect(cache.peek('a')).toBeUndefined();
    expect(await a.ready).toBe(cache.peek('a'));
    a.release();
    a.release();
    const b = cache.acquire('b');
    await b.ready;
    b.release();
    const c = cache.acquire('c');
    await c.ready;
    expect(disposed).toEqual(['b']);
    duplicate.release();
    c.release();
    cache.acquire('a').release();
    const d = cache.acquire('d');
    await d.ready;
    expect(disposed).toEqual(['b', 'c']);
    expect(load).toHaveBeenCalledTimes(4);
    lifetime.dispose();
    expect(disposed).toEqual(['b', 'c', 'a', 'd']);
    expect(cache.peek('a')).toBeUndefined();
    expect(() => cache.acquire('a')).toThrow('Flight closed');
  });

  it('protects an active model and a borrowed preview even while a third model loads', async () => {
    const lifetime = new DisposableBag();
    const cache = createAirframeCache(lifetime, async (id: string, bag) => ({ id, bag }));
    const active = cache.acquire('flight');
    const preview = cache.acquire('preview');
    const next = cache.acquire('next');
    const values = await Promise.all([active.ready, preview.ready, next.ready]);
    expect(values.map(({ bag }) => bag.isDisposed)).toEqual([false, false, false]);
    preview.release();
    expect(values.map(({ bag }) => bag.isDisposed)).toEqual([false, true, false]);
    lifetime.dispose();
    expect(values.every(({ bag }) => bag.isDisposed)).toBe(true);
  });

  it('does not let late completion of an evicted request remove a newer instance', async () => {
    const lifetime = new DisposableBag();
    const releaseLate = vi.fn<() => void>();
    let complete!: () => void;
    let first = true;
    const cache = createAirframeCache(
      lifetime,
      async (id: string, bag) => {
        if (first) {
          first = false;
          await new Promise<void>((resolve) => {
            complete = resolve;
          });
          bag.add(releaseLate);
        }
        return { id };
      },
      1,
    );
    const stale = cache.acquire('a');
    stale.release();
    const b = cache.acquire('b');
    await b.ready;
    b.release();
    const fresh = await cache.acquire('a').ready;
    complete();
    await expect(stale.ready).rejects.toThrow('released');
    expect(cache.peek('a')).toBe(fresh);
    expect(releaseLate).toHaveBeenCalledTimes(1);
    lifetime.dispose();
  });

  it('disposes partial resources after a failed load and allows a fresh retry', async () => {
    const lifetime = new DisposableBag();
    const release = vi.fn<() => void>();
    let attempts = 0;
    const cache = createAirframeCache(lifetime, async (id: string, bag) => {
      bag.add(release);
      if (!attempts++) throw new Error('decoder failed');
      return id;
    });
    await expect(cache.acquire('a').ready).rejects.toThrow('decoder failed');
    expect(release).toHaveBeenCalledTimes(1);
    await expect(cache.acquire('a').ready).resolves.toBe('a');
    lifetime.dispose();
    expect(release).toHaveBeenCalledTimes(2);
  });
});

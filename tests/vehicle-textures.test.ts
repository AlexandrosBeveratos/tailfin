import { DisposableBag } from '@engine/core/disposable';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three/webgpu';
import { loadWebPTexture } from '@/aircraft/texture-loader';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('aircraft texture lifetime', () => {
  it('tears down both WebGPU texture and decoded bitmap with its own model', async () => {
    const bag = new DisposableBag();
    const close = vi.fn<() => void>();
    vi.stubGlobal('fetch', async () => new Response(new Blob(['image'])));
    vi.stubGlobal('createImageBitmap', async () => ({ close }));
    const texture = await loadWebPTexture('wing.webp', THREE.SRGBColorSpace, bag);
    const dispose = vi.spyOn(texture, 'dispose');
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(texture.flipY).toBe(false);
    expect(close).not.toHaveBeenCalled();
    bag.dispose();
    bag.dispose();
    expect(close).toHaveBeenCalledOnce();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('aborts a pending download and never decodes cancelled data', async () => {
    const bag = new DisposableBag();
    const decode = vi.fn<typeof createImageBitmap>();
    vi.stubGlobal(
      'fetch',
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise<Response>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    vi.stubGlobal('createImageBitmap', decode);
    const texture = loadWebPTexture('wing.webp', THREE.NoColorSpace, bag);
    bag.dispose();
    await expect(texture).rejects.toThrow('aborted');
    expect(decode).not.toHaveBeenCalled();
  });

  it('closes an image that finishes decoding after the model was evicted', async () => {
    const bag = new DisposableBag();
    const close = vi.fn<() => void>();
    vi.stubGlobal('fetch', async () => new Response(new Blob(['image'])));
    vi.stubGlobal('createImageBitmap', async () => {
      bag.dispose();
      return { close };
    });
    await expect(loadWebPTexture('wing.webp', THREE.NoColorSpace, bag)).rejects.toThrow('released');
    expect(close).toHaveBeenCalledOnce();
  });

  it('reports failed transfers and supports browsers without bitmap decoding', async () => {
    const bag = new DisposableBag();
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    vi.stubGlobal('createImageBitmap', vi.fn<typeof createImageBitmap>());
    await expect(loadWebPTexture('missing.webp', THREE.NoColorSpace, bag)).rejects.toThrow(
      'HTTP 404',
    );
    vi.stubGlobal('createImageBitmap', undefined);
    const fallback = new THREE.Texture<HTMLImageElement>();
    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValueOnce(fallback);
    const loaded = await loadWebPTexture('hull.webp', THREE.NoColorSpace, bag, {
      anisotropy: 4,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
    });
    expect(loaded).toBe(fallback);
    expect(loaded.anisotropy).toBe(4);
    const dispose = vi.spyOn(fallback, 'dispose');
    bag.dispose();
    expect(dispose).toHaveBeenCalledOnce();
  });
});

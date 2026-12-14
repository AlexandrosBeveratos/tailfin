import { withBaseUrl } from '@engine/core/asset-url';
import type { DisposableBag } from '@engine/core/disposable';
import * as THREE from 'three/webgpu';

const sharedFallbackTextureLoader = new THREE.TextureLoader();
sharedFallbackTextureLoader.setCrossOrigin('anonymous');

export async function loadWebPTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  disposables: DisposableBag,
  options?: {
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
    anisotropy?: number;
  },
): Promise<THREE.Texture> {
  const fullUrl = withBaseUrl(url);
  let texture: THREE.Texture;
  let bitmap: ImageBitmap | undefined;

  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    const controller = new AbortController();
    disposables.add(() => controller.abort());
    const response = await fetch(fullUrl, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} loading texture ${fullUrl}`);
    }
    const blob = await response.blob();
    bitmap = await createImageBitmap(blob, {
      imageOrientation: 'from-image',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
    texture = new THREE.Texture(bitmap);
  } else {
    texture = await sharedFallbackTextureLoader.loadAsync(fullUrl);
  }

  texture.colorSpace = colorSpace;
  texture.flipY = false;
  texture.wrapS = options?.wrapS ?? THREE.ClampToEdgeWrapping;
  texture.wrapT = options?.wrapT ?? THREE.ClampToEdgeWrapping;
  texture.anisotropy = options?.anisotropy ?? 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  disposables.add(() => {
    texture.dispose();
    bitmap?.close();
  });
  if (disposables.isDisposed) throw new Error('Aircraft released while decoding texture');
  return texture;
}

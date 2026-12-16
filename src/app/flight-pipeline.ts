import type { ThreeWebGPUContext } from '@engine/three/ThreeWebGPUViewport';
import type { AtmosphereCloudsHandle } from '@/contracts';
import * as THREE from 'three/webgpu';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import {
  convert,
  convertToTexture,
  max,
  mix,
  pass,
  renderOutput,
  screenSize,
  screenUV,
  vec2,
  vec4,
} from 'three/tsl';

export function createFlightPipeline(ctx: ThreeWebGPUContext, atmosphere: AtmosphereCloudsHandle) {
  const { renderer, scene, camera, disposables } = ctx;
  const renderPipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const cloudComposite = atmosphere.createVolumetricCloudCompositeNode(
    scenePass.getTextureNode('output'),
    scenePass.getTextureNode('depth'),
    camera,
  );
  const cloudTex = convertToTexture(cloudComposite);
  const bloomPass = bloom(cloudTex, 0.14, 0.4, 1.55);
  // Depth-gated cloud compositing happens after MSAA. Only smooth airframe
  // edges here so the map, instrument text and ground retain their resolution.
  renderPipeline.outputColorTransform = false;
  const output = renderOutput(
    vec4(cloudTex.rgb.add(bloomPass.rgb), 1),
    renderer.toneMapping,
    renderer.outputColorSpace,
  );
  const display = convertToTexture(vec4(output.rgb, cloudTex.a));
  const antialiased = convert(fxaa(display), 'vec4') as THREE.Node<'vec4'>;
  const mask = (x: number, y: number) => display.sample(screenUV.add(vec2(x, y).div(screenSize))).a;
  const silhouette = max(
    max(mask(-0.8, -0.8), mask(0.8, -0.8)),
    max(mask(-0.8, 0.8), mask(0.8, 0.8)),
  );
  renderPipeline.outputNode = vec4(
    mix(display.rgb, antialiased.rgb, max(display.a, silhouette)),
    1,
  );

  disposables.add(() => {
    display.dispose();
    bloomPass.dispose();
    cloudTex.dispose();
    scenePass.dispose();
    renderPipeline.dispose();
  });

  // Match the live sample count, lights and depth format while compiling
  // transient materials, without presenting the preparation frame.
  function drawOffscreen() {
    const target = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(scenePass.renderTarget);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(target);
    }
  }
  return { drawOffscreen, render: () => renderPipeline.render() };
}

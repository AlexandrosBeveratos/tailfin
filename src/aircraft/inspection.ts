import * as THREE from 'three/webgpu';
import { DisposableBag } from '@engine/core/disposable';
import { createPaint } from '@engine/three/canvas-texture';
import type { AircraftId, FinishPreview, InspectionView } from '@/contracts';
import type { AircraftFinish } from '@/config/liveries.catalog';
import { FLEET } from '@/config/fleet.catalog';
import { bindPaint } from './flight-livery';
import type { Airframe } from './runtime';

function lightStage(scene: THREE.Scene, size: number, bag: DisposableBag) {
  const { ctx, texture } = createPaint(1024, 768, bag, false);
  const sky = ctx.createLinearGradient(0, 0, 130, 768);
  sky.addColorStop(0, '#0a182a');
  sky.addColorStop(0.47, '#35536e');
  sky.addColorStop(0.68, '#52697b');
  sky.addColorStop(1, '#111e2d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 768);
  const glow = ctx.createRadialGradient(130, 286, 0, 130, 286, 680);
  glow.addColorStop(0, '#ffe0b340');
  glow.addColorStop(1, '#ffce9100');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 768);
  texture.flipY = true;
  scene.background = texture;
  const key = new THREE.DirectionalLight(0xffefd8, 2.5);
  key.position.set(-1, 1.5, -1.1).multiplyScalar(size);
  key.castShadow = true;
  const bounds = size * 0.72;
  Object.assign(key.shadow.camera, {
    left: -bounds,
    right: bounds,
    top: bounds,
    bottom: -bounds,
    near: 0.1,
    far: 4 * size,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = size * 0.0004;
  key.shadow.radius = 3;
  bag.add(() => key.shadow.dispose());
  const edge = new THREE.DirectionalLight(0xc6e6ff, 3.3);
  edge.position.set(0.9, 0.54, 1.4);
  const rim = new THREE.DirectionalLight(0xffcc8d, 1.5);
  rim.position.set(-0.22, 0.1, 1);
  scene.add(new THREE.HemisphereLight(0xe1eeff, 0x8fa1c1, 1.38), key, edge, rim);
}

/** Draw into a second canvas on the flight GPU. Nothing on the flight scene is reparented. */
export function createInspection(
  renderer: THREE.WebGPURenderer,
  canvas: HTMLCanvasElement,
  { exterior, rig, preparePreview }: Airframe,
  id: AircraftId,
  initial: AircraftFinish,
): FinishPreview {
  const bag = new DisposableBag();
  try {
    const target = bag.track(new THREE.CanvasTarget(canvas));
    const scene = new THREE.Scene();
    const model = exterior.clone();
    model.visible = true;
    model.position.set(0, 0, 0);
    model.quaternion.identity();
    preparePreview?.(model, bag);
    const bounds = new THREE.Box3().setFromObject(model, true);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const span = FLEET[id].span;
    const length = size.z;
    const scale = Math.max(length, span);
    const camera = new THREE.PerspectiveCamera(22, 1, scale * 0.005, scale * 14);
    const paint = bindPaint(model, rig, bag, true);
    scene.add(model);
    lightStage(scene, scale, bag);
    const still = !canvas.isConnected;
    let yaw = still ? 0.37 : 0.63,
      pitch = still ? 0.215 : 0.29,
      zoom = still ? 0.93 : 1;
    let pose: InspectionView = 'overview';
    let frame = 0;
    let finish = initial;
    const lookAt = new THREE.Vector3();
    function draw() {
      frame = 0;
      const width = still ? 640 : canvas.clientWidth,
        height = still ? 360 : canvas.clientHeight;
      if (bag.isDisposed || !width || !height) return;
      const ratio = Math.min(2, 2250 / Math.max(width, height));
      camera.aspect = width / height;
      const tail = pose === 'tail';
      const extent = tail
        ? length * 0.4
        : pose === 'profile'
          ? length
          : pose === 'overview'
            ? Math.max(length, 0.8 * span)
            : scale;
      const vertical = tail ? size.y * 1.25 : pose === 'above' ? length * 1.18 : scale * 0.48;
      const d = (Math.max(extent / camera.aspect, vertical) * 3.04) / zoom;
      lookAt.copy(center);
      if (tail) {
        lookAt.y += size.y * 0.14;
        lookAt.z += length * 0.386;
      }
      camera.position
        .set(-Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch))
        .multiplyScalar(d)
        .add(lookAt);
      camera.lookAt(lookAt);
      camera.updateProjectionMatrix();
      paint(finish);
      const original = renderer.getCanvasTarget();
      try {
        renderer.setCanvasTarget(target);
        // Resize events reach the backend only while this canvas is active.
        if (
          canvas.width !== Math.floor(width * ratio) ||
          canvas.height !== Math.floor(height * ratio)
        )
          target.setDrawingBufferSize(width, height, ratio);
        renderer.render(scene, camera);
      } finally {
        renderer.setCanvasTarget(original);
      }
    }
    function schedule() {
      if (!frame && !bag.isDisposed) frame = requestAnimationFrame(draw);
    }
    if (!still) {
      const observer = new ResizeObserver(schedule);
      observer.observe(canvas);
      bag.add(() => observer.disconnect());
    }
    bag.add(() => {
      cancelAnimationFrame(frame);
      scene.clear();
    });
    draw();
    return {
      dispose: () => bag.dispose(),
      paint(next) {
        finish = next;
        schedule();
      },
      orbit(dx, dy) {
        yaw += dx * 0.009;
        pitch = THREE.MathUtils.clamp(pitch + dy * 0.007, -1.56, 1.56);
        schedule();
      },
      pose(view) {
        pose = view;
        zoom = 1;
        yaw =
          view === 'overview'
            ? 0.63
            : view === 'tail'
              ? -0.23
              : view === 'above'
                ? -Math.PI / 2
                : 0;
        pitch =
          view === 'overview' ? 0.29 : view === 'above' ? 1.56 : view === 'tail' ? 0.13 : 0.156;
        schedule();
      },
      zoom(factor) {
        zoom = THREE.MathUtils.clamp(zoom * factor, 0.62, 3.75);
        schedule();
      },
    };
  } catch (error) {
    bag.dispose();
    throw error;
  }
}

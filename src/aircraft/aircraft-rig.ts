import * as THREE from 'three/webgpu';
import type { AircraftId } from '@/contracts';
import { AIRCRAFT_MODULES } from './registry';
import type { AircraftRigUpdateInput } from './runtime';

export interface AircraftRigHandle {
  readonly pilotEyeLocal: THREE.Vector3;
  attach(root: THREE.Object3D, id: AircraftId): void;
  syncTransform(position: THREE.Vector3, quaternion: THREE.Quaternion): void;
  updateArticulated(input: AircraftRigUpdateInput): void;
  dispose(): void;
}

interface Binding {
  readonly id: AircraftId;
  readonly update: (input: AircraftRigUpdateInput) => void;
}

export function createAircraftRig(): AircraftRigHandle {
  const pilotEyeLocal = new THREE.Vector3();
  let aircraftRoot: THREE.Object3D | undefined;
  let current: Binding | undefined;
  // A cached airframe may already have deflected controls. Rebinding would use that pose as neutral.
  const bindings = new WeakMap<THREE.Object3D, Binding>();

  function attach(root: THREE.Object3D, id: AircraftId) {
    let binding = bindings.get(root);
    if (!binding || binding.id !== id) {
      binding = { id, update: AIRCRAFT_MODULES[id].bindControls(root) };
      bindings.set(root, binding);
    }
    const eye = root.getObjectByName('Pilot_Eye_Anchor');
    if (eye) root.worldToLocal(eye.getWorldPosition(pilotEyeLocal));
    else pilotEyeLocal.set(0, 0, 0);
    current = binding;
    aircraftRoot = root;
  }
  function syncTransform(position: THREE.Vector3, quaternion: THREE.Quaternion): void {
    if (aircraftRoot) {
      aircraftRoot.position.copy(position);
      aircraftRoot.quaternion.copy(quaternion);
    }
  }

  return {
    pilotEyeLocal,
    attach,
    syncTransform,
    updateArticulated(input) {
      current?.update(input);
    },
    dispose() {
      current = undefined;
      aircraftRoot = undefined;
    },
  };
}

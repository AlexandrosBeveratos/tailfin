import * as THREE from 'three/webgpu';
import type { AircraftRigUpdateInput } from '../../runtime';
import { bindNavigationLights } from '../../navigation-lights';

export function bindAirbusControls(root: THREE.Object3D) {
  const lights = bindNavigationLights(root);
  const rotors: THREE.Object3D[] = [];
  const surfaces: { part: THREE.Object3D; axis: THREE.Vector3 }[] = [];
  let propAngleRad = 0;

  root.traverse((obj) => {
    if (obj.name.startsWith('Rotor_')) rotors.push(obj);
    if (Array.isArray(obj.userData['hinge']))
      surfaces.push({
        part: obj,
        axis: new THREE.Vector3().fromArray(obj.userData['hinge']).normalize(),
      });
  });
  return function update(input: AircraftRigUpdateInput) {
    lights(input);
    const { rpm, dt, flapsActual, aileronDeflection, elevatorDeflection, rudderDeflection } = input;
    propAngleRad = (propAngleRad + (rpm / 60) * Math.PI * 2 * dt) % (Math.PI * 2);
    for (const rotor of rotors) rotor.rotation.z = propAngleRad;
    for (const { part, axis } of surfaces) {
      const direction = Math.sign(axis.x);
      const angle = part.name.startsWith('JetFlap')
        ? flapsActual * 0.48 * direction
        : part.name.startsWith('JetRoll')
          ? -aileronDeflection * 0.26
          : part.name.startsWith('JetPitch')
            ? -direction * elevatorDeflection * 0.27
            : -rudderDeflection * 0.29;
      part.quaternion.setFromAxisAngle(axis, angle);
    }
  };
}

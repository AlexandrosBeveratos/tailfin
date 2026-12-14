import * as THREE from 'three/webgpu';
import type { DisposableBag } from '@engine/core/disposable';

export const LANDING_GEAR_NAMES = {
  nose: 'LandingGear_Nose',
  left: 'LandingGear_Main_L',
  right: 'LandingGear_Main_R',
} as const;

/** Roughly 105°: just enough for the legs to swing up inside the belly. */
export const LANDING_GEAR_RETRACT_RAD = (105 * Math.PI) / 180;

interface GearMaterials {
  readonly strut: THREE.MeshStandardMaterial;
  readonly chrome: THREE.MeshStandardMaterial;
  readonly rubber: THREE.MeshStandardMaterial;
  readonly hub: THREE.MeshStandardMaterial;
}

function createMaterials(bag: DisposableBag): GearMaterials {
  const track = <T extends { dispose(): void }>(resource: T) => bag.track(resource);
  return {
    strut: track(
      new THREE.MeshStandardMaterial({
        name: 'GearStrut',
        color: 0x6f757c,
        metalness: 0.82,
        roughness: 0.42,
      }),
    ),
    chrome: track(
      new THREE.MeshStandardMaterial({
        name: 'GearChrome',
        color: 0xc2c8cf,
        metalness: 0.95,
        roughness: 0.2,
      }),
    ),
    rubber: track(
      new THREE.MeshStandardMaterial({
        name: 'GearRubber',
        color: 0x111316,
        metalness: 0.04,
        roughness: 0.94,
      }),
    ),
    hub: track(
      new THREE.MeshStandardMaterial({
        name: 'GearHub',
        color: 0xa8aeb5,
        metalness: 0.72,
        roughness: 0.34,
      }),
    ),
  };
}

interface MeshSpec {
  readonly bag: DisposableBag;
  readonly parent: THREE.Object3D;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
}

function addMesh({ bag, parent, geometry, material, position, rotation }: MeshSpec): THREE.Mesh {
  bag.track(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addWheel(
  bag: DisposableBag,
  parent: THREE.Object3D,
  materials: GearMaterials,
  radius: number,
  width: number,
  x: number,
  y: number,
  z: number,
) {
  addMesh({
    bag,
    parent,
    geometry: new THREE.CylinderGeometry(radius, radius, width, 22),
    material: materials.rubber,
    position: [x, y, z],
    rotation: [0, 0, Math.PI / 2],
  });
  addMesh({
    bag,
    parent,
    geometry: new THREE.CylinderGeometry(radius * 0.47, radius * 0.47, width * 1.08, 16),
    material: materials.hub,
    position: [x, y, z],
    rotation: [0, 0, Math.PI / 2],
  });
}

function createNoseGear(bag: DisposableBag, materials: GearMaterials): THREE.Group {
  const gear = new THREE.Group();
  gear.name = LANDING_GEAR_NAMES.nose;
  gear.position.set(0, -2.35, -26.5);
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.17, 0.2, 1.4, 12),
    material: materials.strut,
    position: [0, -0.7, 0],
  });
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.11, 0.15, 1.15, 12),
    material: materials.chrome,
    position: [0, -1.85, 0],
  });
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.075, 0.075, 1.02, 10),
    material: materials.strut,
    position: [0, -2.42, 0],
    rotation: [0, 0, Math.PI / 2],
  });
  addWheel(bag, gear, materials, 0.46, 0.27, 0.35, -2.42, 0);
  addWheel(bag, gear, materials, 0.46, 0.27, -0.35, -2.42, 0);
  return gear;
}

function createMainGear(
  bag: DisposableBag,
  materials: GearMaterials,
  name: string,
  side: 1 | -1,
): THREE.Group {
  const gear = new THREE.Group();
  gear.name = name;
  gear.position.set(side * 4.6, -2.45, -1.5);
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.24, 0.28, 1.6, 14),
    material: materials.strut,
    position: [0, -0.8, 0],
  });
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.15, 0.2, 1.25, 14),
    material: materials.chrome,
    position: [0, -2.2, 0],
  });
  addMesh({
    bag,
    parent: gear,
    geometry: new THREE.CylinderGeometry(0.14, 0.14, 1.75, 12),
    material: materials.strut,
    position: [0, -2.75, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  for (const z of [-0.7, 0.7]) {
    addWheel(bag, gear, materials, 0.62, 0.44, -0.4, -2.75, z);
    addWheel(bag, gear, materials, 0.62, 0.44, 0.4, -2.75, z);
  }
  return gear;
}

/** Built in code because the A350 airframe asset ships with the belly closed. */
export function createAirbusLandingGear(bag: DisposableBag): THREE.Group {
  const materials = createMaterials(bag);
  const root = new THREE.Group();
  root.name = 'LandingGear';
  root.add(
    createNoseGear(bag, materials),
    createMainGear(bag, materials, LANDING_GEAR_NAMES.left, -1),
    createMainGear(bag, materials, LANDING_GEAR_NAMES.right, 1),
  );
  return root;
}

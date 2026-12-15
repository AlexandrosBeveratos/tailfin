import * as THREE from 'three/webgpu';
import { expect, it, onTestFinished } from 'vitest';
import { bindAirbusControls } from '@/aircraft/models/a350/animation';
import { createAirbusLandingGear } from '@/aircraft/models/a350/gear';
import { DisposableBag } from '@engine/core/disposable';
import { loadTestModel } from './glb';

type Face = { triangle: THREE.Triangle; box: THREE.Box3 };
const cachedFaces = new WeakMap<THREE.BufferGeometry, Face[]>();

function faces(geometry: THREE.BufferGeometry) {
  const cached = cachedFaces.get(geometry);
  if (cached) return cached;
  const position = geometry.getAttribute('position');
  const count = geometry.index?.count ?? position.count;
  const vertex = (i: number) => geometry.index?.getX(i) ?? i;
  const result: Face[] = [];
  for (let i = 0; i < count; i += 3) {
    const triangle = new THREE.Triangle().setFromAttributeAndIndices(
      position,
      vertex(i),
      vertex(i + 1),
      vertex(i + 2),
    );
    const box = new THREE.Box3().setFromPoints([triangle.a, triangle.b, triangle.c]);
    result.push({ triangle, box });
  }
  cachedFaces.set(geometry, result);
  return result;
}

function pierces(edges: THREE.Triangle, face: THREE.Triangle) {
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  function cuts(a: THREE.Vector3, b: THREE.Vector3) {
    ray.origin.copy(a);
    ray.direction.subVectors(b, a).normalize();
    return (
      ray.intersectTriangle(face.a, face.b, face.c, false, hit) !== null &&
      a.distanceToSquared(hit) <= a.distanceToSquared(b)
    );
  }
  return cuts(edges.a, edges.b) || cuts(edges.b, edges.c) || cuts(edges.c, edges.a);
}

function intersects(moving: THREE.Mesh, part: THREE.Mesh) {
  // Reject distant faces in the panel's local frame before transforming any vertices.
  const local = moving.matrixWorld.clone().invert().multiply(part.matrixWorld);
  const bounds = moving.geometry.boundingBox!;
  const inPart = bounds.clone().applyMatrix4(local.clone().invert());
  if (!inPart.intersectsBox(part.geometry.boundingBox!)) return false;
  const panel = new THREE.Triangle();
  const panelBox = new THREE.Box3();
  return faces(part.geometry).some(({ triangle, box }) => {
    if (!inPart.intersectsBox(box)) return false;
    panel.copy(triangle);
    panel.a.applyMatrix4(local);
    panel.b.applyMatrix4(local);
    panel.c.applyMatrix4(local);
    if (!bounds.intersectsTriangle(panel)) return false;
    panelBox.makeEmpty().expandByPoint(panel.a).expandByPoint(panel.b).expandByPoint(panel.c);
    return faces(moving.geometry).some(
      ({ triangle: face, box: faceBox }) =>
        faceBox.intersectsBox(panelBox) && (pierces(face, panel) || pierces(panel, face)),
    );
  });
}

function meshes(root: THREE.Object3D) {
  const parts = root.getObjectsByProperty('isMesh', true) as THREE.Mesh[];
  for (const part of parts) part.geometry.computeBoundingBox();
  return parts;
}

function gearSweep(scene: THREE.Object3D) {
  const update = bindAirbusControls(scene);
  return (gearActual: number, flapsActual = 0) => {
    update({
      gearActual,
      flapsActual,
      elapsed: 0,
      dt: 0,
      rpm: 0,
      throttle: 0,
      aileronDeflection: 0,
      elevatorDeflection: 0,
      rudderDeflection: 0,
      weather: 'sky-clear',
      cameraMode: 'chase',
    });
    scene.updateMatrixWorld();
  };
}

it(
  'keeps the A350 main doors clear of the strut doors and wheel wells as they open',
  { timeout: 15_000 },
  async () => {
    const scene = await loadTestModel('a350-1000');
    const pose = gearSweep(scene);
    // The hinge pins intentionally pass through the door edges.
    const walls = meshes(scene.getObjectByName('WheelWells')!).filter(
      ({ material }) => Array.isArray(material) || material.name !== 'Titanium',
    );
    expect(walls.length).toBeGreaterThan(0);
    for (const side of ['L', 'R']) {
      const main = meshes(scene.getObjectByName(`DoorMain${side}`)!);
      const strut = meshes(scene.getObjectByName(`DoorMainLeg${side}`)!);
      expect(main.length).toBeGreaterThan(0);
      expect(strut.length).toBeGreaterThan(0);
      const panels = [...main, ...strut];
      const adjacent = [...walls, ...strut];
      // The closest pass of the stepped panel happens before the first tire sample.
      for (const stroke of [0, 0.01, 0.0125, 0.017, 0.02, 0.03]) {
        pose(stroke);
        for (const panel of panels) {
          const obstacles = main.includes(panel) ? adjacent : walls;
          const hit = obstacles.find((part) => intersects(panel, part));
          expect(hit?.name, `${panel.name} at gear ${stroke}`).toBeUndefined();
        }
      }
    }
  },
);

it.each([0, 1])(
  'keeps A350 tires clear of the airframe and doors with flaps at %i',
  { timeout: 15_000 },
  async (flapsActual) => {
    const bag = new DisposableBag();
    onTestFinished(() => bag.dispose());
    const scene = await loadTestModel('a350-1000');
    const body = scene.getObjectByName('Airframe')!;
    const hull = meshes(body);
    const gear = createAirbusLandingGear(bag);
    const tires = meshes(gear).filter(
      ({ material }) => !Array.isArray(material) && material.name === 'GearRubber',
    );
    expect(tires).toHaveLength(3);
    body.add(gear);
    const pose = gearSweep(scene);

    // Positive control: the same sweep must catch a nose door stuck shut.
    const stuck = body.getObjectByName('DoorNoseL')!.clone();
    body.add(stuck);
    const panels = meshes(stuck);
    let detected = false;
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const gearActual = i / steps;
      pose(gearActual, flapsActual);
      for (const tire of tires) {
        const hit = hull.find((part) => intersects(tire, part));
        expect(hit?.name, `${tire.parent?.parent?.name} at gear ${gearActual}`).toBeUndefined();
        detected ||= panels.some((part) => intersects(tire, part));
      }
    }
    expect(detected).toBe(true);
  },
);

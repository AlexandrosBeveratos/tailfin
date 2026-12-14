import { Mesh, type Object3D } from 'three/webgpu';

// A bare instanceof check drops the default geometry and material types.
export function isMesh(node: Object3D): node is Mesh {
  return node instanceof Mesh;
}

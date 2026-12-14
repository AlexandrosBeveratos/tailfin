import * as THREE from 'three/webgpu';
import type { AircraftRigUpdateInput } from './runtime';
import { isMesh } from './mesh';

export function bindNavigationLights(root: THREE.Object3D) {
  const strobe = new Map<THREE.MeshStandardMaterial, number>();
  const nav = new Map<THREE.MeshStandardMaterial, number>();
  const landing = new Map<THREE.MeshStandardMaterial, number>();
  root.traverse((obj) => {
    if (!isMesh(obj)) return;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      if (obj.name === 'NavLight_Tail' || mat.name === 'Mat_NavWhite')
        strobe.set(mat, Math.max(0.8, mat.emissiveIntensity || 1.2));
      else if (
        obj.name === 'NavLight_Port' ||
        obj.name === 'NavLight_Stbd' ||
        mat.name === 'Mat_NavRed' ||
        mat.name === 'Mat_NavGreen'
      )
        nav.set(mat, Math.max(1, mat.emissiveIntensity || 1.5));
      else if (
        obj.name === 'LandingLight_L' ||
        obj.name === 'LandingLight_R' ||
        mat.name === 'Mat_LandingBeam'
      )
        landing.set(mat, Math.max(1, mat.emissiveIntensity || 1.8));
    }
  });
  return function update({ weather, elapsed, flapsActual }: AircraftRigUpdateInput) {
    const cycle = elapsed % 1.35;
    const strobeOn = (cycle >= 0.0 && cycle < 0.055) || (cycle >= 0.12 && cycle < 0.175);
    const isImcCore = weather === 'imc-storm';
    const strobeBoost = strobeOn ? (isImcCore ? 6.2 : 4.8) : isImcCore ? 0.55 : 0.45;

    const navBoost = strobeOn ? (isImcCore ? 3.2 : 2.6) : isImcCore ? 1.35 : 1.15;
    const stormBoost = isImcCore
      ? 2.8
      : weather === 'thunderstorm' || weather === 'overcast-rain' || flapsActual > 0.1
        ? 2.2
        : 0.85;

    for (const [mat, base] of strobe) mat.emissiveIntensity = base * strobeBoost;
    for (const [mat, base] of nav) mat.emissiveIntensity = base * navBoost;
    for (const [mat, base] of landing) mat.emissiveIntensity = base * stormBoost;
  };
}

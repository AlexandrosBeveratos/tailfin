import type { Group } from 'three/webgpu';
import type { AtmosphereCloudsHandle, TerrainWorldHandle } from '@/contracts';
import type { SceneDirectorState } from './scene-director';

export function buildFlightLayerToggles(deps: {
  aircraftGroup: Group;
  state: SceneDirectorState;
  atmosphere: AtmosphereCloudsHandle;
  terrain: TerrainWorldHandle;
}) {
  const { aircraftGroup, state, atmosphere, terrain } = deps;
  return [
    {
      id: 'aircraft',
      label: 'Aircraft',
      visible: true,
      onChange: (visible: boolean) => {
        aircraftGroup.visible = visible;
      },
    },
    {
      id: 'clouds',
      label: 'Volumetric Clouds',
      visible: true,
      onChange: (visible: boolean) => {
        state.cloudsVisible = visible;
        atmosphere.resetTemporalHistory?.();
      },
    },
    {
      id: 'terrain',
      label: 'Real-Earth Terrain',
      visible: true,
      onChange: (visible: boolean) => terrain.setTerrainVisible(visible),
    },
    {
      id: 'ocean',
      label: 'Endless Ocean',
      visible: true,
      onChange: (visible: boolean) => terrain.setOceanVisible?.(visible),
    },
    {
      id: 'weatherFx',
      label: 'Weather FX',
      visible: true,
      onChange: (visible: boolean) => {
        state.weatherFxVisible = visible;
      },
    },
  ];
}

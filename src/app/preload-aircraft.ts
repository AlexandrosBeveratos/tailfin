import type { DisposableBag } from '@engine/core/disposable';
import { DEFAULT_AIRCRAFT, type AircraftId } from '@/config/fleet.catalog';
import type { createFleet } from '@/aircraft/fleet';

/** A missing airframe in a shared view must not prevent a normal flight. */
export async function preloadAircraft(
  id: AircraftId,
  fleet: Pick<ReturnType<typeof createFleet>, 'preload'>,
  lifetime: Pick<DisposableBag, 'isDisposed'>,
  progress: (ratio: number) => void,
): Promise<AircraftId> {
  try {
    await fleet.preload(id, progress);
    return id;
  } catch (error) {
    if (id === DEFAULT_AIRCRAFT || lifetime.isDisposed) throw error;
    await fleet.preload(DEFAULT_AIRCRAFT, progress);
    return DEFAULT_AIRCRAFT;
  }
}

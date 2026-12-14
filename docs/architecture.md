# Architecture

[FlightDeck](../src/app/FlightDeck.tsx) translates a pilot’s choices into [commands](../src/contracts.ts). [createFlight](../src/app/create-flight.ts) owns one viewport and one simulation clock. An interactive frame and a [recorded frame](recording.md) use the same update path.

## One flight step

1. The [session](../src/gameplay/session.ts) steps every actor. Only the controlled actor receives flight input and owns the camera. Its geographic position advances the current activity. A zero-duration step can redraw a paused view.
2. The [motion model](../src/simulation/flight-model.ts) advances in metres and radians. East is +X, up is +Y and north is −Z. The [scene adapter](../src/simulation/flight-dynamics.ts) translates motion into control surfaces, instruments and camera movement.
3. [Terrain](../src/world/streaming/atlas-streamer.ts) recentres the local frame as the aircraft moves. An origin shift preserves the world positions of other actors. A teleport starts a new flight context and ends the activity.
4. Sky, terrain, sound and aircraft share the same conditions. Keep camera motion continuous across a turn. A deliberate cut invalidates the cloud history so the previous view cannot bleed into the next one.

## Choosing an extension point

- **Paint only.** Add a [scheme](../src/config/liveries.catalog.ts) to the compatible [fleet entries](../src/config/fleet.catalog.ts). The first scheme is the default.
- **Aircraft variant.** Give it a stable fleet ID and reuse the [assembly and controls](../src/aircraft/registry.ts) when the asset contract matches. A different mesh hierarchy or UV layout calls for a [new adapter](../src/aircraft/runtime.ts). See [registry tests](../tests/vehicle-registry.test.ts).
- **Flight physics.** Tune a [profile](../src/config/flight-profiles.ts) for changes to speed or handling. Add a [solver](../src/simulation/flight-model.ts) when the equations of motion change. See [motion tests](../tests/motion-model.test.ts).
- **Gameplay.** Use an [activity](../src/gameplay/timed-course.ts) to score the current flight. Add a [session actor](../src/gameplay/session.ts) when a second body needs its own position, lifetime or control handoff. See [session tests](../tests/gameplay.test.ts).
- **Places.** Use a [catalog entry](../src/navigation/global-landmarks.catalog.ts) for a new destination. Add a [dedicated model](../src/world/landmarks/landmark-models.ts) when mapped footprints miss a defining part of the skyline.

## Boundaries

The [fleet](../src/config/fleet.catalog.ts) describes available cameras, sound, paint and dynamics. The active airframe owns its GPU resources. A preview holds a separate lease so closing the hangar cannot retire the aircraft in flight.

The current solver models fixed-wing cruise. A [timed course](../src/gameplay/timed-course.ts) exercises the activity interface through the stage API, outside the flight menu. Ground contact, independent jumpers and other propulsion models would need their own simulation and presentation.

[Flight codes](sharing.md) identify a starting view. Local [preferences, photographs and cached tiles](../src/platform/storage) have separate lifetimes. A missing map tile can be downloaded again. A pilot’s photograph cannot.

# Recording a flight

Start `pnpm build && pnpm preview`. With WebGPU Chrome and FFmpeg (libx264) available, run these from a second terminal. Use `CHROME_BIN` to select a browser.

```sh
pnpm playtest
pnpm playtest:fleet
pnpm record:showcase --base-url http://127.0.0.1:4173 --plan examples/lofoten.json --out exports/lofoten.mp4
```

## Camera plans

Start with [Lofoten’s coastal orbit](../examples/lofoten.json), [Grand Prismatic Spring in daylight](../examples/yellowstone.json) or [Manhattan’s skyline](../examples/manhattan.json). See `pnpm record:showcase --help` for export options and the [plan validator](../scripts/record-showcase/plan.mjs) for cues.

Each cut locks the map. A smaller `spanMeters` gives finer detail but less room to move. If the camera leaves the loaded area, widen the span or split the shot. The recorder [checks coverage on every frame](../scripts/record-showcase/flight-capture.mjs) and replaces the output only after a successful encode.

The MP4 contains video only. [Credit any audio you add](third-party.md#sound).

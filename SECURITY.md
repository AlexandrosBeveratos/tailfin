# Security

Report suspected security issues privately using the repository's [security advisories](https://github.com/felixpy/tailfin/security/advisories/new) if private reporting is enabled. If unavailable, contact [the maintainer](https://github.com/felixpy) privately to arrange a channel. Do not include credentials or personal location history in a public issue.

Include the affected commit, browser, reproduction steps and expected impact. Only share a minimal test case with data you are authorized to share.

The application runs in the browser. Map and station requests reach third-party servers. Photos, saved places and settings are local to the browser origin. Treat exported images and location metadata as personal data. Capture tooling uses an isolated Chrome profile, and the debugging endpoint should remain local. The recorder accepts [data-only cues](docs/recording.md). Review the requested duration, locations, camera moves and weather before running a shared plan. Never paste code from a flight report into the console. Use a trusted local preview and keep your authenticated browser profile separate.

The [service guide](docs/third-party.md) describes network requests and local storage. A shared link exposes the page address and a catalog destination. Inspect the host before posting it. Do not share authentication tokens, geocoding queries, personal screenshots or raw logs containing local paths.

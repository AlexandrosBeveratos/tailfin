# Share a flight

Open **Esc → Flyby → Share**, or select a photo in **Album** and choose **Share view**. On localhost you get a portable code. A shared site uses the same code in a link. If the share sheet is unavailable, Tailfin tries the clipboard.

Paste the message into **Flyby → Import**, check the view and choose **Fly here**. Try this approach over Lofoten.

```text
tf:version=1;lat=67.98178;lon=12.90236;alt=6000;hdg=180;aircraft=a350-1000;shot=7;weather=golden-cumulus;cloud=0.51;sunEl=14;sunAz=238;yaw=0;pitch=0;zoom=1;targetX=7770.6;targetZ=5479;fov=32
#Tailfin
```

For a destination alone, use **World atlas → Copy flyby link**. Import also accepts a landmark ID such as [`lofoten-islands`](http://localhost:5173/?flight=tf:version=1;landmark=lofoten-islands) or a coordinate pair such as `68.15, 13.61`.

A flight code shares a starting position, aircraft, camera and conditions. It leaves out photos, custom markings and activity progress. Weather and terrain can change. For repeatable camera motion, share a [camera plan](recording.md).

**Check the coordinates before posting.** Links can appear in browser history and request logs. Pasting a code into Import reads it locally. Photographs may reveal a painted name or handle.

## Post to the project

A [Flyby issue](https://github.com/felixpy/tailfin/issues/new?template=flyby.yml) showcases a view. Include the code and what to watch for. Add a warning before any flashing imagery. Sharing a flight does not grant permission to republish it.

## Credit the sources you used

Adjust this starting point for the location, year, imagery providers and soundtrack in your work. Keep the attribution near the image or in the video credits and post description. See [all providers, licenses and sound credits](third-party.md).

> Captured in [Tailfin](https://github.com/felixpy/tailfin) by [Felix Yang](https://github.com/felixpy). Imagery © Esri and its licensors. Elevation via [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). [OpenFreeMap](https://openfreemap.org/) · [© OpenMapTiles](https://openmaptiles.org/) · Data from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Night lights via NASA GIBS, VIIRS 2016.

If EOX imagery is visible, add [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH, containing modified Copernicus Sentinel data 2021. Include the relevant sample authors, licenses, links and modifications for any recorded audio. Use the [sound ledger](../public/assets/audio/audio-credits.txt) and [sound credits](third-party.md#sound).

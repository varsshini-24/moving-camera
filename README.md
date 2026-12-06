# Moving Camera — Signal Lost

A dependency-free HTML5 Canvas platformer in which moving the camera changes the level. Play in a modern desktop browser; no build step or server is required.

## Run

Open `index.html` in a browser. For local web-server testing, run:

```powershell
py -m http.server 8000
```

Then visit `http://localhost:8000`.

## Controls

| Action | Controls |
| --- | --- |
| Move | `A` / `D` or Left / Right |
| Jump | `W`, `Space`, or Up |
| Pan camera | `I` / `J` / `K` / `L`, or click and drag |
| Pause / resume | `Esc` |
| Restart stage | `R` |
| Advance after a clear | `Enter` |

Jumping includes coyote time and input buffering. The pause screen has audio and camera-sensitivity settings.

## Game

Eight hand-built stages introduce camera-locked bridges and lifts, inverse and fractional parallax, mid-air camera placement, pressure-plate triggers, camera-lock zones, spikes, portals, and an optional Aperture Shard in each stage. The HUD shows the camera mode, pan distance and shifts, and a boundary gauge. Stage ratings, unlocks, shards, audio preference, and sensitivity are saved in `localStorage`.

Camera movement is part of the puzzle: camera-locked platforms move with the view, while parallax platforms move at a configurable fraction (or inverse) of the pan. Ride a moving platform, keep an eye on the ghost anchor, and avoid moving it into nearby geometry.

## Project files

- `index.html` — accessible canvas page and document metadata
- `style.css` — responsive 16:9 viewport styling
- `script.js` — game loop, physics, stages, camera, rendering, UI, persistence, and synthesized audio

The canvas uses a fixed 960×540 logical coordinate system and scales to fit the available viewport.

## Credits

Game design and 30-phase feature specification: [@varsshini-24](https://github.com/varsshini-24).

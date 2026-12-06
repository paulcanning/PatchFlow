# Third-party notices

PatchFlow is proprietary (see `LICENSE`), but it includes or depends on the following third-party work, which remains
under its own licence.

## Included in this repository

- **MediaPipe Pose Landmarker (lite) model**, `src/renderer/assets/pose_landmarker_lite.task`, by Google LLC.
  Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0.
  Used unmodified by the Body Tracking node.

## Libraries (installed by `npm install`, bundled into the built app)

These are not stored in this repository; each keeps its own licence, which ships in its package under `node_modules`.
The main ones are three.js (MIT), React and React DOM (MIT), React Flow / `@xyflow/react` (MIT), elkjs (EPL-2.0 or GPL-3.0, used under EPL-2.0),
MediaPipe Tasks Vision (Apache-2.0), marked (MIT), qrcode (MIT), node-syphon (MIT) and Electron (MIT). The full list,
with versions, is in `package-lock.json`.

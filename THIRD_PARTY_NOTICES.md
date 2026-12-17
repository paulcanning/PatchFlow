# Third-party notices

PatchFlow is proprietary (see `LICENSE`), but it includes or depends on the following third-party work, which remains
under its own licence.

## Included in this repository

- **MediaPipe Pose Landmarker (lite) model**, `src/renderer/assets/pose_landmarker_lite.task`, by Google LLC.
  Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0.
  Used unmodified by the Body Tracking node.

- **MediaPipe Selfie Segmentation model**, `src/renderer/assets/selfie_segmenter.tflite`, by Google LLC.
  Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0.
  Used unmodified by the Body Tracking node (its mask).

- **gl-transitions** (https://github.com/gl-transitions/gl-transitions), 46 transition shaders in
  `src/renderer/nodes/gl-transitions.ts` (each keeps its author and licence in its source), adapted by `src/renderer/engine/glt.ts`
  for Crossfade and Switcher. All are under the MIT licence below except `InvertedPageCurl` (the `page curl` style), which is
  under the BSD 3-Clause licence below.

  > MIT License
  >
  > Copyright (c) 2017-present gl-transitions contributors
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
  > files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
  > modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
  > Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
  > WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
  > COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
  > ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

  > Copyright (c) 2010 Hewlett-Packard Development Company, L.P. All rights reserved.
  >
  > Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following
  > conditions are met:
  >
  > * Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
  > * Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following
  >   disclaimer in the documentation and/or other materials provided with the distribution.
  > * Neither the name of Hewlett-Packard nor the names of its contributors may be used to endorse or promote products derived
  >   from this software without specific prior written permission.
  >
  > THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING,
  > BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT
  > SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
  > DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR
  > BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
  > (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
  > SUCH DAMAGE.

## Libraries (installed by `npm install`, bundled into the built app)

These are not stored in this repository; each keeps its own licence, which ships in its package under `node_modules`.
The main ones are three.js (MIT), React and React DOM (MIT), React Flow / `@xyflow/react` (MIT), elkjs (EPL-2.0 or GPL-3.0, used under EPL-2.0),
MediaPipe Tasks Vision (Apache-2.0), marked (MIT), qrcode (MIT), node-syphon (MIT) and Electron (MIT). The full list,
with versions, is in `package-lock.json`.

# Asset register

| Asset | Where | Source | Licence / terms | Status |
|---|---|---|---|---|
| Character and scenery art | `js/art.js`, `js/scene.js`, `js/game.js` | Written as drawing code for this project with Claude | No third-party assets | Review before public release |
| Three.js r160 (3D trial only) | `vendor/` | npm package `three@0.160.0` | MIT, see `vendor/three-LICENSE.txt` | OK |
| 3D room and Lulu (trial) | `js/trial3d.js` | Written as code for this project with Claude | No third-party assets | Trial |
| Music, ambience, sound effects | `js/audio.js` | Synthesised in code for this project | No third-party assets or samples | Review before public release |
| Dialogue text | `js/data.js` | Written for this project, based on the PRD | No third-party text intended | Review before public release |
| Spoken voices | `js/voices.js` | Generated on this Mac with the Kokoro-82M model through `kokoro-onnx` (voices am_puck, af_heart, bm_george, bm_fable, bm_lewis, am_onyx, am_echo) | Model: Apache 2.0. Wrapper: MIT | Review before public release |
| Fonts | `style.css` | Fonts already on the device; none shipped | n/a | OK |
| Character names | `js/data.js` | Working names from the PRD | No trademark check done | **Check before release** |

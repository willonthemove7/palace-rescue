# The Great Palace Rescue

A small browser adventure for a young child. Lulu and Shado rescue Bonic from the palace prison.
No installation, no account, no data collected, no outside links.

## Play on this Mac

Double-click `index.html`.

## Play on a tablet or phone (same Wi-Fi)

    python3 -m http.server 8000 --directory ~/Downloads/palace-rescue

Find the Mac's address with `ipconfig getifaddr en0`, then open `http://THAT-ADDRESS:8000`
on the tablet. Turn it sideways. Stop the server with Ctrl+C.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Walk | ◀ ▶ | Arrows or A / D |
| Jump | JUMP | Space, Up or W |
| Team move, star zap, open, peek | Star / key / door button | Enter or E |
| Pause, volume, mute, restart | ⏸ | P or Escape |

## The showdown with Shimmer

After Striker, jump over the bubbles and press the star button while Shimmer's shield is down.
Three hits win. Nobody gets hurt: pieces of armour pop off and Shimmer gives up.

## Folders

| Folder | What is in it |
|---|---|
| `index.html` | Double-click to play |
| `css/` | Page styling |
| `js/` | Game rules, words and sound. `js/3d/` draws the 3D world |
| `js/generated/` | Voices and character models, made by the scripts in `tools/` |
| `vendor/` | Three.js |
| `tools/` | Scripts that rebuild the voices, models and single file |
| `docs/` | Asset register |

Not kept in Git: `dist/` (the single file), `source-packs/` (KayKit zips, needed only by
`tools/make-models.py`), `models/` and `.venv/` (needed only by `tools/make-voices.py`).

## Changing things

- Names, lines, level layout: `js/data.js`
- 3D characters: `js/3d/chars3d.js`. 3D scenery and camera: `js/3d/world3d.js`
- After changing a name or line: `.venv/bin/python tools/make-voices.py` (needs a Mac and Node)

Voice setup, needed once (the `.venv` and `models` folders are not kept in Git):

    brew install python@3.12
    $(brew --prefix python@3.12)/bin/python3.12 -m venv .venv
    .venv/bin/pip install kokoro-onnx==0.7.0 soundfile==0.14.0
    mkdir -p models && cd models
    curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
    curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin

## Before sharing publicly

- Check the asset register (`docs/ASSETS.md`).
- Check the character names. "Bonic" and "Shado" are close to well-known franchise names.

## Play-test notes (PRD section 12)

Watch where the child succeeds, hesitates, gets confused or loses interest:

- Controls:
- Favourite characters and lines:
- Too long, too fast, too hard:
- Sounds too loud or repetitive:

## One file for another device

`python3 tools/make-single.py` writes `dist/The-Great-Palace-Rescue.html`, the whole game in one file. Run it again after any change.

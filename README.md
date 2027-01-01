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
| Team move, open, peek | Star / key / door button | Enter or E |
| Pause, volume, mute, restart | ⏸ | P or Escape |

## Changing things

- Names, lines, level layout: `js/data.js`
- After changing a name or line: `node tools/make-voices.js` (needs a Mac)

## Before sharing publicly

- Replace the test voices (see `ASSETS.md`).
- Check the character names. "Bonic" and "Shado" are close to well-known franchise names.

## Play-test notes (PRD section 12)

Watch where the child succeeds, hesitates, gets confused or loses interest:

- Controls:
- Favourite characters and lines:
- Too long, too fast, too hard:
- Sounds too loud or repetitive:

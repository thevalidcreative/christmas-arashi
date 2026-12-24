# Developing Christmas Arashi

A dark Christmas ninja platformer in ten levels, for phones and computers. Built with Phaser 3, TypeScript and Vite. All artwork, sound and levels are original; the music is newly arranged from public domain carols.

## Run it

```sh
npm install
npm run dev       # play at the address it prints
npm run build     # finished game in dist/
npm run preview   # play the finished build
```

`dist/` is a plain static site. Host it at the root of an HTTPS address for installing and offline play to work.

## Controls

| | Keyboard | Phone |
| --- | --- | --- |
| Move | Arrow keys, or A and D | Left and right buttons |
| Jump, again in the air | Space, Up or W | Big button |
| Sword | J or X | Sword button |
| Throwing star | K or C | Star button |
| Pause | Esc or P | Pause button |

## Test it

```sh
npm test                                             # rules, levels and saving
npx vite --port 5180 --strictPort                    # leave running for the next two
node tests/browser.ts play 0 1 2 3 4 5 6 7 8 9       # a bot finishes each level with real key presses
node tests/touch.ts                                  # real multi-touch on an emulated phone
npm run build && node tests/release.ts               # saving, offline play, updates, installing
```

The browser tests need Chrome. Set `CHROME` to its program if it is not found.

## Change it

- Levels are text files in `src/levels/maps`; the characters are explained in `src/logic/Level.ts`. After changing one, repaint it with `python3 tools/art/terrain.py <level id>` (needs Pillow and numpy).
- How the player feels: `src/config/tuning.ts`. Enemies, traps and the boss: `src/config/enemies.ts`.
- Sound and music: `python3 tools/generate_audio.py` (needs numpy and ffmpeg).

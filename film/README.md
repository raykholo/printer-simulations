# The Printrbot Play film

A 37 second film of the Printrbot Play: 1920x1080, 30 fps, no sound. Everything in it is the model and the print of this repository,
drawn by a program, so every scene can be changed and rendered again. The same frame number always gives the same picture.

You need Node 20 or newer, Python 3, ffmpeg and bash.

```
cd film
npm install && npx playwright install chromium
./build.sh                                  # makes out/site, a copy of the viewer for the film
node shoot.mjs out/stills 1 each:3          # three stills per scene, to judge a change
node shoot.mjs out/frames 2                 # all 1032 frames at 3840x2160 (1 instead of 2: 1920x1080)
./cut.sh out/frames play.mp4 end-card.png   # the film; without end-card.png it ends on the printer
```

`shoot.mjs` prints the graphics it found. If it says SwiftShader, it draws without the graphics card: right, but slow. On Linux with an
NVIDIA card, `GL="--use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist" node shoot.mjs ...` helps. Run `./build.sh` again after every change to `film.js`.

## Changing it

All of it is in `film.js`:

| What | Where |
| --- | --- |
| Scenes, their order and length in seconds | `SHOTS` |
| Camera | `look(target, angle around, height angle, distance, lens)` in each scene |
| Covers and screws: 0 off, 1 on | `put(..., {cov})`; which part flies in when, and from where: `cover` |
| Lights, background, floor | the block `studio` |
| One scene only | `node shoot.mjs out/covers 2 378-659`, then `./cut.sh out/covers covers.mp4` |

The first layer follows the simulated print. The other head movements, the ones in the time-lapse too, are staged so that they look calm.

`end.html` is the end card's source (it wants SolidCraft's `solidcraft-mark.svg` beside it); `end-card.png` is the picture made from it. The SolidCraft name and logo belong to SolidCraft.
Credits for the printer's design and its parts: the README one folder up.

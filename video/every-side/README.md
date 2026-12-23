# One aircraft. Seen from every side.

The film of the public CV: 60 s, 1920×1080, 30 fps, 100 BPM. It opens from the end of the page and is served from
`assets/brief/`. Picture, letters, light, clouds and music are code: no stock footage, no 3D files, no samples.

| Starts | Scene | What it says |
|---|---|---|
| 0.0 s | `open` | Most people see an aircraft. A Tornado tears out of a cloud, time stops, the skin turns to glass: I see every system inside it. |
| 7.2 s | `title` | The name stands in the clouds and the jet flies through one letter. |
| 12.0 s | `data` | Every part of the Eurodrone lands on a violet floor, the colour of data on the page, in order, and becomes a chart. Procurement and supply chain. |
| 19.2 s | `power` | The powerplant opens, each module is checked, then ice and a bird strike. Eurodrone powerplant. |
| 26.4 s | `programme` | A330 MRTT refuelling. From above, the four aircraft draw a plan with their trails. Programme office. |
| 36.0 s | `avionics` | At night only the wiring shines, and an aircraft grows around it: Tornado, Eurodrone, Ravenstorm. Then they talk to each other. |
| 48.0 s | `finale` | The formation, the certificates, and the contact card over three trails. |

The titles say "From February 2027", so the film is right before and after that date.

## How it is made

- **Aircraft** live in `assets/cv/aircraft.js` (built with `geometry.js`), because the page uses the same ones in real time:
  four models, 2,484 parts, each with a name, a family and a place to go when the aircraft comes apart. They are artistic
  models drawn from public pictures and dimensions, not engineering data.
- **Renderer** (`engine/`): three.js plus GLSL. Every frame is the average of 64 moments with different camera, light and
  time samples, which gives real motion blur, depth of field and soft shadows. The clouds are ray marched through 3D noise
  with multiple scattering and an atmosphere model; jets, engines and trails cut into them. Film-like tone curve at the end.
- **Choreography** (`scenes.js`): one function per scene, `update(t)`. Nothing depends on a clock, so any frame can be rendered alone.
- **Titles** (`captions.html`, `captions.js`) are HTML in B612, the typeface Airbus commissioned for cockpit screens.
- **Music** (`audio/score.py`): synthesised with NumPy at 48 kHz, cut on the same bars as the picture.
- **Three disciplines** (`disciplines.html`, `disciplines.mjs`): the picture of the page where one Eurodrone is seen through, whole
  and part by part, over the blue, green and violet that systems, programmes and data have everywhere on the page.

## Commands

From this folder, on a Windows PC with a GPU, Microsoft Edge, FFmpeg and Playwright (found in `video/showreel-21s`, or set
`PLAYWRIGHT_DIR`). Run one render at a time.

```text
node render.mjs still --scene=power --t=3 --w=960 --h=540 --n=16 --out=x.jpg   look at one frame
node build.mjs shots --tag=draft --w=640 --h=360 --n=8                         quick version of every shot
node build.mjs shots --tag=final --w=1920 --h=1080 --n=64                      final picture (about 35 min; it resumes)
node titles.mjs --out=renders/titles.mov                                       titles, transparent
python audio/score.py                                                          music
node build.mjs mix --tag=final                                                 renders/film.mkv, the master
node build.mjs web                                                             AV1 and H.264 for the page, and a copy for sharing
node stills.mjs                                                                chapter pictures, poster and link preview
node loops.mjs                                                                 the four background loops of the hero
node disciplines.mjs                                                           the picture of the three disciplines
node skies.mjs --w=4096 --n=48 --q=80                                          the two skies of the live career
```

To change one shot, delete its file in `renders/final/` and run `shots`, `mix` and `web` again. Each file must stay under
25 MiB, the limit of Cloudflare Pages. `renders/` is never committed.

## The live career

The career section of the page is not a video: it is WebGL2 without libraries (`assets/cv/stage*.js`), moved by the scroll.
`stage-show.js` is the script (what is where at each moment `u`, from 0, avionics, to 4, consulting), `stage-gl.js` draws,
`stage.js` connects it with the page, and `stage-models.js` builds the aircraft in a worker. `lab.html` shows one moment:
serve the repository and open `/video/every-side/lab.html?u=1.5`.

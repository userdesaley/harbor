# Harbor

**[Play now](https://userdesaley.github.io/harbor/)** in your browser. Nothing to install.

A harbor management game for the browser. You start with a debt, a broken dock and one bad boat, and work up to the Grand Harbor. Every morning brings a page with the choices of the day: which trips to take, whom to welcome, and what to do when Vivian comes for your best trips. Three.js, plain ES modules, no build step, no internet needed. In English and Hebrew: switch on the title screen or in Settings, page Play.

## Start

Serve the folder with any web server and open it, for example `python -m http.server 8000`, then http://localhost:8000/. In Apache under `htdocs/AIgames`: http://localhost/AIgames/harbor/

Opening `index.html` from the disk does not work, because browsers do not load modules from `file://`. You need WebGL and a window of at least 844 x 390. The game saves itself in the browser every 15 seconds. Settings, page Save, can save a copy as a file and load it again.

## Controls

| Input | Does |
|---|---|
| Left-drag, right-drag, wheel | Turn, move, zoom |
| Double-click | Look at a place |
| Right-click a destination | Send the selected boat there |
| W A S D or arrows, Q E, R T, + - | Move, turn, tilt, zoom |
| H, V, P | Home view, follow the boat, photo mode |
| Space, 1 2 3 | Pause, speed 1x 2x 4x |
| Y | Today, the page of the morning |
| B F C G M N L | Build, Fleet, Contracts, Goals, Map, Money, Locals |
| Tab, Esc, F3 | Next alert, close, frame rate |
| W A S D or arrows, or the buttons on the screen | Steer the boat, only in the beginning |

When every boat has to wait for the morning or the end of a storm, "Skip ahead" at the top passes the time.

## Files

| File | Content |
|---|---|
| `js/data.js` | All prices, pay, limits and tier goals |
| `js/content.js` | Events, contracts, guide, texts, weather and traits |
| `js/begin.js`, `js/wheel.js` | "From nothing": the first days, and you at the wheel |
| `js/people.js` | The locals and their stories, rare events, sights, the collection |
| `js/faces.js`, `js/sights.js` | Portraits and pictures; whale, balloon, fireworks and other sights in 3D |
| `js/sim.js` | The rules and the save. Runs without a browser |
| `js/layout.js`, `js/nav.js` | Where everything is, boat paths and harbor control |
| `js/world.js` with `sky`, `water`, `terrain`, `country`, `plants`, `buildings`, `buoys`, `life`, `folk` | The world |
| `js/fleet.js` with `ships`, `effects` | Vessels, wakes and smoke |
| `js/today.js`, `today.css` | The page of the morning |
| `js/main.js`, `ui.js`, `dom.js`, `camera.js`, `input.js`, `audio.js` | Frame loop, panels, drawing of panels, camera, input, sound |
| `js/lang.js`, `js/he.js` | The language switch and the Hebrew texts. Every new English text needs a line in `he.js` |
| `js/gfx.js`, `js/waves.js` | Shared drawing helpers and the shape of the waves |
| `docs/DESIGN.md` | How the game works, and why |

`window.harbor` holds `sim`, `world`, `fleet`, `cam` and `app` for the browser console.

## Tuning

Change numbers in `js/data.js`, never the keys. The screen reads them from there. Change how many good trips come back (`grow`) before the pay of a trip. Event prices and the weather table are in `js/content.js`. Then run, from this folder:

```sh
node tools/bots.mjs check          # rules, saves, refused actions, traffic
node tools/bots.mjs 60 1,2,3 all   # days, seeds, styles: the day each tier is reached
node tools/pairs.mjs               # what one building, boat or choice is worth
node tools/stories.mjs             # every story with every answer
node tools/begin.mjs               # the whole beginning with every answer
node tools/traffic.mjs             # no hulls may overlap; needed after changes to layout.js or nav.js
```

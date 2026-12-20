# Bak David • Drive through my portfolio

Explore my work in web and game development from the driver’s seat of a little red car. Park at a building to read about a role, follow the checkered flags to Lakeview Circuit, or try car bowling.

[Quick start](#quick-start) · [Local setup](#local-setup) · [Controls](#controls) · [Activities](#activities) · [Customization](#customization) · [Publishing](#publishing)

![A red car between WebGurus and Astrocade, with bright yellow parking pads and the pushable Bak David Portfolio sign](docs/portfolio.jpg)

## Quick start

**Just want to drive?** Open [index.html](index.html) from a local copy of the project. The compiled JavaScript and fonts are included, so the town works offline without installing anything.

1. Hold **W** or **↑** to drive toward Astrocade.
2. Park on the yellow square beneath the bouncing arrow.
3. Press **E** or tap **Explore** to open the experience. Press **Esc** or select **×** to close it.

You can also select a building’s label or open **Map** and choose a name to read the details. **Visit** parks the car there for you.

## Local setup

Use this workflow to change the portfolio or game. You’ll need Node.js 18 or newer, npm and a browser with WebGL 2 support. The project was tested with Node.js 22 and Microsoft Edge.

### 1. Open the project

If you already have the folder, open a terminal in the directory containing `package.json`. Otherwise, get a copy and enter the directory.

```sh
git clone https://github.com/BakDavid/bakdavid.github.io.git
cd bakdavid.github.io
```

Check that Node.js and npm are available.

```sh
node --version
npm --version
```

### 2. Install dependencies

```sh
npm ci
```

This installs the versions recorded in `package-lock.json`. Run it again when the lockfile changes. Three.js renders the scene, cannon-es handles rigid bodies, and esbuild bundles the JavaScript.

### 3. Preview your changes

```sh
npm run dev
```

Open [the local preview](http://127.0.0.1:8000/). Save your edits and refresh the browser. The development server rebuilds JavaScript on request. Stop it with **Ctrl+C**.

### 4. Build the production site

```sh
npm run build
```

This bundles and minifies [src/main.js](src/main.js) and its imports into `app.js` in the project root. Edit the source files and rebuild after JavaScript changes. HTML, CSS and fonts are served directly.

### 5. Check the build

Open `index.html` directly after stopping the server. Try the following checks before publishing.

- [ ] Drive onto a yellow square and open a role with **E**.
- [ ] Visit **University** and switch to **Certificates**.
- [ ] Push a tree or a title letter, then choose **Map → Reset drive**.
- [ ] Start a race and check that free driving resumes after the finish.
- [ ] Test the touch controls on a narrow screen and mute the audio.

## Language

Choose **HU** in the top bar for Hungarian or **EN** for English. Switching keeps your position and score. English is the default, and the browser remembers your choice when local storage is available.

## Controls

| Action | Keyboard | Touch or pointer |
| --- | --- | --- |
| Accelerate and reverse | **W** / **S** or **↑** / **↓** | Hold **↑** or **↓** |
| Steer | **A** / **D** or **←** / **→** | Hold **←** or **→** |
| Slow down | Release the drive key | Release the accelerator |
| Explore a stop | **E** on a yellow square | Tap the arrow, building name or **Explore** |
| Close a panel | **Esc** | Select **×** |

Sound is enabled by default and starts after your first interaction. Use the speaker button to mute it. Select the portrait to see my profile and contact links.

## Activities

**Career route** · Follow stops 1–5 from Astrocade back to Lynx Solutions. The university covers my degree and certificates. The construction site is an invitation to build something together.

**Lakeview Circuit** · Take the dirt road east of town past the checkered flags. At the grid, press **E** or tap **Start race**. You can also choose **Map → Race**. Follow the yellow arrows for one 945 m lap against the blue car. The minimap shows both cars. After a win, the crowd celebrates for four seconds while you keep driving.

**Fun zone** · Select the checkered flag or **Map → Fun zone**. Accelerate straight up a ramp to jump through a hoop. The landing display shows your distance and session best.

**Bowling** · Choose **Map → Bowling**. Launch the balls with the car or push pins directly. All ten pins count across multiple passes. **Retry** resets the rack and lines up the car.

## Customization

| File | What to change |
| --- | --- |
| [src/i18n.js](src/i18n.js) | Hungarian translations and language preferences. Match the English keys to the UI copy. |
| [src/ui.js](src/ui.js) | Roles, dates, map order, education, certificates, portrait and contact links |
| [src/town.js](src/town.js) | Buildings, parking pads, terrain, trees, title letters, car and stunt area |
| [src/main.js](src/main.js) | Controls, camera, driving, jumps, sound and interaction prompts |
| [src/physics.js](src/physics.js) | Collisions, object weight, impacts and distant trees |
| [src/circuit.js](src/circuit.js) | Track layout, dirt access road, grandstands and crowd animation |
| [src/race.js](src/race.js) | Opponent, countdown, lap timing and finish sequence |
| [src/bowling.js](src/bowling.js) | Pin scoring, strikes and celebrations |
| [index.html](index.html) and [style.css](style.css) | Page structure, overlays, fonts and responsive layout |

When moving a building, update its coordinates in `stops` and check its approach from the road. The parking position follows the building. Keep the stop indices consistent with the models and map order.

## Publishing

1. Run `npm run build` and verify the resulting local page.
2. For GitHub Pages serving the repository root, include the updated `app.js` alongside `index.html` and `style.css`. The build writes directly to the root.
3. Keep the entire `fonts/` directory, `three-LICENSE.txt` and `cannon-LICENSE.txt` with the site. Leave `node_modules/` and `.build/` out of the deployment.
4. After publishing, reload the live page and check the fonts, map, controls and contact links.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| PowerShell blocks `npm.ps1` | Use `npm.cmd ci`, `npm.cmd run dev` and `npm.cmd run build`. |
| The browser shows an older version | Rebuild `app.js`, then hard-refresh the page. |
| Only the directory opens | Check WebGL 2 support and browser graphics acceleration. The directory keeps the portfolio readable without 3D. |
| The car is far from town | Select **Map → Reset drive** to restore the starting scene. |
| No audio | Interact with the page and check the speaker button and browser tab mute setting. |



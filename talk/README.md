# talk/

Talk-specific demos — slide visuals built on the `homogeneous-spaces` engine.
Separate from `demos/` (the library showcase) so the talk has its own space and
a shared visual identity.

## Running

```sh
npm run talk <name>     # dev server for talk/<name>/main.ts
npm run dev <name>      # identical — resolves talk/ first, then demos/
npm run build <name>    # production build into dist/<name>
```

`npm run dev`/`build`/`preview` search `talk/` first, then `demos/`, so either
folder's demos run with the same commands.

## Shared style (`_shared/theme.ts`)

Every talk demo reads its look from one place, so the whole talk restyles from a
single edit:

- `BACKGROUND` — warm off-white (`#F7F5F0`, from stevejtrettel.com).
- `PALETTE` — curated hues (`red, orange, yellow, green, teal, blue, purple`)
  plus neutrals (`ink, slate, accent`) tuned to read on the cream background.
- `HUES` — the hue names in ring order, for cycling through colours.
- `STYLE` — default widths / opacity / segment counts.
- `createTalkApp(options)` — an `App` with the themed background and a light rig
  tuned for a bright scene, plus a `MeshBackend`. Returns `{ app, mesh }`.

## Demo format

A talk demo is `talk/<name>/main.ts`. The skeleton (see `palette/main.ts`):

```ts
import { createTalkApp, PALETTE } from '../_shared/theme';
// ... geometry + model imports ...

const { app, mesh } = createTalkApp({ cameraDistance: 3 });
const geom = /* a Geometry */;
const model = /* a Model for it */;

// author the scene in canonical coordinates; the model projects it
app.add(mesh.surface(/* ... */, model, { color: PALETTE.blue }));

app.start();
```

`palette/` is also the live colour reference: `npm run talk palette` renders
every hue as a point, a tube, and a surface on the shared background.

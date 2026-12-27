# Planium design

27 Dec 2026. Status: approved, with sign-in added at the user's request.

Items marked **(my call)** were chosen by Claude, not asked for. Change any of them.

## Why

To plan a real build: a home and workshop in one building, most likely on one floor, with things placed outside it too. Measurements must be trustworthy, and the library must hold the gear that will really go in it. It should feel as finished as Cortex and Audium.

## Goals

- Draw a building quickly in 2D, with exact sizes.
- Furnish it from a large library at true scale, inside and outside.
- Switch to 3D and see into it easily.
- Keep many plans, copies of plans, and each plan's history.
- Make missing items with AI from a description, pictures or dimensions.
- Look like a dark, clean schematic, within Hexium.

## Not in the first version

- Structural, electrical, plumbing or building-regulation checks
- Photorealistic materials or lighting
- Several people editing one plan at once
- Curved walls, split levels, sloping ground
- Sharing a plan with someone else, or public links to a plan

## It fails if

- a 3000 mm wall isn't 3000 mm everywhere: 2D, 3D and export
- work is lost by a crash, a restore or a second open tab
- drawing a simple room takes thought

## Approaches

| Way | Trade-off |
| --- | --- |
| **Separate app: 2D in SVG, 3D in Three.js, one shared plan (chosen)** | Sharp lines and text at any zoom, theme colours for free, and the 3D code loads only when needed. Two views to draw, both from the same data |
| Separate app: Three.js for both | One renderer and a simple 2D to 3D move, but text, thin lines and dimension editing are harder to make crisp |
| A module inside Cortex | Sign-in, backup and AI settings for free, but it ties a heavy 3D editor to Cortex's releases |

Approved in conversation on 27 Dec 2026.

## Screens

```
┌───────────┬─────────────────────────────────────────────┬──────────┐
│ planium   │ Plans / Workshop house   [2D|3D] [Flat|Shaded] Export  │
│           ├──┬──────────────────────────────────────────┤ Selected │
│ LIBRARY   │▸ │                                          │ 3D print │
│ search…   │▭ │                                          │ W  389   │
│ Homelab   │╱ │              the drawing                 │ D  389   │
│ Workshop  │◫ │                                          │ H  457   │
│ Vehicles  │⊞ │                                          │ Turn 90° │
│ …         │↔ │                                          │          │
│           │T │                    ┌ Roof · 1 · Ground ┐│          │
└───────────┴──┴────────────────────┴───────────────────┴┴──────────┘
```

- **Plans:** a grid of plans, each with a small line drawing as its picture. New (empty, or from a starter plan), duplicate, rename, delete with Undo.
- **Editor:** library, tools, drawing, details of what's selected, floor switcher. Panels can be hidden.
- **History:** a list of versions with their pictures. Look at one without changing anything, name it, restore it, or copy it to a new plan.
- **Settings:** Appearance, Units, Account, People (admin), AI (admin), Data (back up and restore your own plans).

Starter plans **(my call)**: Empty, Single garage, and Home and workshop, a one-floor example of the real project.

## Drawing in 2D

- **Tools:** Select, Wall, Room (drag a rectangle), Door, Window, Opening, Stairs, Roof, Area, Measure, Label. Each has a one-letter shortcut.
- **Exact sizes:** type a length while drawing, or click a dimension and change it. Millimetres by default, with metres, centimetres, and feet and inches to choose from.
- **Rooms** are found automatically where walls close. Each can be named and shows its area.
- **Moving** a wall or corner keeps its neighbours joined. Doors and windows stay on their wall.
- **Snapping:** to corners, wall faces, wall lines, 15° angles, the grid, and other items' edges and centres, with guide lines. Hold Alt to place freely. A magnet button turns it off.
- **Items** drop from the library by drag or by click. A cabinet or rack turns its back to the nearest wall by itself. Rotate, resize, flip, duplicate, lock, group, align.
- **Undo and redo** for everything. One drag is one step.

## Doors and windows

Doors: single, double, sliding, pocket, bifold, French, glazed, stable, sectional garage, roller shutter. Windows: fixed, casement, sash, sliding, bay, floor-to-ceiling, high-level strip, skylight (on roofs). All have width, height, sill height, hinge side and swing where that makes sense, and are cut into the wall in 3D.

## Outside

The ground continues in every direction around the building, so any item can go anywhere on it. The **Area** tool draws driveway, gravel, patio, grass, planting and decking, each as a fine line pattern. Fences, gates, sheds, trees, parked vehicles, ground-mounted solar and EV chargers are in the library.

## Floors

- A plan starts with one ground floor, and the switcher stays a single quiet label until a second is added. One-floor plans carry no extra clutter.
- **Add a floor** starts empty or copies the outer walls below. Each floor has a name and a ceiling height.
- **In 2D** you edit one floor at a time. The floor below shows as a faint outline that new walls snap to.
- **Stairs** (straight, L, U, spiral) work out their steps from the ceiling height, cut their own opening in the floor above, and appear there as a dashed outline.
- **In 3D** choose this floor, or everything up to it, or all. **Lift apart** separates the floors vertically with a short animation, so all can be seen at once.
- Outside belongs to the ground floor.

## Roofs

A roof is drawn as a rectangle: flat, single slope, gable or hip, with pitch, direction and overhang. An L-shaped building uses two. Solar panels and skylights placed on a roof lie on its slope and report their tilt and direction. Roofs are hidden while you're working inside and can be shown with one button.

## 3D

- Switching from 2D starts looking straight down at the same place and zoom. The walls rise as the camera tilts. Going back reverses it.
- **Flat:** black faces and light lines, like the second reference picture. Hidden lines are really hidden.
- **Shaded:** soft shadows and light from above, dark surfaces, and a teal wash on storage and highlighted items, like the first.
- **Walls** between you and the room drop to a low outline as you orbit. Choices: Automatic, All up, All low.
- Orbit, pan, zoom, isometric and top views, and walk-through at eye height. Items can be selected, moved and turned in 3D as well.
- Room labels with leader lines, which can be turned off.

## Look

- Hexium components and tokens throughout. Drawing colours come from theme tokens too, so light themes work.
- One accent: it marks what is selected or active. The Shaded view's teal wash uses the same token.
- **Differences from Hexium, to be listed in the app's `AGENTS.md`:** gradients and shadows are allowed inside the Shaded 3D view only, and the editor's drawing fills the page without a page title.
- Motion of 120 to 260 ms for controls. The 2D to 3D move and floors lifting apart may take up to 900 ms **(my call)**. All of it stops under reduced motion.
- The logo comes from `~/Projects/logos/planium`.

## Library

About 150 items. Each is defined once as simple parts in millimetres. Its 2D symbol, 3D model, picture and export all come from that one definition, so they can't disagree.

| Group | Examples |
| --- | --- |
| Homelab | Server racks (42U, 24U, 12U, open frame, wall), rack servers, NAS, switches, patch panels, UPS, mini PCs |
| 3D printing | Bambu Lab A1 mini, A1, P1S, X1 Carbon and H2D, Prusa MK4S, CORE One and XL, Voron 2.4, resin printer, wash and cure, filament rack and dryer |
| Workshop | Benches, tool chests, cabinets, pegboard, drill press, table saw, band saw, mitre station, compressor, dust extractor, vice, welder |
| CNC and laser | Desktop and full-sheet routers, benchtop mill, lathe, laser cutters |
| Tech and gaming | Gaming PCs, monitors (24 to 49 inch), TVs (43 to 98 inch), projector and screen, consoles, sim rig, speakers |
| Desks and seating | Standing, corner and plain desks, gaming and office chairs, sofas, armchairs |
| Energy | Solar panels, arrays, inverter, home battery, EV charger, heat pump, generator |
| Vehicles | Hatchback, estate, SUV, pickup, off-roader, lifted off-roader with roof rack, lowered modified coupé, sports car, panel van, campervan, motorbike, trailer, bicycle |
| Home | Kitchen units and appliances, tables, beds, wardrobes, shelving, bathroom, laundry, lamps, plants |
| Outside | Trees, hedges, fences, gates, sheds, containers, garden furniture, bins |

- Named products use the maker's published outer dimensions, checked against the maker's page when added. Generic items use common sizes and don't claim to be a product.
- Items that hold things (racks, benches, desks, shelves) let others sit on or in them. Rack gear snaps to rack units.
- Search, favourites, recently used and "My items".

## AI items

- Connect Claude, OpenAI, Gemini, Ollama or any OpenAI-compatible server in Settings, as in Cortex. It needs an API key or a local model. The small local models on the NAS will manage only simple shapes, and pictures need a model that can see.
- Give a description, up to four pictures, dimensions, or a mix. Typed dimensions always win: the result is scaled to them exactly.
- The AI returns a list of simple parts, not code or a mesh. The server checks it against a strict format with limits on size and number of parts, retries once if it's wrong, and never runs anything the AI sends.
- The result previews in 3D beside a box for changes ("make the legs thinner"). Save it to My items, then edit it like any other.
- Before the first use, it says which provider the words and pictures go to.

## Saving and history

- Changes save by themselves within about a second. A copy is kept in the browser until the server confirms, so a dropped connection loses nothing.
- Each save says which version it was based on. If another tab or device saved in between, Planium offers to reload or keep yours as a copy. It never overwrites silently.
- Automatic versions **(my call)**: one after every 10 minutes of editing, thinned to hourly after a day and daily after a month. Named versions are kept until deleted.
- Restoring first saves the present state as a version, so it can be undone.

## Export

3D: GLB, OBJ and STL, of everything or the current floor, at true scale. Drawing: PNG, SVG and PDF of a floor at a chosen scale (1:50, 1:100), with dimensions, a scale bar and the plan's name. Plan file: `.planium`, to move or back up a plan.

## Phones and tablets

Tablets get the full editor, with touch and pencil. Phones can view in 2D and 3D, move, turn and delete items, add from the library, and change details. Drawing walls is left to larger screens.

## Parts

| Part | Job |
| --- | --- |
| `shared/plan` | The plan's format, checks and upgrades. Whole millimetres. No drawing code |
| `src/geometry` | Wall joints, room finding, snapping, roofs, stairs. Pure functions with tests |
| `src/catalogue` | Item definitions, one file per group |
| `src/editor` | Tools, selection, undo, the SVG drawing |
| `src/three` | The 3D view, loaded only when opened |
| `src/export` | Files out |
| `server` | Accounts, plans, versions, custom items, AI |

- React 18, Vite, Hexium and zod, as in Audium. Three.js 0.187.0, because 0.188.0 is under two weeks old and Hexium's rule is two weeks.
- A plan holds floors, and a floor holds corners, walls joining two corners, openings on walls, rooms' names, items, stairs, areas and labels. Roofs and the ground belong to the plan.

## Server and sign-in

One Node server that serves the app and its API, with SQLite through Node's own module, in one folder on the NAS. It is built to be put on the internet later.

- **Accounts:** the first account made becomes the admin, then sign-up closes. The admin adds, turns off and removes people in Settings, and can set a new password for them. Same system as Cortex (Better Auth), with optional two-factor codes and backup codes.
- **First account only from home:** it can't be made through a public tunnel, so a stranger can't claim a fresh install.
- **Private by person:** plans, versions and My items belong to one account. The server checks this on every request, not just the page.
- **Guessing passwords** is slowed: 5 tries a minute per visitor.
- **On a public address** only https is served, cookies are https-only, and writes are accepted only from Planium's own page. The page may load and contact nothing outside its own address.
- **AI key:** the admin adds it, encrypted on the server and never shown again. The admin chooses whether other people may use it, and each person has an hourly limit, so a public install can't run up a bill **(my call)**.
- **Limits:** 5 MB a plan, 200 plans a person, 4 pictures of 5 MB for an AI item **(my call)**.

## Checking it

- Tests for geometry, plan upgrades, saving conflicts, history, AI reply checking and export sizes
- Tests that nobody signed out, or signed in as someone else, can read or change a plan
- Every library item: builds, matches its stated size, sits on the floor
- A browser run of the main journey: draw, furnish, view in 3D, export, restore
- By eye at 1280px and 393px, in Dark, Light and `phosphor-green`
- Target **(my call)**: smooth orbiting with 300 items

## Order of work

1. App shell, sign-in, plans, saving
2. 2D drawing: walls, rooms, doors, windows, snapping
3. Items, library and outside areas
4. 3D: flat, shaded, hiding walls, the move between views
5. Floors, stairs, roofs
6. History and export
7. AI items
8. Phone and tablet, polish, full check

It runs on this computer first. Putting it on the NAS and on GitHub each wait for a yes.

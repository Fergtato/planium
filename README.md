# Planium

Plan a home, a workshop or both, in 2D and 3D. Draw rooms to the millimetre, fill them from a library of things at their real size, then walk through.

<p align="center">
  <img src="docs/images/3d.webp" width="100%" alt="A home and workshop in Planium's Realistic 3D view, with wood and concrete floors, furniture, an off-roader in the workshop and the near walls lowered.">
</p>

## What you get

- **Quick drawing in 2D.** Rooms, walls, doors, windows, stairs, roofs, paving, dimensions and labels. Everything snaps, and any length can be typed in mm, cm, m or feet and inches.
- **3D from the same plan.** Orbit, isometric or from above. Walls in the way drop out of sight, and you can cut the building open from any side. Flat, Shaded or Realistic.
- **Walk through it.** Mouse and <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, as in a first-person game, or drag to look. Doors, windows, garage doors, drawers and fridges open.
- **312 items to scale,** each with its own 3D model. Homelab and full racks, 3D printers, workshop, CNC and laser, desks and gaming, energy and solar, vehicles, home, sauna and garden. Place them inside, outside or on the roof, and drag their edges to resize them.
- **Make your own with AI.** Describe a piece, add pictures, give exact sizes, or any mix. Works with Claude, OpenAI, Gemini, Ollama and anything that speaks the OpenAI format.
- **Floors and levels.** Add, copy and reorder floors. Mezzanines, platforms, double-height rooms, a ceiling height for each room, and stairs to any level, with railings.
- **Pictures.** Save any 3D view, or have Gemini turn it into a photo.
- **Open to AI agents.** An MCP server lets Claude, or any agent that speaks MCP, read and change your plans. Everything it does can be undone.
- **Plans, copies and history.** Versions are kept as you work, and any can be named, copied or brought back.
- **Export.** PDF, SVG and PNG to scale. GLB, OBJ and STL for Blender, SketchUp or a 3D printer.
- **Accounts.** Everyone has their own plans. The admin adds people. Two-factor sign-in if you want it.

<table>
  <tr>
    <td width="50%"><img src="docs/images/2d.webp" alt="The same plan in 2D, with the item library, drawing tools, dimensions and room areas."></td>
    <td width="50%"><img src="docs/images/flat.webp" alt="The same plan as an isometric line drawing."></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/loft.webp" alt="A tall workshop cut open from the front, with a railed office loft above a workbench and a car."></td>
    <td width="50%"><img src="docs/images/walk.webp" alt="Standing in the workshop, looking at a workbench and the off-roader."></td>
  </tr>
</table>

<img src="docs/images/phone.webp" width="30%" align="right" alt="The plan open on a phone.">

### On a phone

Look round your plan in 2D and 3D, add items from the library, and move, turn or change them. Drawing walls is left to bigger screens.

<br clear="right">

## Run it

```bash
docker build -t planium .
```

```bash
docker run -d --name planium -p 30270:8080 -v planium:/data planium
```

Open `http://<your server>:30270` and make the first account. It's the admin, and sign-up closes after it.

**Make that first account on the direct address and port.** Planium refuses to make it through a proxy or tunnel, so a stranger can't claim a new install from the internet.

Everything is in `/data`: the plans, the accounts, and the secret that signs sessions and encrypts the AI key. Back up the whole folder.

The 3D models come with the app, about 54 MB on disk. A browser fetches only the ones a plan uses, and keeps them.

### On the internet

Put it behind something that gives it https, such as a Cloudflare tunnel, and set:

| Setting | What it is |
| :-- | :-- |
| `PLANIUM_URL` | Its https address, such as `https://plans.example.com` |
| `TRUSTED_IP_HEADER` | The header your proxy puts the visitor's address in. `cf-connecting-ip` for Cloudflare. Sign-in limits use it, so set it only if every visit comes through that proxy. |

### On TrueNAS

Copy `.env.example` to `.env`, fill it in, then run `tools/deploy.sh`. It builds here, copies the result over SSH and makes or updates the app.

### AI

Connect it in Settings, as an admin. The key is encrypted and never shown again. Descriptions and pictures go to the provider you choose, and people are told so before the first use. What comes back is a list of shapes and sizes, which is checked and never run.

Photos of a 3D view are set up separately, and need a Gemini key. The picture of your plan goes to Google, which charges for each photo. You set how many each person can make an hour.

### AI agents

Settings, then **Add agent**, makes a key and shows it once, with what to paste into Claude Code or another MCP client. The address is `/mcp` on your Planium, and the key goes in the `Authorization` header.

- A key reaches only the plans of the person who made it. It can be set to look only, and removed at any time.
- An agent can list, read, see, check, make, copy and change plans, and make items. It can't delete a plan.
- A version is kept before an agent's changes, so you can undo them from the plan or from its history. An open plan updates as the agent works.

Without https, anyone on the network between the two can read the key. Keep it to your home network until Planium has an https address.

## Shortcuts

| Key | Does | Key | Does |
| :-- | :-- | :-- | :-- |
| <kbd>V</kbd> <kbd>W</kbd> <kbd>R</kbd> | Select, wall, room | <kbd>R</kbd>, <kbd>Shift R</kbd> | Turn what's selected or being placed |
| <kbd>D</kbd> <kbd>O</kbd> <kbd>N</kbd> | Door, opening, window | <kbd>F</kbd> | Mirror what's selected |
| <kbd>S</kbd> <kbd>F</kbd> <kbd>A</kbd> | Stairs, roof, outside area | <kbd>Ctrl D</kbd> | Duplicate |
| <kbd>M</kbd> <kbd>T</kbd> | Measure, label | <kbd>Ctrl G</kbd> <kbd>Ctrl L</kbd> | Group, lock |
| Type a length | The size of the wall or room you're drawing, such as <code>4200 x 3600</code> | Arrow keys | Move 10 mm, or 100 mm with Shift |
| <kbd>1</kbd> to <kbd>4</kbd> | In 3D: orbit, isometric, from above, walk | <kbd>Ctrl Z</kbd> <kbd>Ctrl Y</kbd> | Undo, redo |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | While walking: move | <kbd>Ctrl 0</kbd> | Fit the plan on screen |

## Work on it

```bash
npm install
```

```bash
npm run dev
```

It opens on port 5190, with its data in `.data`. `npm test` runs the tests and `npm run build` checks types and builds.

Built with [Hexium](https://github.com/Fergtato/hexium). To take its latest design: `npm run hexium update`.

## Licence

[MIT](LICENSE)

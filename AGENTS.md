# Planium

A 2D and 3D floor planner for a home and workshop, with items at their real size. Self-hosted: one Node server (Hono, SQLite, better-auth) and a React page.

## Design

The look and behaviour come from [Hexium](https://github.com/Fergtato/hexium), shared with the other apps so they all match.

- **Read `node_modules/hexium/GUIDE.md` before building or changing any page.** It always matches the installed version.
- Use Hexium's components and tokens. Don't type colours, fonts or corner radii into this app, don't copy Hexium's code here, and don't restyle its `cx-` classes.
- **Something another app could use, or a change to the shared look, belongs in Hexium**, not here. Make it there, release it, then update this app.
- To update ("update Hexium" or "update the design system"): run `npm run hexium update`, work through every "In each app" list it prints, compare the app with the guide, then check it at 1280px and 393px wide.
- `vendor/hexium-*.tgz` is the installed copy. Commit it. Never edit it.

### Where this app differs on purpose

From the design the user approved. Add another entry only when the user decides it, with the reason.

- The editor fills the whole page with the drawing and has no page title: the plan's name in the bar is its title.
- Gradients and shadows appear in the Shaded and Realistic views, pictures made from them, and the item maker's preview, and nowhere else.
- Realistic uses the real colours of wood, grass, paint and metal, which aren't Hexium tokens. They live in `src/three` and the models, never in a stylesheet.
- The cutaway bar uses the browser's own range slider (`pl-range`), as Hexium has none.
- The drawing tools' icons are drawn here (`src/editor/icons.tsx`), as Hexium has none for walls, roofs and the like.

## Rules

- Lengths are whole millimetres, y runs down the screen and angles are degrees clockwise. Only `src/three` and `src/export/model.ts` turn that into metres with y up.
- A plan is one JSON document (`shared/plan.ts`). Every change goes through `src/editor/ops.ts`, which never edits in place, so undo and history just work.
- An item is a list of simple shapes, at its real size. Its 2D symbol, OBJ and STL come from that list, and so does its 3D for items made with AI. Library items also have a model in `public/models`, made by the Blender scripts in `tools/models`, which 3D and GLB use. Change one and you must change the other: same size, same front.
- Models are made here. Don't add downloaded ones without asking, and check the licence.
- Every route needs a session except `/api/auth/*`, `/api/instance` and `/healthz`. `/mcp` takes an agent key instead, and never a session. Someone else's plan answers 404 in both.
- Agent keys are stored as hashes and shown once. Agents change plans only through `src/agent/steps.ts`, a version is kept first, and there is no tool to delete a plan.
- Saving sends the `rev` it started from. A stale one gets 409 and never overwrites.
- There are two AI connections, for items and for photos. Neither key ever leaves the server, not in replies, errors or logs. What an AI sends is checked in `src/ai/reply.ts` and never run.
- Menus: `MenuItem` takes `onClick`, `OverflowMenu` items take `onSelect`. The wrong one still passes the type check.
- Files the tests import use `.ts` endings, and no TypeScript that needs compiling (enums, parameter properties).

## Commands

- `npm run dev`: run it locally
- `npm test`: the tests
- `npm run build`: check types and build
- `tools/deploy.sh`: put it on the NAS. Ask first
- `npm run hexium check`: is there a newer design?

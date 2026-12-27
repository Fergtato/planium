# Planium

One line on what this app does and who it's for.

## Design

The look and behaviour come from [Hexium](https://github.com/Fergtato/hexium), shared with the other apps so they all match.

- **Read `node_modules/hexium/GUIDE.md` before building or changing any page.** It always matches the installed version.
- Use Hexium's components and tokens. Don't type colours, fonts or corner radii into this app, don't copy Hexium's code here, and don't restyle its `cx-` classes.
- **Something another app could use, or a change to the shared look, belongs in Hexium**, not here. Make it there, release it, then update this app.
- To update ("update Hexium" or "update the design system"): run `npm run hexium update`, work through every "In each app" list it prints, compare the app with the guide, then check it at 1280px and 393px wide.
- `vendor/hexium-*.tgz` is the installed copy. Commit it. Never edit it.

### Where this app differs on purpose

Nothing yet. Add an entry only when the user decides it, with the reason.

## Commands

- `npm run dev`: run it locally
- `npm run build`: check types and build
- `npm run hexium check`: is there a newer design?

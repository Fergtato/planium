# Planium 2 design

1 Jan 2027. Status: approved. Items marked **(my call)** were chosen by Claude.

## Why

The first version reads as a diagram. This one should feel like standing in the building: better models, things that open, more than one level, and a realistic look, without losing the clean line drawing.

## What changes

1. **Faults:** outlines on curved things in every view, hollow baths and sinks, chairs with legs, the plan's name in the breadcrumb, sharp image exports. Rooms have a floor that hides the grid.
2. **Accent colour:** only on what's selected or marked as accented. Nothing is accented by its type.
3. **Shift** holds a drag to one axis, in 2D and 3D.
4. **Size handles:** width and depth in 2D; width, depth and height in 3D. Tables, cabinets and the like keep their legs and edges when stretched.
5. **Walking:** mouse look with WASD by default, dragging as an option. Phones always drag.
6. **Moving parts:** doors, garage doors and windows of the building, and the doors, drawers and lids of items. A click opens or shuts them. Open or shut is how you're looking at it, not part of the plan **(my call)**.
7. **Models:** every library item made in Blender by scripts in the repo, at its exact size. Vehicles are based on real ones. New: banisters, fences, railings, Euro container racks, laser cutters, saunas.
8. **Racks** come populated. The separate rack modules go. Plans that already use one still show it.
9. **Realistic:** a third look beside Flat and Shaded, with lighting and basic textures. Rooms have a floor finish.
10. **Levels:** a room can have its own floor level and ceiling height, or be open to the floor above. Mezzanines are platforms with railings. Stairs reach any level. 3D has a cutaway.
11. **AI renders:** a picture of the present 3D view, made realistic by an image model. Off until the admin connects one. It says where the picture goes first.
12. **MCP:** the server speaks the Model Context Protocol. People make and revoke keys in Settings. A key reaches only its owner's plans, and every change by an agent is kept in History so it can be undone.

## Approaches to the models

| Way | Trade-off |
| --- | --- |
| **All made here with Blender scripts (chosen)** | One style, exact sizes, moving parts, free to publish. Cars are recognisable, not showroom quality |
| Free downloads for some | More realistic cars, but mixed styles, licences to track, and doors that may not open |

If the cars aren't good enough the user may switch those to downloads.

## Rules that stay

- An old plan opens unchanged. New fields are optional.
- Items made with AI stay as lists of simple shapes.
- The 2D symbol, model and export of an item agree in size and place.

## It fails if

- an old plan looks different in size or place, or won't open
- 300 items in 3D stops being smooth
- an agent can change a plan in a way that can't be undone, or reach someone else's

## Order

Faults, accent, Shift. Model pipeline and the first cars. The whole library. Size handles, moving parts, walking. Realistic. Levels. Renders. MCP. Review.

Nothing goes to GitHub or the NAS without a yes.

# Dot Pin frontend design

## Current direction

The local workspace borrows the spacious hierarchy and soft color treatments of Canva Sites and Hostinger Sites. Dot Pin uses an original app layout with a white Orbit rail, lilac gradient header, and a dotted canvas. Purple identifies actions and connection handles. Type chips use text and color together.

The Orbit occupies the main working area. Search and type filtering sit beside the canvas controls. The Pin library makes existing Pins discoverable across Orbits. Capture and editing use a focused dialog with explicit save state. The Chrome popup uses the same palette and offers one-click transfer of the active tab into the capture form.

Project Space labels group Orbits in the navigation rail. The workspace tools are collapsed by default so that task and page lists, Quick Launch, email references, and local Pin counts stay accessible while keeping the canvas prominent.

## Interaction rules

- Drag a card by its body. Open its title to edit or enter its canvas coordinates.
- Drag a connection dot onto a target card to choose a relationship. Activate the dot with the keyboard to pick any workspace Pin from a list.
- Removing a placement keeps the Pin and connections. Deleting the Pin prompts for confirmation and removes all of its placements and edges.
- The initial workspace is empty. Optional video, study and delivery starters add a separate example Orbit to the workspace.
- Keep failed saves visible in the current context. Preserve the form where possible so the user can correct and retry.
- At narrow widths the Orbit navigation moves above the canvas. The canvas remains scrollable, and dialogs fit within the viewport.

## Design changes

- Initial build · Adopted an Orbit-first layout, a responsive navigation rail, editable positions, typed Pin cards, and a compact Chrome capture popup.
- Workspace organization · Added Project Space groups and put supporting views behind Workspace tools.

Update this document when a requested design change affects layout, interactions, visual language, or responsive behavior.

# Dot Pin agent memory

Read this file before changing Dot Pin. Update it after meaningful changes with current decisions, verification evidence, and outstanding work. Read and update `Frontend/design.md` when the user changes the design. Track feature progress in the same [private Notion project](https://app.notion.com/p/429c84260f65815dab36f1004b6dfa35?pvs=204).

## Product and architecture

- Orbit is the main workflow. The app opens one Workspace file at a time. Its optional Project Spaces group Orbits that share one Pin library.
- Pin IDs, Orbit placement coordinates, and connection endpoints are separate. A Pin may have one placement per Orbit. Relationships belong to the workspace.
- The TypeScript app and the Spring Boot API are served from the same loopback origin. The default port is 46731. Keep 9092, 8080 and 3000 out of run defaults.
- The Chrome popup uses explicit active-tab permission. It passes the title and URL in a fragment that the app clears before showing the save form.
- The JSON snapshot lives under the user's home directory by default. Saves validate the whole snapshot, compare revisions, and replace the on-disk file atomically. Use one server per data file.
- Current Pages support plain text, headings, list lines and checklist preview. Folder and email Pins are manual references. Keep integrations and examples clearly identified.
- Mail Hub lists manual email references. Quick Launch opens saved web URLs. My Digital Patterns reports counts from saved workspace records. Browser capture remains user-triggered.

## Product backlog

- Add in-app workspace switching and fuller Project Space management if needed.
- Expand Pages and add canvas grouping and focus controls.
- Improve large-workspace rendering and add a backup/restore interface.

## Verification

- The frontend and unpacked Chrome extension build from the pinned npm lockfile.
- Backend integration tests cover revision checks, request filtering, malformed payloads, graph and Project Space validation, persisted data, and failed writes.
- An Edge smoke test used the packaged app and an isolated workspace to exercise starter workflows, card movement, typed connection dragging, search, reuse across Orbits, capture handoff, stale tabs, Project Spaces, local workspace tools, and a narrow viewport.
- Chrome for Testing loaded the unpacked popup, rejected an excluded port, and opened Orbit. The capture form handoff was tested with its URL fragment. The toolbar gesture that grants active-tab permission remains unverified.

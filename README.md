# Dot Pin

Dot Pin is a local workspace for collecting resources, connecting them on Orbit, and writing what you learned. A Pin can appear on multiple Orbits and keeps its identity, notes, and relationships across them.

Use **Workspace tools** to group Orbits into Project Spaces, browse Tasks and Pages, or open saved links in Quick Launch. Mail Hub lists manually saved email references. My Digital Patterns summarizes the Pins, Clip Notes, connections, and completed tasks saved in Dot Pin.

## Run locally

Install Java 17 or newer, Maven 3.6.3 or newer, and Node.js 22 or newer. From the repository root run:

```powershell
npm.cmd --prefix Frontend ci
npm.cmd --prefix Frontend run build
mvn -f Backend/pom.xml clean verify
java -jar Backend/target/dot-pin-0.1.0.jar
```

Open [Dot Pin](http://127.0.0.1:46731). Use **Add a starter Orbit** for a video, study, or delivery workflow, or **New pin** to start collecting. For Chrome quick capture, use the unpacked extension instructions in [Frontend/Readme.md](Frontend/Readme.md).

## Storage and ports

The service binds to IPv4 loopback on port 46731 by default. Set `DOTPIN_PORT` before starting the service if that port is occupied. Choose an unused high port accepted by Chrome, and enter it in the extension popup. The workspace is stored at `$HOME/.dotpin/workspace.json` by default. Set `DOTPIN_FILE` to an absolute path to use another workspace file. Back up the JSON file with the app stopped and use one server per workspace file.

Personal Pins remain local. The private Notion project tracks engineering work separately.

## Project files

- [Frontend setup](Frontend/Readme.md)
- [Design decisions](Frontend/design.md)
- [Backend and test documentation](Backend/Readme.md)
- [Agent memory](memory.md)

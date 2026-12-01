# Backend

Spring Boot serves the frontend and the workspace API over one local origin. Build the frontend before packaging the backend. See the root README for the full startup commands.

## Workspace API

`GET /api/workspace` returns the current snapshot. `PUT /api/workspace` accepts the current revision and the edited snapshot. A successful write returns the next revision. Both methods require `X-Dot-Pin: 1`. Writes require `Content-Type: application/json`.

The server rejects malformed data and invalid references with 400, disallowed browser requests with 403, stale snapshots with 409, and bodies over 4 MiB with 413. A stale tab must reload before saving. Endpoint limits are 50 Project Spaces, 50 Orbits, 1,000 Pins, 5,000 placements, and 5,000 connections.

## Local security and durability

The listener and remote-address check restrict access to IPv4 loopback. The request filter checks Host, Origin, Fetch Metadata and the API marker. The frontend renders user content as text and the backend accepts only HTTP or HTTPS resource URLs. Folder references are saved as text. The backend does not fetch resources or serve arbitrary local files.

The snapshot is written to a temporary file beside the destination and atomically replaced. Use a filesystem that supports atomic rename. Access from software running under your local user account is possible. The workspace is plain JSON and relies on local operating system permissions.

## Tests

Run `mvn -f Backend/pom.xml test` from the root. The integration suite uses a system-assigned loopback port and an isolated temporary workspace. It covers persistence and failed writes, shared placements, typed connections, stale revisions, request protections, malformed and oversized payloads, duplicate records, and broken Pin and Project Space references.

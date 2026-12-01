package local.dotpin;

import java.net.URI;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

record Workspace(long revision, List<Orbit> orbits, List<Pin> pins,
                 List<Placement> placements, List<Connection> connections, List<ProjectSpace> spaces) {
    Workspace {
        if (spaces == null) spaces = List.of();
    }

    Workspace(long revision, List<Orbit> orbits, List<Pin> pins,
              List<Placement> placements, List<Connection> connections) {
        this(revision, orbits, pins, placements, connections, List.of());
    }

    record ProjectSpace(UUID id, String title) {}
    record Orbit(UUID id, String title, UUID space) {
        Orbit(UUID id, String title) {
            this(id, title, null);
        }
    }
    record Pin(UUID id, Kind kind, String title, String body, String reference,
               List<String> clips, boolean done) {}
    record Placement(UUID orbit, UUID pin, int x, int y) {}
    record Connection(UUID from, UUID to, Relation relation) {}
    enum Kind { LINK, VIDEO, PDF, IMAGE, FOLDER, TASK, EMAIL, INSIGHT, PAGE }
    enum Relation { SUPPORTS, DEPENDS_ON, NEXT_STEP, CREATED_FROM, RELATED }

    Workspace next() {
        return new Workspace(revision + 1, orbits, pins, placements, connections, spaces);
    }

    void validate() {
        check(revision >= 0 && revision < Long.MAX_VALUE);
        check(orbits != null && !orbits.isEmpty() && orbits.size() <= 50);
        check(pins != null && pins.size() <= 1000);
        check(placements != null && placements.size() <= 5000);
        check(connections != null && connections.size() <= 5000);
        check(spaces.size() <= 50);
        Set<UUID> spaceIds = new HashSet<>();
        for (ProjectSpace space : spaces) {
            check(space != null && space.id != null && spaceIds.add(space.id) && title(space.title));
        }
        Set<UUID> orbitIds = new HashSet<>();
        Set<UUID> pinIds = new HashSet<>();
        Set<List<UUID>> placed = new HashSet<>();
        for (Orbit orbit : orbits) {
            check(orbit != null && orbit.id != null && orbitIds.add(orbit.id) && title(orbit.title));
            check(orbit.space == null || spaceIds.contains(orbit.space));
        }
        for (Pin pin : pins) {
            check(pin != null && pin.id != null && pinIds.add(pin.id) && pin.kind != null && title(pin.title));
            check(text(pin.body, 30000) && text(pin.reference, 2048));
            check(pin.reference.isEmpty() || pin.kind == Kind.FOLDER || isWebUrl(pin.reference));
            check(pin.kind == Kind.TASK || !pin.done);
            check(pin.clips != null && pin.clips.size() <= 100);
            for (String clip : pin.clips) check(text(clip, 1000) && !clip.isBlank());
        }
        for (Placement placement : placements) {
            check(placement != null && orbitIds.contains(placement.orbit) && pinIds.contains(placement.pin));
            check(placed.add(List.of(placement.orbit, placement.pin)));
            check(placement.x >= 0 && placement.x <= 50000 && placement.y >= 0 && placement.y <= 50000);
        }
        Set<Connection> edges = new HashSet<>();
        for (Connection edge : connections) {
            check(edge != null && pinIds.contains(edge.from) && pinIds.contains(edge.to));
            check(!edge.from.equals(edge.to) && edge.relation != null && edges.add(edge));
        }
    }

    private static boolean isWebUrl(String value) {
        try {
            URI url = URI.create(value);
            return url.getHost() != null && url.getRawUserInfo() == null
                && ("http".equalsIgnoreCase(url.getScheme()) || "https".equalsIgnoreCase(url.getScheme()));
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    private static boolean title(String value) {
        return text(value, 160) && !value.isBlank();
    }

    private static boolean text(String value, int max) {
        return value != null && value.length() <= max;
    }

    private static void check(boolean valid) {
        if (!valid) throw new IllegalArgumentException("Workspace violates a data constraint");
    }
}

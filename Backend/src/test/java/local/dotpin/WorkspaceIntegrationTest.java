package local.dotpin;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class WorkspaceIntegrationTest {
    @TempDir static Path directory;
    @LocalServerPort int port;
    @Autowired JsonMapper mapper;
    private final HttpClient client = HttpClient.newHttpClient();

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry registry) {
        registry.add("dotpin.file", () -> directory.resolve("workspace.json").toString());
    }

    @Test
    void savesNotesPlacementsAndEdgesAtomicallyAndRejectsStaleWrites() throws Exception {
        Workspace original = get();
        var first = new Workspace.Pin(UUID.randomUUID(), Workspace.Kind.LINK, "Article", "", "https://example.com/", List.of("Follow up"), false);
        var second = new Workspace.Pin(UUID.randomUUID(), Workspace.Kind.INSIGHT, "Understanding", "My notes", "", List.of(), false);
        var firstOrbit = original.orbits().get(0);
        var space = new Workspace.ProjectSpace(UUID.randomUUID(), "Study");
        var secondOrbit = new Workspace.Orbit(UUID.randomUUID(), "Revision", space.id());
        var edge = new Workspace.Connection(first.id(), second.id(), Workspace.Relation.SUPPORTS);
        var snapshot = new Workspace(original.revision(), List.of(firstOrbit, secondOrbit), List.of(first, second),
            List.of(new Workspace.Placement(firstOrbit.id(), first.id(), 18, 39),
                new Workspace.Placement(secondOrbit.id(), first.id(), 21, 40)), List.of(edge), List.of(space));
        var result = put(mapper.writeValueAsString(snapshot));
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat(get()).isEqualTo(snapshot.next());
        assertThat(mapper.readValue(Files.readAllBytes(directory.resolve("workspace.json")), Workspace.class)).isEqualTo(snapshot.next());
        assertThat(new WorkspaceStore(directory.resolve("workspace.json").toString(), mapper).get()).isEqualTo(snapshot.next());
        assertThat(put(mapper.writeValueAsString(snapshot)).statusCode()).isEqualTo(409);
        assertThat(get()).isEqualTo(snapshot.next());
    }

    @Test
    void rejectsMissingMarkerAndForeignBrowserRequests() throws Exception {
        assertThat(send(base().GET().build()).statusCode()).isEqualTo(403);
        URI encoded = URI.create("http://127.0.0.1:" + port + "/%61pi/workspace");
        assertThat(send(HttpRequest.newBuilder(encoded).GET().build()).statusCode()).isEqualTo(403);
        assertThat(send(marked().header("Origin", "https://example.org").GET().build()).statusCode()).isEqualTo(403);
        assertThat(send(marked().header("Sec-Fetch-Site", "cross-site").GET().build()).statusCode()).isEqualTo(403);
        var allowed = send(marked().GET().build());
        assertThat(allowed.statusCode()).isEqualTo(200);
        assertThat(allowed.headers().firstValue("content-security-policy")).hasValueSatisfying(value -> assertThat(value).contains("frame-ancestors 'none'"));
    }

    @Test
    void rejectsMalformedOversizedAndInvalidSnapshotsWithoutChangingRevision() throws Exception {
        Workspace current = get();
        assertThat(put("{").statusCode()).isEqualTo(400);
        assertThat(put("null").statusCode()).isEqualTo(400);
        assertThat(put(mapper.writeValueAsString(current) + " {}").statusCode()).isEqualTo(400);
        assertThat(put(" ".repeat(WorkspaceApi.MAX_BYTES + 1)).statusCode()).isEqualTo(413);
        var badLink = new Workspace.Pin(UUID.randomUUID(), Workspace.Kind.LINK, "Link", "", "javascript:invalid", List.of(), false);
        var invalid = new Workspace(current.revision(), current.orbits(), List.of(badLink), List.of(), List.of());
        assertThat(put(mapper.writeValueAsString(invalid)).statusCode()).isEqualTo(400);
        var orphan = new Workspace(current.revision(), current.orbits(), List.of(),
            List.of(new Workspace.Placement(current.orbits().get(0).id(), UUID.randomUUID(), 0, 0)), List.of());
        assertThat(put(mapper.writeValueAsString(orphan)).statusCode()).isEqualTo(400);
        var unknownSpace = new Workspace.Orbit(UUID.randomUUID(), "Unknown project", UUID.randomUUID());
        var badProject = new Workspace(current.revision(), List.of(unknownSpace), List.of(), List.of(), List.of());
        assertThat(put(mapper.writeValueAsString(badProject)).statusCode()).isEqualTo(400);
        assertThat(get()).isEqualTo(current);
    }

    @Test
    void rejectsDuplicatePlacementsAndConnectionsAndSelfLinks() throws Exception {
        Workspace current = get();
        UUID orbit = current.orbits().get(0).id();
        var first = new Workspace.Pin(UUID.randomUUID(), Workspace.Kind.INSIGHT, "First", "", "", List.of(), false);
        var second = new Workspace.Pin(UUID.randomUUID(), Workspace.Kind.TASK, "Second", "", "", List.of(), true);
        var place = new Workspace.Placement(orbit, first.id(), 0, 50000);
        var invalidPosition = new Workspace.Placement(orbit, first.id(), -1, 0);
        var edge = new Workspace.Connection(first.id(), second.id(), Workspace.Relation.RELATED);
        var self = new Workspace.Connection(first.id(), first.id(), Workspace.Relation.RELATED);
        List<Workspace.Pin> pins = List.of(first, second);
        var invalid = List.of(
            new Workspace(current.revision(), current.orbits(), pins, List.of(place, place), List.of()),
            new Workspace(current.revision(), current.orbits(), pins, List.of(invalidPosition), List.of()),
            new Workspace(current.revision(), current.orbits(), pins, List.of(place), List.of(edge, edge)),
            new Workspace(current.revision(), current.orbits(), pins, List.of(place), List.of(self))
        );
        for (Workspace candidate : invalid) {
            assertThat(put(mapper.writeValueAsString(candidate)).statusCode()).isEqualTo(400);
        }
        assertThat(get()).isEqualTo(current);
    }

    @Test
    void keepsTheCurrentRevisionWhenStorageFails() throws Exception {
        Path parent = directory.resolve("unavailable");
        WorkspaceStore isolated = new WorkspaceStore(parent.resolve("workspace.json").toString(), mapper);
        Workspace original = isolated.get();
        Files.createFile(parent);
        assertThatThrownBy(() -> isolated.save(original)).isInstanceOf(IOException.class);
        assertThat(isolated.get()).isEqualTo(original);
    }

    private Workspace get() throws Exception {
        return mapper.readValue(send(marked().GET().build()).body(), Workspace.class);
    }

    private HttpResponse<String> put(String body) throws Exception {
        return send(marked().header("Content-Type", "application/json")
            .PUT(HttpRequest.BodyPublishers.ofString(body)).build());
    }

    private HttpRequest.Builder base() {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/workspace"));
    }

    private HttpRequest.Builder marked() {
        return base().header("X-Dot-Pin", "1");
    }

    private HttpResponse<String> send(HttpRequest request) throws Exception {
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}

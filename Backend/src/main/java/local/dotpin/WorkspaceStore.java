package local.dotpin;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
final class WorkspaceStore {
    private final Path file;
    private final JsonMapper mapper;
    private Workspace current;

    WorkspaceStore(@Value("${dotpin.file}") String file, JsonMapper mapper) throws IOException {
        this.file = Path.of(file).toAbsolutePath();
        this.mapper = mapper;
        current = Files.exists(this.file)
            ? mapper.readValue(this.file.toFile(), Workspace.class)
            : new Workspace(0, List.of(new Workspace.Orbit(UUID.randomUUID(), "My Orbit")),
                List.of(), List.of(), List.of());
        current.validate();
    }

    synchronized Workspace get() {
        return current;
    }

    synchronized Workspace save(Workspace incoming) throws IOException {
        incoming.validate();
        if (incoming.revision() != current.revision()) throw new StaleWorkspace();
        Workspace updated = incoming.next();
        Files.createDirectories(file.getParent());
        Path temporary = Files.createTempFile(file.getParent(), "dotpin-", ".tmp");
        try {
            mapper.writeValue(temporary.toFile(), updated);
            Files.move(temporary, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            current = updated;
            return updated;
        } finally {
            Files.deleteIfExists(temporary);
        }
    }

    static final class StaleWorkspace extends RuntimeException {}
}

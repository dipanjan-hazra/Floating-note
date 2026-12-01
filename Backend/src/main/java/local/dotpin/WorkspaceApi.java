package local.dotpin;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/workspace")
final class WorkspaceApi {
    static final int MAX_BYTES = 4 * 1024 * 1024;
    private final WorkspaceStore store;
    private final JsonMapper mapper;

    WorkspaceApi(WorkspaceStore store, JsonMapper mapper) {
        this.store = store;
        this.mapper = mapper;
    }

    @GetMapping
    Workspace get() {
        return store.get();
    }

    @PutMapping(consumes = "application/json")
    Workspace save(HttpServletRequest request) throws IOException {
        byte[] body = request.getInputStream().readNBytes(MAX_BYTES + 1);
        if (body.length > MAX_BYTES) throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE);
        Workspace incoming = mapper.readValue(body, Workspace.class);
        if (incoming == null) throw new IllegalArgumentException();
        return store.save(incoming);
    }

    @ExceptionHandler({IllegalArgumentException.class, JacksonException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> invalid() {
        return Map.of("message", "Invalid workspace data. Check field lengths, URLs and references.");
    }

    @ExceptionHandler(WorkspaceStore.StaleWorkspace.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> stale() {
        return Map.of("message", "Workspace changed in another tab. Reload before editing.");
    }
}

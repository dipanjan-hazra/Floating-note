package local.dotpin;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
final class LocalAccess extends OncePerRequestFilter {
    private static final Set<String> PUBLIC_ASSETS = Set.of("/", "/index.html", "/style.css", "/app.js", "/favicon.ico");
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String host = request.getHeader("Host");
        String numeric = "127.0.0.1:" + request.getLocalPort();
        String named = "localhost:" + request.getLocalPort();
        if (!"127.0.0.1".equals(request.getRemoteAddr()) || (!numeric.equals(host) && !named.equals(host))) {
            response.sendError(403);
            return;
        }
        response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; "
            + "style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; "
            + "form-action 'self'; frame-ancestors 'none'");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "no-referrer");
        boolean publicAsset = Set.of("GET", "HEAD").contains(request.getMethod())
            && PUBLIC_ASSETS.contains(request.getRequestURI());
        if (!publicAsset) {
            response.setHeader("Cache-Control", "no-store");
            String origin = request.getHeader("Origin");
            String site = request.getHeader("Sec-Fetch-Site");
            if (!"1".equals(request.getHeader("X-Dot-Pin"))
                || (origin != null && !("http://" + host).equals(origin))
                || (site != null && !"same-origin".equals(site))) {
                response.sendError(403);
                return;
            }
        }
        chain.doFilter(request, response);
    }
}

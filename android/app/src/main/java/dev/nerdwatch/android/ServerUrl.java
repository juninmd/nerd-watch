package dev.nerdwatch.android;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/** Normaliza o endereço digitado do servidor; Java puro para testar na JVM, sem Android. */
final class ServerUrl {
    private ServerUrl() {}

    /** Devolve a origem canônica (esquema + host + porta + caminho sem barra final) ou null se não servir. */
    static String normalize(String raw) {
        if (raw == null) return null;
        String text = raw.trim();
        if (text.isEmpty() || text.chars().anyMatch(Character::isWhitespace)) return null;
        if (!text.contains("://")) text = "https://" + text;
        try {
            URI uri = new URI(text);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!scheme.equals("http") && !scheme.equals("https")) return null;
            if (uri.getHost() == null || uri.getUserInfo() != null) return null;
            String path = uri.getRawPath() == null ? "" : uri.getRawPath();
            while (path.endsWith("/")) path = path.substring(0, path.length() - 1);
            String port = uri.getPort() == -1 ? "" : ":" + uri.getPort();
            return scheme + "://" + uri.getHost().toLowerCase(Locale.ROOT) + port + path;
        } catch (URISyntaxException e) {
            return null;
        }
    }

    /** Mesma origem (esquema, host e porta): o que fica dentro do app; o resto abre no navegador. */
    static boolean sameOrigin(String server, String url) {
        try {
            URI a = new URI(server);
            URI b = new URI(url);
            return a.getScheme().equalsIgnoreCase(b.getScheme())
                    && a.getHost().equalsIgnoreCase(b.getHost())
                    && port(a) == port(b);
        } catch (URISyntaxException | NullPointerException e) {
            return false;
        }
    }

    private static int port(URI uri) {
        if (uri.getPort() != -1) return uri.getPort();
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }
}

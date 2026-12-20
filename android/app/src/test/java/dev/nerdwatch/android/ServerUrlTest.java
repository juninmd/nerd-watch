package dev.nerdwatch.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ServerUrlTest {
    @Test
    public void semEsquemaAssumeHttps() {
        assertEquals("https://nerd.exemplo.com", ServerUrl.normalize("nerd.exemplo.com"));
    }

    @Test
    public void mantemHttpDeRedeLocalComPorta() {
        assertEquals("http://192.168.0.10:7799", ServerUrl.normalize("  http://192.168.0.10:7799/ "));
    }

    @Test
    public void tiraBarraFinalMantemCaminhoDeProxy() {
        assertEquals("https://casa.exemplo.com/nerd", ServerUrl.normalize("https://CASA.exemplo.com/nerd//"));
    }

    @Test
    public void recusaEsquemaPerigosoVazioEHostAusente() {
        assertNull(ServerUrl.normalize(null));
        assertNull(ServerUrl.normalize(""));
        assertNull(ServerUrl.normalize("javascript:alert(1)"));
        assertNull(ServerUrl.normalize("file:///sdcard/x"));
        assertNull(ServerUrl.normalize("https://"));
        assertNull(ServerUrl.normalize("https://a b.com"));
    }

    @Test
    public void recusaCredencialNaUrl() {
        assertNull(ServerUrl.normalize("https://user:senha@nerd.exemplo.com"));
    }

    @Test
    public void mesmaOrigemCompara_esquema_host_e_porta() {
        String server = "https://nerd.exemplo.com";
        assertTrue(ServerUrl.sameOrigin(server, "https://nerd.exemplo.com/library"));
        assertTrue(ServerUrl.sameOrigin(server, "https://NERD.exemplo.com:443/x"));
        assertFalse(ServerUrl.sameOrigin(server, "http://nerd.exemplo.com/x"));
        assertFalse(ServerUrl.sameOrigin(server, "https://nerd.exemplo.com.evil.com/x"));
        assertFalse(ServerUrl.sameOrigin(server, "https://nerd.exemplo.com:8443/x"));
        assertFalse(ServerUrl.sameOrigin(server, "not a url"));
    }
}

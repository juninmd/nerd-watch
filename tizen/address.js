/** "192.168.0.10:7799" vira "http://192.168.0.10:7799". Só http(s), e só a origem: caminho e senha no endereço são descartados. */
function serverOrigin(raw) {
  var text = String(raw || '').trim();
  if (!text) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = 'http://' + text;
  try {
    var url = new URL(text);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? url.origin : null;
  } catch (e) {
    return null;
  }
}
if (typeof module !== 'undefined') module.exports = { serverOrigin: serverOrigin };

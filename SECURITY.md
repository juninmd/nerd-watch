# Segurança

## Reportar uma vulnerabilidade

Abra um [aviso privado de segurança](https://github.com/juninmd/nerd-watch/security/advisories/new) no GitHub. Não publique detalhes em issues. Resposta inicial em até 7 dias.

## Modelo de ameaça

- Local-first: o app escuta em `127.0.0.1` por padrão e guarda tudo em `data/nerd-watch.db`.
- Exposição fora do localhost exige `ACCESS_TOKEN` (mínimo de 16 caracteres) e HTTPS na frente; veja a seção "Expondo fora do localhost" do [README](README.md).
- Respostas levam CSP estrita (`script-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` e `Permissions-Policy` restritiva.
- Credenciais de provedores ficam no `.env` ou no banco local; nunca versione o `.env`.

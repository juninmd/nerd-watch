import { escapeHtml } from './html.ts';

/**
 * Página de login renderizada no servidor, sem JS: o formulário POST manda o token uma vez e o servidor
 * responde com o cookie. Só recebe textos fixos, nunca o valor digitado.
 */
export const loginPage = (message?: string): string => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>nerd-watch · entrar</title>
<style>
:root { color-scheme: light dark; --bg: #f6f6f4; --fg: #1d1d1b; --card: #ffffff; --line: #85857f; --soft: #deded9; --accent: #9a5b00; --btn: #1d1d1b; --on-btn: #ffffff; --err: #b3261e; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #050506; --fg: #f5f4f1; --card: #121215; --line: #6b6b76; --soft: #232328; --accent: #ffcf70; --btn: #f5f4f1; --on-btn: #101013; --err: #ff8a80; } }
:root[data-theme="dark"] { --bg: #050506; --fg: #f5f4f1; --card: #121215; --line: #6b6b76; --soft: #232328; --accent: #ffcf70; --btn: #f5f4f1; --on-btn: #101013; --err: #ff8a80; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px; box-sizing: border-box; background: var(--bg); color: var(--fg); font: 16px/1.4 system-ui, sans-serif; }
main { width: 100%; max-width: 360px; box-sizing: border-box; padding: 24px; background: var(--card); border: 1px solid var(--soft); border-radius: 14px; }
.marca { display: block; margin: 0 0 16px; color: var(--accent); }
h1 { margin: 0 0 8px; font-size: 22px; letter-spacing: -.02em; }
p { margin: 0 0 16px; font-size: 14px; }
label { display: block; font-size: 14px; }
input { display: block; width: 100%; box-sizing: border-box; margin-top: 6px; padding: 12px; font: inherit; color: inherit; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; }
button { width: 100%; margin-top: 16px; padding: 12px; font: inherit; font-weight: 600; color: var(--on-btn); background: var(--btn); border: 0; border-radius: 999px; cursor: pointer; }
input:focus-visible, button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.erro { color: var(--err); font-weight: 600; }
</style>
</head>
<body>
<main>
<svg class="marca" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="7" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="7" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/></svg>
<h1>Entrar no Nerd Watch</h1>
<p>Este servidor pede o token de acesso configurado em <code>ACCESS_TOKEN</code>.</p>
<form method="post" action="/login">
<label>Token de acesso
<input name="token" type="password" autocomplete="current-password" required autofocus>
</label>
<button type="submit">Entrar</button>
</form>
${message ? `<p class="erro" role="alert">${escapeHtml(message)}</p>` : ''}
</main>
</body>
</html>
`;

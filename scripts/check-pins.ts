/**
 * Falha (código 1) se o Dockerfile tiver imagem sem digest ou o package.json tiver etiqueta móvel
 * (`latest`, `*`). A mesma regra roda no `bun run check` pelo teste `tests/shared/dependency-pins.test.ts`.
 *
 * Uso: bun run check:pins [Dockerfile] [package.json]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dockerfilePinProblems, packageJsonPinProblems } from '../src/shared/dependency-pins.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dockerfile = process.argv[2] ?? `${ROOT}Dockerfile`;
const packageJson = process.argv[3] ?? `${ROOT}package.json`;

const problems = [
	...dockerfilePinProblems(readFileSync(dockerfile, 'utf8'), dockerfile.replace(ROOT, '')),
	...packageJsonPinProblems(readFileSync(packageJson, 'utf8'), packageJson.replace(ROOT, '')),
];

for (const p of problems) console.error(`${p.file}:${p.line}  ${p.text}\n  -> ${p.reason}`);
console.log(problems.length ? `${problems.length} referência(s) sem versão fixa` : 'versões fixas: ok');
process.exit(problems.length ? 1 : 0);

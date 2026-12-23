import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dockerfilePinProblems, packageJsonPinProblems } from '../../src/shared/dependency-pins.ts';

/**
 * Imagem base e @types/bun fora do lockfile (issue #40). O teste do repositório real é o portão: se
 * alguém voltar `FROM oven/bun:1` ou `"latest"`, o `bun run check` fica vermelho.
 */

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIGEST = `sha256:${'a'.repeat(64)}`;

describe('dockerfilePinProblems', () => {
	test('tag móvel ou latest sem digest falha', () => {
		const problems = dockerfilePinProblems('FROM oven/bun:latest AS build\nFROM oven/bun:1-slim\n');
		expect(problems.map((p) => [p.line, p.reason])).toEqual([
			[1, 'imagem sem digest @sha256'],
			[2, 'imagem sem digest @sha256'],
		]);
	});

	test('versão com digest passa, inclusive com --platform e minúsculas', () => {
		expect(dockerfilePinProblems(`FROM oven/bun:1.5.0@${DIGEST} AS build`)).toEqual([]);
		expect(dockerfilePinProblems(`from --platform=linux/amd64 debian:13@${DIGEST} as x`)).toEqual([]);
	});

	test('latest com digest é recusado: o nome engana quem lê', () => {
		expect(dockerfilePinProblems(`FROM oven/bun:latest@${DIGEST}`)[0]?.reason).toContain('latest');
	});

	test('scratch e estágio anterior do próprio arquivo não baixam imagem', () => {
		const src = `FROM oven/bun:1.5.0@${DIGEST} AS build\nFROM build AS test\nFROM scratch\n`;
		expect(dockerfilePinProblems(src)).toEqual([]);
	});

	test('ARG com padrão é resolvido; sem padrão, não dá para saber o que entra', () => {
		expect(dockerfilePinProblems(`ARG IMG=oven/bun:1.5.0@${DIGEST}\nFROM \${IMG}`)).toEqual([]);
		expect(dockerfilePinProblems('ARG IMG=oven/bun:1\nFROM $IMG')[0]?.reason).toBe('imagem sem digest @sha256');
		expect(dockerfilePinProblems(`ARG IMG\nFROM \${IMG}`)[0]?.reason).toBe('imagem vem de ARG sem valor padrão');
	});

	test('linha de COPY --from ou comentário não conta como FROM', () => {
		expect(dockerfilePinProblems('# FROM oven/bun:1\nCOPY --from=build /app /app\n')).toEqual([]);
	});
});

describe('packageJsonPinProblems', () => {
	test('latest e * são apontados com a linha', () => {
		const src = '{\n  "devDependencies": {\n    "@types/bun": "latest",\n    "x": "*"\n  }\n}\n';
		expect(packageJsonPinProblems(src).map((p) => [p.line, p.text])).toEqual([
			[3, '"@types/bun": "latest"'],
			[4, '"x": "*"'],
		]);
	});

	test('versão exata e faixa semver passam', () => {
		expect(packageJsonPinProblems('{"dependencies":{"a":"1.2.3","b":"^1.5.4","c":"~2.0.0"}}')).toEqual([]);
	});
});

describe('repositório', () => {
	test('Dockerfile e package.json sem referência móvel', () => {
		expect(dockerfilePinProblems(readFileSync(`${ROOT}Dockerfile`, 'utf8'))).toEqual([]);
		expect(packageJsonPinProblems(readFileSync(`${ROOT}package.json`, 'utf8'))).toEqual([]);
	});
});

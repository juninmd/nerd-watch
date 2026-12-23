/**
 * Regras de "versão fixa" para o que entra no build e não passa pelo `bun.lock`: a imagem base do
 * Dockerfile e as faixas do package.json. Tag móvel (`oven/bun:1`, `latest`) faz dois builds do mesmo
 * commit saírem diferentes, e uma versão quebrada ou comprometida entra sem PR nenhum (issue #40).
 *
 * Só texto entra e só texto sai, para o teste cobrir o parser sem tocar disco.
 */

export type PinProblem = { file: string; line: number; text: string; reason: string };

/** Etiquetas que nunca são versão: mudam de conteúdo sem aviso. */
const FLOATING_SPECS = new Set(['latest', '*', '', 'x', 'next', 'canary']);

/**
 * Cada `FROM` precisa de digest (`@sha256:`). `scratch` e estágios anteriores do próprio arquivo
 * (`FROM build`) não baixam nada, então passam. Uma referência com `${ARG}` é resolvida pelos `ARG`
 * globais com valor padrão; sem padrão, não há como saber o que entra, e isso conta como problema.
 */
export function dockerfilePinProblems(source: string, file = 'Dockerfile'): PinProblem[] {
	const problems: PinProblem[] = [];
	const args = new Map<string, string>();
	const stages = new Set<string>();
	const lines = source.split(/\r?\n/);

	lines.forEach((raw, index) => {
		const text = raw.trim();
		const arg = /^ARG\s+([A-Za-z_][A-Za-z0-9_]*)(?:=(\S*))?/i.exec(text);
		if (arg) {
			const [, name = '', value] = arg;
			if (value !== undefined) args.set(name, value.replace(/^["']|["']$/g, ''));
			return;
		}
		const from = /^FROM\s+(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+(\S+))?/i.exec(text);
		if (!from) return;
		const [, ref = '', stage] = from;
		const image = ref.replace(/\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g, (_, name: string) => args.get(name) ?? '');
		const at = { file, line: index + 1, text };
		const fromStage = image === 'scratch' || stages.has(image.toLowerCase());
		if (stage) stages.add(stage.toLowerCase());
		if (fromStage) return;
		if (image === '' || /\$/.test(image)) {
			problems.push({ ...at, reason: 'imagem vem de ARG sem valor padrão' });
			return;
		}
		if (!/@sha256:[0-9a-f]{64}$/.test(image)) {
			problems.push({ ...at, reason: 'imagem sem digest @sha256' });
			return;
		}
		const tag = /:([^:@/]+)@/.exec(image)?.[1];
		if (tag === 'latest') problems.push({ ...at, reason: 'tag latest junto do digest confunde quem lê' });
	});
	return problems;
}

/** Dependências do package.json declaradas com etiqueta móvel em vez de versão ou faixa semver. */
export function packageJsonPinProblems(source: string, file = 'package.json'): PinProblem[] {
	const pkg = JSON.parse(source) as Record<string, unknown>;
	const lines = source.split(/\r?\n/);
	const problems: PinProblem[] = [];
	for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'overrides']) {
		const deps = pkg[field];
		if (!deps || typeof deps !== 'object') continue;
		for (const [name, spec] of Object.entries(deps as Record<string, unknown>)) {
			if (typeof spec !== 'string' || !FLOATING_SPECS.has(spec.trim().toLowerCase())) continue;
			const index = lines.findIndex((line) => line.includes(`"${name}"`) && line.includes(`"${spec}"`));
			problems.push({
				file,
				line: index + 1,
				text: `"${name}": "${spec}"`,
				reason: `${field}: "${spec}" não é versão`,
			});
		}
	}
	return problems;
}

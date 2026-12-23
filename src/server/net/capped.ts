/**
 * Leitura de corpo com teto de bytes: a única cópia do laço de leitura em stream para respostas e pedidos pequenos
 * (JSON, XML, HTML, miniatura, formulário). Quem precisa de outra semântica (null para vazio, erro em vez de null)
 * embrulha esta função no próprio módulo, em vez de copiar o laço.
 */

/** O stream veio em pedaços demais (milhões de bytes soltos prendem o laço de leitura). */
export class TooManyChunksError extends Error {
  constructor() {
    super('resposta com chunks demais');
  }
}

/**
 * Lê o corpo até `maxBytes`. Devolve null quando passa do teto (pelo `Content-Length` declarado ou pelo que chegou),
 * `Uint8Array(0)` quando não há corpo ou ele é vazio. Erro de leitura cancela o stream e sobe para o chamador.
 */
export const readBodyCapped = async (source: Request | Response, maxBytes: number, maxReads = Number.POSITIVE_INFINITY): Promise<Uint8Array | null> => {
  const declaredHeader = source.headers.get('content-length');
  const declared = declaredHeader === null ? Number.NaN : Number(declaredHeader);
  if (declared > maxBytes) {
    await source.body?.cancel().catch(() => undefined);
    return null;
  }
  if (!source.body) return new Uint8Array(0);
  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (let reads = 0; ; reads++) {
      if (reads >= maxReads) throw new TooManyChunksError();
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch (err) {
    await reader.cancel().catch(() => undefined);
    throw err;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
};

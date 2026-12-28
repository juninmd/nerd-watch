/**
 * Nome do episódio na tela, no calendário e nos avisos. As fontes guardam os especiais como temporada 0, e "T0"
 * não diz nada a quem lê. `regular` é o formato de cada lugar para as temporadas comuns.
 */
export const episodeLabel = (season: number | null, episode: number | null, regular = `T${season} · Ep ${episode}`): string =>
  season === 0 ? `Especial ${episode}` : regular;

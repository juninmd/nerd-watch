import { Artwork, Card, Text } from '@juninmd/sonido';

/** Link que envolve um Card: sem isto o `a` sai sublinhado e na cor do link. */
export const CARD_LINK_STYLE = { display: 'block', color: 'inherit', textDecoration: 'none' } as const;

/** Foco visível no link: o Sonido só marca elementos com classe sn-, e este `a` não é um deles. */
export const CARD_LINK_CLASS = 'focus-visible:[outline:2px_solid_var(--sn-color-accent-2)] focus-visible:[outline-offset:2px]';

export interface ListCardProps {
  href: string;
  name: string;
  sub: string;
  covers: Array<string | null>;
}

/** Cartão com a capa do primeiro título da lista; sem capa, o placeholder da marca. Uma capa só mantém a altura igual entre cartões. */
export function ListCard({ href, name, sub, covers }: ListCardProps) {
  return (
    // Link envolve o cartão: o Card do Sonido não aceita `a` como elemento.
    // O nome acessível vem do texto visível do próprio link (nome + contagem), evitando divergência (WCAG 2.5.3).
    <a href={href} className={CARD_LINK_CLASS} style={CARD_LINK_STYLE}>
      <Card interactive padding="sm">
        <div aria-hidden="true">
          <Artwork title={name} src={covers[0] ?? undefined} ratio="poster" />
        </div>
        <Text weight="strong" truncate>
          {name}
        </Text>
        <Text size="sm" tone="dim">
          {sub}
        </Text>
      </Card>
    </a>
  );
}

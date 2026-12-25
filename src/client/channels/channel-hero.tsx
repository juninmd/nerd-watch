import { Button } from '@juninmd/sonido';
import type { TelegramChannelDetailDto } from '../api/index.ts';
import { canShareAppLink, copyAppLink } from '../app/share-link.ts';
import { MODE_INFO } from '../connections/source-modes.ts';
import { Billboard } from '../ui/billboard.tsx';
import { Icon } from '../ui/icon.tsx';
import { pluralize } from '../ui/pluralize.ts';

interface ChannelHeroProps {
  d: TelegramChannelDetailDto;
  topicCount: number;
  onPlayAll: () => void;
}

/** Cabeçalho do canal: foto, selo da origem, contagens, descrição e ações (tocar tudo, copiar link, abrir na origem). */
export function ChannelHero({ d, topicCount, onPlayAll }: ChannelHeroProps) {
  const share = canShareAppLink();
  const actions =
    d.items.length || d.link || share ? (
      <>
        {d.items.length > 0 && (
          <Button variant="primary" size="lg" iconStart={<Icon name="play" size="sm" />} onClick={onPlayAll}>
            Reproduzir tudo
          </Button>
        )}
        {share && (
          <Button variant="secondary" size="lg" title="Copiar link deste canal no app" iconStart={<Icon name="link" size="sm" />} onClick={() => copyAppLink(`/telegram/${d.titleId}`, { label: 'Link do canal' })}>
            Copiar link
          </Button>
        )}
        {d.link && (
          <Button variant="ghost" size="lg" href={d.link} target="_blank" rel="noopener noreferrer">
            {MODE_INFO[d.mode].open}
          </Button>
        )}
      </>
    ) : undefined;
  return (
    <Billboard
      title={d.title}
      posterUrl={d.posterUrl}
      facts={[
        MODE_INFO[d.mode].badge,
        pluralize(d.itemCount, 'vídeo', 'vídeos'),
        topicCount > 0 && pluralize(topicCount, 'subgrupo', 'subgrupos'),
        d.link?.replace('https://', ''),
      ]}
      synopsis={d.description}
      actions={actions}
    />
  );
}

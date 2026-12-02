import type { CatalogSource, UpNextItemDto } from '../api/index.ts';
import { watchPath } from '../channels/telegram-items.ts';
import { titlePath } from '../ui/title-link.ts';

export const upNextPath = (item: UpNextItemDto): string =>
  // Com vídeo de canal vinculado, o card leva direto a ele (o vídeo é o que se assiste de fato).
  item.channelVideo
    ? watchPath(item.channelVideo.channelId, item.channelVideo.messageId)
    : titlePath(item.title.source as CatalogSource, item.title.mediaType, item.title.sourceId);

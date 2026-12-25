import { describe, expect, test } from 'bun:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { removeTempDir } from '../helpers/temp-db.ts';
import { torrentLiveArgs } from '../../src/server/media/args.ts';
import { episodeFileIndex } from '../../src/server/torrent/episode-file.ts';
import { pickDefaultVideo, rankVideoFiles, resolveVideoIndex } from '../../src/server/torrent/select.ts';

const MB = 1024 * 1024;
// Pack real de addon: só mkv, mais legenda e nfo.
const PACK = [
  { name: 'Show.S02E21.1080p.x265.mkv', length: 800 * MB },
  { name: 'Show.S02E22.1080p.x265.mkv', length: 700 * MB },
  { name: 'Show.S02E22.srt', length: 0.1 * MB },
  { name: 'Show.S02E22.480p.mp4', length: 200 * MB },
];

describe('mkv de addon de torrent', () => {
  test('sem conversão o mkv segue fora da lista (comportamento antigo)', () => {
    expect(rankVideoFiles(PACK).map((c) => c.index)).toEqual([3]);
    expect(resolveVideoIndex(PACK, 1)).toBeNull();
  });

  test('com conversão o mkv entra, marcado, e o mp4 nativo continua preferido', () => {
    const ranked = rankVideoFiles(PACK, { convert: true });
    expect(ranked.map((c) => [c.index, c.convert])).toEqual([
      [3, false],
      [1, true],
      [0, true],
    ]);
    expect(ranked[1]?.label).toBe('MKV · convertido ao vivo');
    expect(pickDefaultVideo(PACK, { convert: true })?.index).toBe(3);
    expect(resolveVideoIndex(PACK, 1, { convert: true })?.convert).toBe(true);
  });

  test('pack só de mkv: o fileIdx do addon e a busca por episódio acham o arquivo', () => {
    const mkvOnly = PACK.slice(0, 2);
    expect(pickDefaultVideo(mkvOnly)).toBeNull();
    expect(episodeFileIndex(mkvOnly, { season: 2, episode: 22 })).toBeNull();
    expect(episodeFileIndex(mkvOnly, { season: 2, episode: 22 }, { convert: true })).toBe(1);
  });

  test('o ffmpeg só lê do pipe: nenhum outro protocolo nem caminho de arquivo', () => {
    const args = torrentLiveArgs();
    expect(args[args.indexOf('-protocol_whitelist') + 1]).toBe('pipe');
    expect(args[args.indexOf('-i') + 1]).toBe('pipe:0');
    expect(args.at(-1)).toBe('pipe:1');
  });
});

const ffmpeg = Bun.which('ffmpeg');
const ffprobe = Bun.which('ffprobe');

describe.skipIf(!ffmpeg || !ffprobe)('conversão real (ffmpeg)', () => {
  test('mkv HEVC pelo stdin vira MP4 H.264/AAC que o navegador toca', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'nw-convert-'));
    const src = `${dir.trim()}/in.mkv`;
    await Bun.$`${ffmpeg} -v error -f lavfi -i testsrc=duration=2:size=320x240:rate=15 -f lavfi -i sine=duration=2 -c:v libx265 -pix_fmt yuv420p10le -c:a ac3 ${src}`.quiet();

    const proc = Bun.spawn([ffmpeg as string, ...torrentLiveArgs()], { stdin: Bun.file(src), stdout: 'pipe', stderr: 'pipe' });
    const out = new Uint8Array(await new Response(proc.stdout).arrayBuffer());
    expect(await proc.exited).toBe(0);
    expect(out.length).toBeGreaterThan(1000);

    const outFile = `${dir.trim()}/out.mp4`;
    await Bun.write(outFile, out);
    const info = JSON.parse(await Bun.$`${ffprobe} -v error -print_format json -show_streams ${outFile}`.text());
    const codecs = info.streams.map((s: { codec_name: string; pix_fmt?: string }) => `${s.codec_name}${s.pix_fmt ? `/${s.pix_fmt}` : ''}`);
    expect(codecs).toEqual(['h264/yuv420p', 'aac']);
    removeTempDir(dir);
  });
});

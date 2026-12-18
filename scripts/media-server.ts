// The media server: turns a YouTube link into an MP3 download.
//
// Next.js forwards /convert here (see next.config.ts). It listens on
// 127.0.0.1 only, so it can't be reached from other machines directly.
import { execFile } from 'child_process';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sanitize from 'sanitize-filename';
import dotenv from 'dotenv';
import { YT_DLP, ensureYtDlp } from './yt-dlp';

dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });

const PORT = Number(process.env.MEDIA_SERVER_PORT || 4000);
const HOST = process.env.MEDIA_SERVER_HOST || '127.0.0.1';
const MAX_SECONDS = 3 * 60 * 60; // refuse videos longer than 3 hours
const TIMEOUT_MS = 15 * 60 * 1000; // give up on one conversion after 15 minutes
const MAX_JOBS = 2; // conversions at the same time (the Pi has 4 cores)
let jobs = 0;

/** Returns the 11-character video id for any common YouTube link, or null. */
export function videoId(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\.|^music\./, '');
  let id: string | null = null;
  if (host === 'youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const m = url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/);
      if (m) id = m[1];
    }
  } else if (host === 'youtu.be') {
    id = url.pathname.slice(1).split('/')[0];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function ytDlp(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(YT_DLP, args, { timeout: TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${err.message}\n${stderr}`.trim()));
      else resolve(stdout);
    });
  });
}

function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

const app = express();
app.disable('x-powered-by');

app.get('/convert', async (req, res) => {
  const id = videoId(String(req.query.url ?? ''));
  if (!id) {
    res.status(400).send('That is not a YouTube video link.');
    return;
  }
  if (jobs >= MAX_JOBS) {
    res.status(429).send('Busy converting other videos. Try again in a minute.');
    return;
  }
  jobs++;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytmp3-'));
  const cleanup = () => fs.rm(dir, { recursive: true, force: true }, () => {});
  try {
    // One call: print the title and uploader, then download the best audio and
    // convert it with ffmpeg. The output name ends in %(ext)s so yt-dlp's
    // conversion really runs and writes audio.mp3 next to the download.
    const out = await ytDlp([
      '--no-playlist',
      '--no-warnings',
      '--no-progress',
      '--js-runtimes', 'node',
      '--match-filter', `duration <= ${MAX_SECONDS}`,
      '--print', 'before_dl:%(title)s',
      '--print', 'before_dl:%(uploader)s',
      '--extract-audio',
      '--audio-format', 'mp3',
      '--audio-quality', '0',
      '--embed-metadata',
      '--output', path.join(dir, 'audio.%(ext)s'),
      '--',
      `https://www.youtube.com/watch?v=${id}`,
    ]);
    const mp3 = path.join(dir, 'audio.mp3');
    if (!fs.existsSync(mp3)) {
      cleanup();
      res.status(422).send('This video is longer than 3 hours, so it was not converted.');
      return;
    }
    const [title = 'audio', uploader = 'unknown'] = out.trim().split('\n');
    const filename = `${sanitize(title) || 'audio'} - ${sanitize(uploader) || 'unknown'}.mp3`;

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', fs.statSync(mp3).size);
    res.setHeader('Content-Disposition', contentDisposition(filename));
    const stream = fs.createReadStream(mp3);
    res.on('close', () => {
      stream.destroy();
      cleanup();
    });
    stream.on('error', () => res.destroy());
    stream.pipe(res);
    console.log(`[convert] ${id} -> ${filename}`);
  } catch (err) {
    cleanup();
    console.error(`[convert] ${id} failed:`, (err as Error).message);
    if (!res.headersSent) res.status(500).send('Could not convert this video.');
  } finally {
    jobs--;
  }
});

if (require.main === module) {
  ensureYtDlp()
    .catch((err) => console.error('[yt-dlp] not installed:', err.message))
    .finally(() => {
      app.listen(PORT, HOST, () => console.log(`Media server listening on http://${HOST}:${PORT}`));
    });
}

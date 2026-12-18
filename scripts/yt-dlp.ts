// Keeps the app's own copy of yt-dlp in ./bin and up to date.
//
// YouTube changes often and old yt-dlp versions stop working, so the app
// downloads the official standalone build for this machine (checking it
// against the release's SHA-256 list) and asks it to update itself at start
// and once a day. Run directly with `npm run update-yt-dlp`.
import { createHash } from 'crypto';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const run = promisify(execFile);

export const YT_DLP = path.resolve(__dirname, '..', 'bin', 'yt-dlp');
const RELEASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download';

function assetName(): string {
  const key = `${os.platform()}-${os.arch()}`;
  const names: Record<string, string> = {
    'linux-arm64': 'yt-dlp_linux_aarch64',
    'linux-x64': 'yt-dlp_linux',
    'darwin-arm64': 'yt-dlp_macos',
    'darwin-x64': 'yt-dlp_macos',
  };
  const name = names[key];
  if (!name) throw new Error(`No yt-dlp build known for ${key}; put one at ${YT_DLP}`);
  return name;
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Downloads yt-dlp into ./bin if it isn't there yet. */
export async function ensureYtDlp(): Promise<void> {
  if (fs.existsSync(YT_DLP)) return;
  const name = assetName();
  const [binary, sums] = await Promise.all([
    download(`${RELEASE}/${name}`),
    download(`${RELEASE}/SHA2-256SUMS`).then((b) => b.toString('utf8')),
  ]);
  const expected = sums
    .split('\n')
    .map((line) => line.trim().split(/\s+/))
    .find(([, file]) => file === name)?.[0];
  const actual = createHash('sha256').update(binary).digest('hex');
  if (!expected || expected !== actual) {
    throw new Error(`yt-dlp checksum mismatch for ${name}; not installing it`);
  }
  fs.mkdirSync(path.dirname(YT_DLP), { recursive: true });
  const tmp = `${YT_DLP}.download`;
  fs.writeFileSync(tmp, binary, { mode: 0o755 });
  fs.renameSync(tmp, YT_DLP);
  console.log(`[yt-dlp] installed ${name}`);
}

/** Asks yt-dlp to update itself (it verifies the download). Never throws. */
export async function updateYtDlp(): Promise<void> {
  try {
    await ensureYtDlp();
    const { stdout } = await run(YT_DLP, ['-U'], { timeout: 120_000 });
    const line = stdout.trim().split('\n').pop();
    console.log(`[yt-dlp] ${line}`);
  } catch (err) {
    console.error('[yt-dlp] update failed, keeping the current version:', (err as Error).message);
  }
}

if (require.main === module) {
  updateYtDlp().then(async () => {
    const { stdout } = await run(YT_DLP, ['--version']);
    console.log(`[yt-dlp] version ${stdout.trim()}`);
  });
}

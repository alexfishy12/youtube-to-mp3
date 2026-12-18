// Production start: updates yt-dlp, then runs the Next.js site and the media
// server side by side. If either one stops, this exits too, so pm2 restarts
// the whole app instead of leaving half of it running.
import { spawn, ChildProcess } from 'child_process';
import dotenv from 'dotenv';
import path from 'path';
import { updateYtDlp } from './yt-dlp';

const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env.local') });

const PORT = process.env.PORT || '3000';
const MEDIA_SERVER_PORT = process.env.MEDIA_SERVER_PORT || '4000';
const DAY = 24 * 60 * 60 * 1000;
const children: ChildProcess[] = [];

function start(name: string, cmd: string, args: string[]) {
  const child = spawn(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, PORT, MEDIA_SERVER_PORT },
  });
  child.on('exit', (code, signal) => {
    console.error(`${name} stopped (code ${code}, signal ${signal}); stopping the app`);
    stopAll(code ?? 1);
  });
  children.push(child);
}

function stopAll(code: number) {
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
  setTimeout(() => process.exit(code), 2000).unref();
}

process.on('SIGTERM', () => stopAll(0));
process.on('SIGINT', () => stopAll(0));

(async () => {
  await updateYtDlp();
  setInterval(updateYtDlp, DAY).unref();
  console.log(`Starting Next.js on port ${PORT} and the media server on 127.0.0.1:${MEDIA_SERVER_PORT}`);
  start('Next.js', path.join(root, 'node_modules', '.bin', 'next'), ['start', '-p', PORT]);
  start('Media server', path.join(root, 'node_modules', '.bin', 'tsx'), [path.join('scripts', 'media-server.ts')]);
})();

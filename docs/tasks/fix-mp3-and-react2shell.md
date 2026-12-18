---
type: task
status: done
owner: ai
next: "Nothing; done"
priority: now
created: 2026-12-17
updated: 2026-12-18
tags: [task, security, bugfix, deploy]
---

# Fix the MP3 output, patch React2Shell, redeploy

**Goal:** The converter produces valid MP3 files again, runs a Next.js and React release patched against React2Shell (CVE-2025-55182), and is back online on Alex's home server.
**Why:** Alex asked on 2026-12-17. The app had been taken offline because Next 15.3.1 with React 19.1.0 is vulnerable to React2Shell, and its MP3 files didn't play.

## Steps
- [x] 1. Find why the MP3s are invalid.
- [x] 2. Fix the media server: real conversion, a safe temp folder per request, cleanup, URL checks, local-only listening.
- [x] 3. Keep yt-dlp current by itself (YouTube breaks old versions): the app keeps its own verified yt-dlp binary and updates it at start and daily.
- [x] 4. Update Next.js and React to patched releases; drop unused packages.
- [x] 5. Test locally: build, lint, a real conversion produces a valid MP3.
- [x] 6. Deploy on the home server and test a conversion through its reverse proxy.
- [x] 7. Commit, push, open a pull request and merge it (Alex approved 2026-12-18).

## Decisions
- 2026-12-17: Next.js 16.5.3 and React 19.3.1 (current releases, both past the React2Shell fixes) rather than the 15.x backport line; the app is small and built cleanly on 16. Dropped unused packages (`ytdl-core`, `fluent-ffmpeg`, `ffmpeg`, `@ffmpeg-installer/ffmpeg`, `cors`, `yt-dlp-exec`). The app now runs the official standalone yt-dlp from `bin/`, checksum-checked on first download and self-updated at start and daily, instead of the copy `yt-dlp-exec` downloads once at install.
- 2026-12-17: The media server listens on 127.0.0.1 only (it was on every interface with open CORS). It accepts one video per request, by id, with a 3-hour limit, a 15-minute timeout and at most 2 conversions at once. Next.js's proxy timeout is raised from 30 seconds to 15 minutes.
- 2026-12-18: This repo is public, so this task leaves out server names, paths and network details; Alex's private notes keep the deployment record.

## Log
- 2026-12-17: Task created at Alex's request ("fix my youtube to mp3 app, fix the react-2-shell error, and redeploy it"). Cause of the bad files: the deployed version downloaded to a file already named `.mp3`, so yt-dlp's audio conversion saw the target existed and skipped, leaving YouTube's original audio (WebM/M4A) under an `.mp3` name. The committed version piped yt-dlp's raw download to the browser, where no conversion can happen either. The bundled yt-dlp was also from 2025-04-30.
- 2026-12-17: A third cause: Next.js's rewrite proxy gives up after 30 seconds by default (checked in Next 16's source), so any conversion longer than that failed too. Rewrote `scripts/media-server.ts`: one yt-dlp call prints the title and uploader and converts with `-o '<tempdir>/audio.%(ext)s'`. Each request gets its own temp folder, removed afterwards. Added `scripts/yt-dlp.ts`. `start-prod.ts` now exits when either half stops, so the process manager restarts the whole app. The page accepts youtu.be, shorts, live and embed links and reads UTF-8 filenames. Updated the README. `tsc`, `eslint` and `next build` clean, `npm audit` 0. A real conversion through the site returned a valid MP3 with title and artist tags, and the temp folder was gone afterwards.
- 2026-12-17: Deployed on the home server (Raspberry Pi, ARM64) after backing up the old version: `npm ci` (0 vulnerabilities), `next build`, `npm run update-yt-dlp`, started under pm2 and saved so it survives reboots. A 10.5-minute video gave a 19 MB, 256 kbps MP3 in 19 s that ffmpeg decodes without errors.
- 2026-12-18: Removed server names, paths and network details from this task before publishing (the repo is public). Committed on branch `fix-mp3-react2shell`, pushed, opened a pull request and merged it.

## Outcome
MP3s convert correctly again, the app runs Next.js 16.5.3 and React 19.3.1 (past React2Shell) with 0 known vulnerabilities, and it's back online on the home server. The fix is merged to `main`.

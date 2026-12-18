This is a YouTube to MP3 converter built using Next.js and Node.

## Pre-requisites
To install the application, the following programs are required:
- Node.js 20.9 or newer (it can be installed [here](https://nodejs.org/en))
- FFmpeg (it converts the audio to MP3; [download](https://ffmpeg.org/download.html), or `sudo apt install ffmpeg` on Debian/Ubuntu)

The app downloads its own copy of [yt-dlp](https://github.com/yt-dlp/yt-dlp) into `bin/` the first time it starts (checking the download against the official checksums) and keeps it up to date, because YouTube changes often and old versions stop working. Supported: Linux (x64, ARM64) and macOS.

## How it works
- `npm start` runs `scripts/start-prod.ts`, which updates yt-dlp, then starts the Next.js site on `PORT` and the media server (`scripts/media-server.ts`) on `127.0.0.1:MEDIA_SERVER_PORT`.
- The site sends `/convert` requests to the media server, which asks yt-dlp to download the best audio and convert it to MP3 with FFmpeg, then sends the file back.
- Accepted links: `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`, `/live/…` and `/embed/…`. Playlists aren't converted, only the one video; videos over 3 hours are refused.

## Getting Started

First, go to a directory on your machine where you prefer to install the application. Once in the directory in a command line interface `cd "YOUR/FILE/PATH/youtube-to-mp3"`, execute the following to download the source code:

```bash 
git clone https://github.com/alexfishy12/youtube-to-mp3.git
```
**Note: You could also navigate to the folder in your file explorer, then while in the folder, right click and click 'Open in Terminal'.**
**Also: if Git is not installed, you could also click on the '<> Code' button on Github, then 'Download ZIP' and extract into your preferred folder.**

Open the folder with the extracted source code, and create a new file in it called ".env.local" with the following contents:

```plaintext
NEXT_PUBLIC_API_BASE_URL=http://localhost
MEDIA_SERVER_PORT=50001 # can be changed
PORT=50000 # can be changed
```
*The port numbers can be changed to any unused port number between 49152 to 65535 (inclusive). Just make sure the two assigned ports are not the same.<br> 
Also, make sure the file is not a .txt file, make sure it is a .local file.*


Then in a command line interface, do the following commands (make sure you are using the terminal in the project folder):
```bash
npm install
```

Then,
```bash
npm run build
```

Then,
```bash
npm start
```

The application uses `PORT` from the ".env.local" file to host your app on that port. For example, if `PORT=50000`, then once the app is running, you'd navigate to 
[http://localhost:50000](http://localhost:50000) with your browser to see the result.

The app will only run if the terminal you ran the command "npm start" is running. If you close it out, the app will shut down.

Once the installation is done, you can start the app in the future by navigating into the project directory, and in the terminal, run command `npm start`.

# ARCHIVE · KHUFIYA

Minimal monochrome music showcase and player for **KMBA**.

Clicking the spinning optical disc on the cover page smoothly transitions into the player view with cover artwork (click to enlarge over a blurred backdrop), a subtle live audio-reactive waveform, a seekable progression bar, and a single play/pause control.

## Adding your audio

Place your track inside `audio/` with the exact lowercase filename:

```text
audio/kmba.mp3
```

To use a different filename or format (`.m4a`, `.wav`, `.ogg`), edit `TRACK_CONFIG.audioSrc` at the top of `app.js`.

## Project structure

```text
.
├── index.html
├── styles.css
├── app.js
├── assets/
│   ├── cd-disc-face.jpg
│   ├── cd-texture.jpg
│   └── cover-kmba.png
└── audio/
    ├── README.txt
    └── kmba.mp3        # add your song here
```

## Hosting on GitHub Pages

1. Commit and push `audio/kmba.mp3` to this repository.
2. Open **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your site will be live at `https://anshskdr.github.io/Khufiya_Archive/`.

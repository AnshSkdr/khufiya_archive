Place your song file inside this folder and name it:

  kmba.mp3

Exact path expected by the website:
  kmba-music/audio/kmba.mp3

Using lowercase matters because most hosting servers (Linux) are case-sensitive:
  audio/kmba.mp3  -> works
  audio/KMBA.mp3  -> 404 on Linux servers

If you prefer another filename or format (.m4a, .wav, .ogg), update the single
line `audioSrc` inside `../app.js`:

  const TRACK_CONFIG = {
    title: "KMBA",
    subtitle: "khufiya · Single",
    audioSrc: "audio/kmba.mp3",
  };

When deploying to GitHub Pages, Netlify, Vercel, or Cloudflare Pages, upload
the entire `kmba-music/` folder (index.html, styles.css, app.js, assets/, and
audio/kmba.mp3).

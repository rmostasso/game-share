# Game Share

Share your screen **with game audio** with a friend. One web page, no install, no account.

**Open it:** https://rmostasso.github.io/game-share/ (Chrome or Edge on Windows)

## Sharing
Pick one of three modes on the page, then click **Share**.

- **Game window** (recommended): game sound only. Needs Chrome or Edge 141+. In the picker, choose the game in the **Window** tab and keep **Share audio** on.
- **Entire screen**: all PC sound. In the picker, choose your screen and turn on **Also share system audio** (bottom left).
- **OBS**: in OBS, click **Start Virtual Camera** first. The page uses the OBS Virtual Camera as the video and asks you to pick the game window for its sound only. The browser asks for camera permission once, so it can find OBS.

Before you start:
- Set the game to **Borderless** (or Windowed Fullscreen) in its display settings. Real Fullscreen often shows up black or not at all. No such option? Right-click the game .exe, Properties, Compatibility, and untick *Disable fullscreen optimizations*.
- Turn on Windows **Do Not Disturb** and close private windows (chats, email, password manager).

Then send your friend the 6-letter code. Anyone with the code joins automatically, up to 10 viewers. Use **Remove** to kick someone out (they could rejoin with the same code; to lock everyone out, click Stop and Share again for a new code). Both sides see a **Watching: N** count.

## Watching
Type your name and the code, then click **Watch**. Volume slider, Fullscreen (or double-click the video), Leave.

## Good to know
- Video goes directly PC to PC (WebRTC). The free PeerJS server only introduces the two PCs.
- The microphone is never captured. Only the game window, the screen, or the OBS video is shared.
- "Entire screen" with system audio captures all sound on the sharing PC. If you are also in a voice call, the sharer should use headphones or the viewer hears themself.
- Game window mode needs the game to be the window you pick; if the game is in fullscreen, use Borderless.
- More viewers means more upload and CPU on the sharer's PC. Above 4 viewers the quality drops automatically (30 fps and lower resolution) to protect the game.
- Some strict networks block direct connections; the page says so. Try a phone hotspot.
- Anyone with the code can watch, so only send it to the people you want.
- Each viewer can see the sharer's public IP address (and vice versa), as with any direct call app. Only share codes with people you trust.
- The connection library (PeerJS 1.5.4) is bundled in vendor/, checked against npm's published hash; nothing else is loaded from other sites.

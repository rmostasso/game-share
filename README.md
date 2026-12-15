# Game Share

Share your screen **with game audio** with a friend. One web page, no install, no account.

**Open it:** https://rmostasso.github.io/game-share/ (Chrome or Edge on Windows)

## Sharing
1. Turn on Windows **Do Not Disturb** and close private windows (chats, email, password manager). With Entire screen, your friend sees every window and pop-up and hears every sound on your PC.
2. Click **Share**.
3. Pick the **Entire screen** tab and your screen.
4. Turn on **Also share system audio** (bottom left of the picker). Without it there is no game audio.
5. Set the game to **Borderless** (or Windowed Fullscreen) in its display settings. Real Fullscreen often shows up black or not at all. No such option? Right-click the game .exe, Properties, Compatibility, and untick *Disable fullscreen optimizations*.
6. Send your friend the 6-letter code.
7. When your friend asks to join, click **Accept**. Up to 10 viewers. More viewers = more upload and CPU on your PC; quality per viewer drops automatically (above 4 viewers: 30 fps and lower resolution, to protect your game). Use **Remove** to kick someone.

## Watching
Type the code, click **Watch**. Type your name so your friend knows it's you, then wait for them to accept. Volume slider, Fullscreen (or double-click the video), Leave.

## Good to know
- Video goes directly PC to PC (WebRTC). The free PeerJS server only introduces the two PCs.
- "Entire screen" audio captures all sound on the sharing PC. If you are also in a voice call, the sharer should use headphones or the viewer hears themself.
- Some strict networks block direct connections; the page says so. Try a phone hotspot.
- Anyone with the code can watch, so only send it to the people you want.
- Each viewer can see the sharer's public IP address (and vice versa), as with any direct call app. Only share codes with people you trust.
- The connection library (PeerJS 1.5.4) is bundled in vendor/, checked against npm's published hash; nothing else is loaded from other sites.

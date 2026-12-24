# MapperTV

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

Then send your friend one of your codes. Anyone with a code joins automatically, up to 10 viewers in total. Use **Remove** to kick someone out. They could rejoin with the same code; to keep them out, click Stop, delete the code they used (✕) and any other of your codes they know, then share again. In **Entire screen** mode your codes are hidden on the live page, because viewers can see it (**Copy** still works). Both sides see a **Watching: N** count.

## Watching
Type your name and the code, then click **Watch**. Volume slider, Fullscreen (or double-click the video), Leave.

## Extras
- **Fixed codes:** each streamer keeps up to 5 codes (saved in the browser), and all of them work while sharing. "Random code" adds one; ✕ deletes one, and it stops working. If a code is in use elsewhere, the others keep working and the page says which one has the problem.
- **Typing a code:** capital letters, dashes, and mixing up O with 0 or I with 1 don't matter.
- **Chat** beside the stream, with an emoji picker. Host and viewers can talk.
- **Fake donations (R$, not real money):** R$ 100 coin rain, R$ 1.000 hearts, R$ 5.000 shakes the stream, R$ 10.000 party, R$ 9.999.999 shows your GIF (max 5 MB, 4096 px), R$ 67 mi goes crazy. Custom amounts play the closest tier. One donation every 4 s per viewer; GIFs at most every 15 s and the 67 mi effect every 30 s for the whole stream.
- **Laugh button:** plays a random laugh for everyone (streamer too), 30 s cooldown for the whole stream. Sounds: ["Tiny creatures sounds" by fvcalderan](https://opengameart.org/content/tiny-creatures-sounds) and ["Evil Laugh 2" by AntumDeluge](https://opengameart.org/content/evil-laugh-2), both CC0, volume adjusted.
- **Mute** button keeps your volume; unmute goes back to it.
- The streamer can turn donation effects and laugh sounds off on the sharing screen.

- **Read-aloud:** donations are read out loud for everyone (streamer can turn it off; muted viewers hear nothing).
- **Theatre mode** hides everything except the stream and chat; **Hide chat** gives the stream the full width.
- **Your own code:** type any code (4-20 letters, numbers or dashes) and click "Use this code" to add it to your list. Short or obvious codes are easy to guess.
- **Favorites:** while watching, click ☆ Favorite. Next time, click the code on the home screen to join with the last name you used (or "SELECT A NAME").
- **Quality:** each viewer picks Auto, 1080p60, 720p60, 720p30 or 480p30 next to the volume; the streamer can set a max for everyone.
- **Dark mode** by default (sun/moon button), and **EN / PT-BR** language switch at the top.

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

## Privacy and safety

- Stream, chat and GIFs go directly between the PCs. The streamer and each viewer can see each other's IP address, and everyone sees the names typed.
- Codes are matched through the free PeerJS server (0.peerjs.com), which also sees viewers' typed names; Google's STUN servers help find the connection. Both see your IP. In Chrome and Edge, donation read-aloud may use Microsoft or Google online voices.
- Your codes, the last code you watched, favorites, name and settings are saved in your browser; clear the site's data to erase them. The page is hosted on GitHub Pages, so GitHub sees your IP when you open it.
- Donations are fake: no real money is ever sent or charged.
- For adults and trusted friends. Only share or upload content you have the right to use.
- Problems or takedown requests: open an issue on this repository.

# MapperTV: what it does and how to check it
Status: DRAFT, partly run | Last run: 2026-12-24, rows 1-10 passed on localhost, row 11 not checked

Start: serve this folder on localhost and open it with `?test` · Ready when: the pill at the top says Ready
Stop: click Stop sharing, close the tabs · Leaves behind: test codes saved in the browser (delete them with ✕)
Automatic tests: none

| # | Feature | How to get there | Do this | You should see | Can't undo? | Last result |
|---|---|---|---|---|---|---|
| 1 | All my fixed codes work in one share | Home, "Your fixed codes" | Save three codes, share, join with each one | Each one shows the video | no | pass 2026-12-24 |
| 2 | Friends on different codes are together | Share, two viewers | Join with two different codes, both chat | "Watching: 2", both see both messages | no | pass 2026-12-24 |
| 3 | Typing mistakes don't matter | Watch a friend | Leave out dashes, swap O/0 and I/1 | The video opens; a wrong code says "Code not found" | no | pass 2026-12-24 |
| 4 | Deleting a code locks people out | Home, ✕ on a code | Delete, share again, join with it | "Code not found"; the other codes still work | code can be typed again | pass 2026-12-24 |
| 5 | A code in use elsewhere doesn't break the rest | Share while another PC holds one code | Look under "You are live" | Only that code has a warning; the others let viewers in | no | pass 2026-12-24 |
| 6 | Up to 10 viewers in total | Share | Join 11 times over two codes | The extra viewers are refused, the count stays at 10 | no | pass 2026-12-24 |
| 7 | Deleting a code in another tab works at once | Share in one tab, open the site in a second tab | Delete a code in the second tab while a friend watches with it | That friend is out and can't come back with it; a friend on another code keeps the video | code can be typed again | pass 2026-12-24 |
| 8 | Entire screen hides my codes | Share with "Entire screen" | Look at the live page, click Copy, remove a viewer | Only "Code 1 ••••" and so on, never a real code; Copy gives the right code | no | pass 2026-12-24 (screen picker simulated) |
| 9 | Codes that are too short are refused | Home, "Type your own code" | Type `Z-Q-7` and click "Use this code" | "Codes use 4-20 letters, numbers or dashes." and the list doesn't change | no | pass 2026-12-24 |
| 10 | A short server drop doesn't cost a friend the video | Share, one viewer | Cut the streamer's server connection just as the friend joins or asks for the video again | The video still arrives, or keeps playing | no | pass 2026-12-24 (drop simulated) |
| 11 | Game sound reaches the viewer | Share a game window with sound | Join from a second PC | Picture and game sound | no | not checked: needs a real game and a second PC |

Watch out for: tabs in one browser share the saved codes; the browser may keep an old copy of the page (reload); keep tests silent.

# CaseShelf

CaseShelf is a game launcher that puts your Steam, Epic Games, GOG and Amazon Games libraries on a
3D bookcase. Every game is a game case standing spine-out on the shelf. The one you select slides out
and turns to face you. Press Enter to play.

It runs on Windows 11. Run `CaseShelf-Setup-<version>.exe` to install it (see BUILDING.md to build the installer). All consoles, including PS2 and GameCube, play through RetroArch.

---

## 1. First launch

1. Open CaseShelf. It scans for installed games from:
   - **Steam** (including extra Steam library folders)
   - **Epic Games** (needs the Epic Games Launcher on Windows)
   - **GOG** (GOG Galaxy or a standalone GOG install on Windows)
   - **Amazon Games** (needs the Amazon Games app on Windows)
   - **Console games** (retro systems, PS2 and GameCube) through RetroArch, from its playlists or your folders (see section 5)
2. Your games appear on the shelf, sorted A to Z, as soon as the scan finishes.
3. Pick a game with the arrow keys and press **Enter**. The game starts through its own launcher.

If a game is installed in two stores, you get one case and the info line says "Also on Epic" (or whichever).

---

## 2. Browsing the shelf

The bookcase holds **66 games** (3 shelves of 22). If you own more, the next 66 are on another
bookcase. The line under the title says "Shelf 2 of 5". Moving past the last game on a bookcase
flips to the next one.

| Do this | To do that |
|---|---|
| Left / Right arrows, or A / D | Previous / next game |
| Up / Down arrows, or W / S | Move up / down one shelf |
| Page Up / Page Down | Jump a whole bookcase |
| Home / End | First / last game |
| Mouse wheel | Previous / next game |
| Click a spine | Select that game |
| Click the pulled-out case, or press Enter | Launch it |
| Move the mouse | Tilt the pulled-out case to see its edges |
| **Space** | Flip the pulled-out case over and read the back (see section 6) |
| **X** | Surprise me: jump to a random game (also the **Surprise me** button) |

---

## 3. Zoom

| Do this | To do that |
|---|---|
| + / - keys, or the + and - buttons | Zoom in / out |
| Ctrl + mouse wheel (or a trackpad pinch) | Zoom in / out |
| 0 | Reset the zoom |
| Right stick on a gamepad | Zoom in / out |

Zoomed in, the camera follows the shelf you are on so you can read the spines up close. Zoomed out
shows more of the room.

---

## 4. Finding games

The top bar has three kinds of filter. They combine, and the search box works on top of them.

- **Store chips**: All, Steam, Epic, GOG, Amazon, each with a count. A **RetroArch** chip appears once you have console games, and the genre list narrows them to one console.
- **Status chips**: **Installed** (on this PC) and **Not installed**. Click an active chip again to clear it.
- **Favorites** and **Hidden** chips appear once you have some (see section 6).
- **Sort dropdown**: A to Z, Recently played, Most played, or Favorites first.
- **Genre dropdown**: Action, RPG, Strategy and so on, with counts. Press **G** to step through genres
  (Shift+G goes backwards).
- **Search**: press **/** and type part of a title. Enter or Escape leaves the box.

**Genres load in the background.** They come from the Steam store, about one game every 1.6 seconds,
and are saved, so each game is only looked up once. The dropdown shows "N still loading" until it is
done. A big library can take a few minutes the first time. Games from other stores are matched to a
Steam page by exact title, so a few will have no genre.

**Not installed games.** If you add a Steam Web API key (see Settings below), Steam games you own but
have not installed show up as "Not installed". Pressing Enter on one opens its Steam page so you can install it.

---

## 5. RetroArch (retro consoles)

CaseShelf can put your retro games on the shelf (NES, SNES, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Genesis, Master System, Game Gear, Sega CD, Saturn, Dreamcast, PlayStation, PSP, PC Engine, Atari 2600, 7800 and Lynx, Neo Geo Pocket, WonderSwan, Famicom Disk System) and start them in **RetroArch**.
It does not include RetroArch, its cores or any games. Install RetroArch yourself, download the cores you want from its **Online Updater**, then CaseShelf does the rest.

**Two ways to get games on the shelf**

1. **Your RetroArch playlists.** If you have scanned content in RetroArch (Import Content > Scan Directory), CaseShelf reads those playlists automatically and uses the core RetroArch picked for each game. Playlists named *History* and *Favorites* are ignored, so nothing shows twice.
2. **ROM folders.** In **Settings > Emulators**, set *Retro ROM folder(s)* (separate several with `;`). CaseShelf sorts games into systems by file type. Types that could belong to several systems (`.zip`, `.7z`, `.bin`, `.cue`, `.chd`, `.iso`, `.m3u`) only count when the game sits in a folder named for its system, for example `SNES`, `GBA`, `Genesis` or `PSX`. Folders named PS2 or GameCube are skipped, because PS2 and GameCube have their own folder settings (see below).

**PS2 and GameCube.** These play in RetroArch cores too (a PS2 core such as `pcsx2` or `play`, and the `dolphin` core). Add their folders under **Settings > Emulators** in *PS2 games folder(s)* and *GameCube games folder(s)*; the line under each box says whether a matching core was found. Install the cores from RetroArch's **Online Updater > Core Downloader**, and put your own PS2 BIOS in RetroArch's `system` folder.

A game found both ways is shown once. The **RetroArch** chip lists them all. Each game's system (for example SNES) also works as a genre, so **G** (or **X** on a gamepad) steps through your systems.

**Which core plays a game**

CaseShelf picks the first of these that is installed:

1. Your choice in **Core choices** in Settings, written like `snes=bsnes, gba=vba_next`. The names on the left are `nes`, `fds`, `snes`, `n64`, `gb`, `gbc`, `gba`, `nds`, `genesis`, `sms`, `gg`, `segacd`, `saturn`, `dreamcast`, `psx`, `psp`, `pce`, `a2600`, `a7800`, `lynx`, `ngp` and `ws`.
2. The core RetroArch's playlist names for that game.
3. A common core for the system (for example snes9x for SNES, mGBA for Game Boy Advance, SwanStation for PlayStation) if it is installed.

If no core is found, RetroArch still opens and asks you which one to use, and CaseShelf shows a note saying so. Install the core from RetroArch's **Online Updater > Core Downloader** to fix that.

**Setup**

1. Install RetroArch and run it once. Leave the **RetroArch program** box blank to have CaseShelf find it. The line under the box says whether it did and how many playlists and cores it sees. If it did not, click **Browse** and pick `retroarch.exe`. Normal installs, Steam and portable copies in the usual folders are found automatically.
2. Add your ROM folders in Settings if you do not use playlists. Click **Save and rescan**.
3. Press **Enter** on a game. RetroArch opens it, fullscreen unless you untick *Start RetroArch in fullscreen*. Close RetroArch to come back.

**Cover art for retro games**

1. **Your own picture** next to the game file, with the same name (`Game (USA).sfc` and `Game (USA).png`, `.jpg` or `.webp`).
2. **GameTDB** (gametdb.com), for PS2 and GameCube games only, looked up by the disc's ID.
3. **Thumbnails RetroArch already downloaded** (Online Updater > Thumbnails Updater), matched by the game's name in its playlist.
4. **The libretro thumbnail library**, looked up by name and system. For a name with no region tag, CaseShelf tries (USA), (Europe), (Japan) and (World). This needs internet access to `thumbnails.libretro.com`.
5. **SteamGridDB**, by title, if you added a key in Settings.
6. A generated cover.

Downloaded covers are saved in the `art` folder.

---

## 6. Favorites, the back of the case, and play history

- **Favorites (F).** Press **F** to star the selected game. Favorites get a gold star on their spine and
  can be shown on their own with the **Favorites** chip, or put first with Sort > Favorites first.
- **Hide (H).** Press **H** to take a game off the shelf (demos, tools, things you never play). Hidden games
  are listed under the **Hidden** chip, where pressing **H** again puts one back.
- **Flip the case (Space).** The back of the pulled-out case shows its genres, a short description from the
  Steam store, and your play history. Descriptions load in the background, like genres do.
- **Play history.** Every time you launch an installed game from CaseShelf it is counted. The info line and the
  back of the case show how many times and when you last played it. **Recently played** and **Most played**
  sorting use this.
- **Steam playtime.** With a Steam Web API key and SteamID64 in Settings, your Steam hours and last-played date
  are shown too, and are used for sorting. Without them you still get the history from CaseShelf launches.
- **Surprise me (X).** Can't choose? Press **X** and CaseShelf picks a game for you.

---

## 7. Places (themes)

Press **L**, or click **Place**, to change the room. Each place changes the walls, floor, lighting
and the bookcase itself. Your choice is remembered.

| Place | What it looks like |
|---|---|
| **Bedroom** (default) | A wooden bookcase, carpet and a window. It is daylight outside by day and dark at night. |
| **Video Store** | Fluorescent lights, oak laminate shelving with yellow price rails, rental signs and posters. |
| **Backrooms** | Yellow wallpaper, damp carpet, stuttering lights, bare steel shelving and a doorway onto an endless hallway. |
| **Neon Arcade** | A dark room with glowing neon tubes, a black gloss bookcase and arcade cabinets. |
| **Log Cabin** | Log walls, plank floor and a rug, a stone fireplace with a flickering fire, and a moonlit pine forest in the window. |
| **Space Station** | Steel panels, hazard stripes and cyan light strips, a big window onto a planet, and a blinking red beacon. |
| **Deep Sea** | A submarine library: teal riveted hull, a brass-trimmed bookcase, and portholes onto the dark water with fish drifting past. |
| **Tatami Room** | Woven mats, plaster walls with dark beams, a glowing paper-screen window, a hanging scroll and a paper lantern. |
| **Haunted Mansion** | Purple damask wallpaper, a checkered marble floor, an ebony bookcase with cobwebs, a candelabra, portraits, and a moonlit window with the odd flash of lightning. |

**Day and night (Bedroom only).** The window follows your computer's clock. Sunrise fades in between
5:30 and 7:30, and sunset fades out between 18:00 and 20:00. Press **T**, or click **Time**, to
cycle **Auto, Day, Night**. The Time button is hidden in the other places because they have no window.

**Sound (M).** Press **M**, or click **Sound**, to turn on ambient sound. It is off by default and is made up
on the fly (no audio files). Each place has its own: room tone with crickets or birds in the Bedroom, a
fluorescent buzz in the Video Store, a low hum in the Backrooms, a soft synth with the odd coin blip in the
Arcade, a crackling fire in the Cabin, a life-support hum in the Station, bubbles and a sonar ping in the Deep Sea, wind chimes in the Tatami Room, and a drone with a far-off bell in the Haunted Mansion. There are small sounds for moving, favoriting, flipping and launching too.

---

## 8. Big Picture mode

For a couch and a controller. Press **B** or **F11** (or click **Big Picture**) for fullscreen with
larger text. The mouse cursor hides after a few seconds. Press **Escape** or **B** to leave.

---

## 9. Gamepad

Works with any controller your system reports as a standard gamepad, including Xbox controllers and the **PlayStation DualShock 4** (and DualSense). Plug it in by USB or pair it by Bluetooth. CaseShelf shows "PlayStation controller connected" and, in Big Picture mode, the on-screen help switches to PlayStation button names. If your system does not give the DualShock 4 a standard layout, CaseShelf converts the raw layout itself.

| Xbox | DualShock 4 | Does |
|---|---|---|
| D-pad or left stick | D-pad or left stick | Browse (left/right: games, up/down: shelves) |
| A | Cross | Launch |
| B | Circle | Favorite / unfavorite |
| X | Square | Cycle genre (or console) |
| Y | Triangle | Big Picture on / off |
| LB / RB | L1 / R1 | Previous / next store |
| LT / RT | L2 / R2 | Cycle Installed / Not installed |
| Back (Select) | Share | Surprise me |
| Start | Options | Change place |
| Right stick click (R3) | R3 or the touchpad click | Flip the case |
| Xbox / Guide button | PS button | Big Picture on / off |
| Right stick up / down | Right stick up / down | Zoom |

If the PS button opens Steam or your system's own overlay instead, that program has grabbed it first; use Triangle.

---

## 10. Settings (all optional)

Click **Settings** in the top bar. Press **Save and rescan** after changing anything.

| Setting | What it is for | Where to get it |
|---|---|---|
| **SteamGridDB API key** | Cover art for Epic, GOG and Amazon games. Steam covers need no key. | Create a free account at steamgriddb.com and copy the key from your profile preferences. |
| **Steam Web API key** | Lists Steam games you own but have not installed. | steamcommunity.com/dev/apikey |
| **SteamID64** | Goes with the Steam Web API key. It is the 17-digit number for your account. | Look yours up at steamid.io, or find it in your Steam profile URL. |

For the Steam Web API to list your games, your Steam profile's **Game details** must be set to **Public**.

The **Emulators** section of Settings is described in section 5.

**Covers.** CaseShelf downloads covers automatically and saves them, so they load instantly next time.
A game with no cover found gets a generated one with its title.

---

## 11. Other controls

| Key | Does |
|---|---|
| **R**, or the Rescan button | Re-scan your libraries (keeps the same game selected) |
| **L** | Change place |
| **T** | Cycle Auto / Day / Night (Bedroom) |
| **G** | Cycle genre |
| **B** / **F11** | Big Picture |
| **F** / **H** | Favorite / hide the selected game |
| **Space** | Flip the case |
| **X** | Surprise me |
| **M** | Sound on / off |

---

## 12. Where your data lives

CaseShelf keeps its files in a **CaseShelf** folder in your app-data directory, for example
`%APPDATA%\CaseShelf`:

- `settings.json`: your keys. They are stored as plain text on your PC, so don't share this file.
- `art/`: downloaded covers (Steam, other stores and console games). Delete the folder to fetch them again.
- `genres.json`: remembered genres and descriptions. Delete it to look them up again.
- `library.json`: your favorites, hidden games and play history. Delete it to start fresh.

CaseShelf only contacts: the Steam store and image servers (covers and genres), GameTDB and the libretro thumbnail server (console covers), SteamGridDB (only if you
add a key), and the Steam Web API (only if you add a key and SteamID).

---

## 13. Troubleshooting

**No games found.**
Open each store's own launcher at least once, then press **R**. Make sure the store apps are installed, not just the website.

**An Epic, GOG or Amazon game won't start.**
Those games start through their own launcher (Epic Games Launcher, GOG Galaxy or Amazon Games).
Make sure that launcher is installed and you're signed in.

**Covers are plain generated ones.**
Steam games get art automatically. For other stores, add a SteamGridDB key in Settings.

**Genre says "still loading" for a long time.**
Steam limits how fast these lookups can run, so CaseShelf goes slowly on purpose and waits if told to
slow down. It carries on where it left off the next time you open it.

**The window is black or shows a graphics error.**
Update your graphics drivers. CaseShelf needs WebGL.

**A game is missing from the shelf.**
Check the Store and Status chips and the Genre dropdown. A filter may be hiding it. Clear the search box too.

**A console game is missing, or lands in the wrong system.**
If it is a `.zip`, `.7z`, `.cue`, `.chd` or `.iso`, put it in a folder named for its system (`SNES`, `GBA`, `PSX` and so on), or scan it into a RetroArch playlist. Then press **R**. For PS2 and GameCube, check that their folders are set in Settings > Emulators and that the files are `.iso`, `.chd`, `.cso` and similar (PS2), or `.iso`, `.gcm`, `.rvz` and similar (GameCube); Wii discs are ignored.

**A retro game opens RetroArch but asks me to pick a core.**
No core for that system is installed. Download one in RetroArch under Online Updater > Core Downloader, or name one in Settings under *Core choices*.

**A console game does not start.**
The toast message says why. Usually RetroArch was not found (set its program in Settings), the core for that console is not installed, or the game file was moved (press **R**). If it starts but not fullscreen, untick *Start RetroArch in fullscreen* and set fullscreen in RetroArch instead.

**A console game has a plain generated cover.**
Put a picture next to the game file with the same name (section 5), or add a SteamGridDB key in Settings. Standard file names like `Game Name (USA).iso` give the best chance of an automatic match.

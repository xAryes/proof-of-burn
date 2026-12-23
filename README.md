<div align="center">

# Proof of Burn

**Your year of work, wrapped. Go flex it.**

<img src="media/film-crew.webp" width="480" alt="Cards coming through ribbed glass, then the name Proof of Burn">

[Make yours](#make-yours) · [Pick your Wrapped](#pick-your-wrapped) · [Add your AI year](#add-your-ai-year)

</div>

## Make yours

You need [Node](https://nodejs.org) 20.9 or newer. Everything runs on your own computer.

```bash
git clone https://github.com/xAryes/proof-of-burn
cd proof-of-burn
npm install && npm run build && npm start
```

Open `http://localhost:3950/<your GitHub username>` and click **Make your Wrapped**.

## Pick your Wrapped

Four kinds, about 20 seconds each, made in your browser. Save the video, or save every scene as a picture for a carousel.

**Add music** takes a song from your computer. It finds the tempo and the drop, and the scenes change on the beat. Move the start with − and +. The song stays on your computer; check that you may use it before you post. The previews below are silent.

| Code | Whole year |
|---|---|
| <img src="media/wrapped-code.webp" width="400" alt="Blue: contributions week by week, commits and pull requests, streak, biggest day"> | <img src="media/wrapped-year.webp" width="400" alt="Lime: biggest month, best weekday, days you showed up"> |

| Hours | Tokens |
|---|---|
| <img src="media/wrapped-hours.webp" width="400" alt="Violet: hours with your agents, sessions, time of day, days with them"> | <img src="media/wrapped-tokens.webp" width="400" alt="Orange: every token you burned, what it would cost at API prices, sessions, tools used, Claude Code and Codex and models"> |

Code and Whole year only need your username. Hours and Tokens use your [AI year](#add-your-ai-year).

You also get the card itself. Tilt it with your cursor, flip it, save both sides.

| | |
|---|---|
| ![Card front](media/card-front.png) | ![Card back](media/card-back.png) |

## Add your AI year

On your card page, click **Add your Claude Code and Codex year**. The app finds the logs of both on its own. A heavy year can take a few minutes.

Prefer the terminal? This does the same and opens your card:

```bash
npm run ai -- <username>
```

You can also choose the folders yourself, `.claude` and `.codex` in your home folder. They are hidden: on a Mac, press `⌘⇧G` in the folder window and paste the path, which the button has already copied.

All three read the logs on your own computer and keep only totals: hours, sessions, longest session, replies, tools used, tokens per day, models, active days and hours of the day. No prompts, code or file names. The longest session is the time one session was active, even over several days, with pauses over 30 minutes left out. The totals are stored in your card's link, so anyone you give the link to can read them. Tokens include cached ones, which are most of the count.

The cost is an estimate, not your bill: each request at the standard API price of its model on 23 December 2026 (`lib/prices.mjs`). On a subscription you paid something else. If too many tokens come from a model without a known price, no cost is shown.

Claude Code deletes old logs after a while, 30 days unless you changed `cleanupPeriodDays` in its settings. Only the logs still on your computer can be counted.

## Gallery

Made with the same card. These were rendered in Blender for the launch and are not part of the tool.

| | |
|---|---|
| <img src="media/film-wall.webp" width="400" alt="A moving wall of cards"> | <img src="media/film-close.webp" width="400" alt="A card from very near"> |

| | | | |
|---|---|---|---|
| ![Flex your code](media/words-code.jpg) | ![Flex your late nights](media/words-nights.jpg) | ![Flex your tokens](media/words-tokens.jpg) | ![Flex your whole year](media/words-year.jpg) |

The other people on the cards are made up.

## More

<details>
<summary><b>Private work, GitHub token, another year</b></summary>

<br>

- **Private work** counts if "Private contributions" is on in your GitHub profile settings.
- **A GitHub token** is optional. It makes the share of commits written with Claude show up reliably, because GitHub limits searches without one. It needs no permissions: `cp .env.example .env.local`, then put your token in `GITHUB_TOKEN`.
- **The year** is the current one, and in January still the one that just ended. `CARD_YEAR=2025 npm start` picks another.
- GitHub has no official feed for the calendar, so this reads the same page your profile shows. If GitHub changes it, the card needs an update.
- Commits and pull requests come from GitHub search, whose counts move a little from one hour to the next. They are a separate count from the contributions on your profile.

</details>

<details>
<summary><b>How the code is laid out</b></summary>

<br>

| Path | What |
|---|---|
| `lib/github.js` | Reads the public contribution calendar and works out the stats |
| `lib/ai.js`, `burn.mjs` | The AI totals in the link, and your commits and pull requests |
| `lib/prices.mjs` | API prices per model. Add new models here |
| `components/drawCard.js` | Draws both faces of the card, and a mask that says where the foil is |
| `components/cardShader.js` | Turns the mask into moving light on the site |
| `components/wrapped.js` | The four Wrapped films. Start here to add your own kind |
| `components/WrappedSheet.js`, `encode.js` | The window where you pick one, and the canvas turned into an mp4 |
| `components/music.js` | Finds the tempo and the drop of your song |
| `components/stills.js` | The pictures (`npm run stills -- <username>` saves them all) |
| `components/readAi.js`, `bin/ai-year.mjs` | Read the Claude Code and Codex logs |

`npm run wrapped -- <username>` saves every Wrapped as files (`SONG=song.mp3` adds your music), and `npm test` runs the tests.

</details>

## Credits

Made by [xAryes](https://github.com/xAryes), [@chainhera](https://x.com/chainhera) on X.

**Licence:** use it, change it and share it, including at work. You may not sell it, or sell a service that is mostly this. It is the [MIT licence with the Commons Clause](LICENSE).

The photos on the made-up cards are objects from the [Cleveland Museum of Art](https://www.clevelandart.org/open-access) (CC0), redrawn as small marks. The 3D film learned from [Building Ziggy card](https://zackon-blog.pages.dev/posts/building-ziggy-card/) and [this piece on diffraction gratings](https://everdrone.pages.dev/blog/diffraction-grating-octane). Not affiliated with GitHub, Anthropic or OpenAI.

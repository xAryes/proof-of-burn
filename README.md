<div align="center">

# Proof of Burn

**You worked hard all year. Show it.**

One card for your whole year, and videos of it ready to post.<br>
Your GitHub is on the front, your Claude Code and Codex are on the back.

<img src="media/film-crew.webp" width="480" alt="Cards coming through ribbed glass, then the name Proof of Burn">

[Make your card](#make-your-card) · [Make your video](#make-your-video) · [Add your AI year](#add-your-ai-year)

</div>

## Make your card

You need [Node](https://nodejs.org) 20.9 or newer. Everything runs on your own computer.

```bash
git clone https://github.com/xAryes/proof-of-burn
cd proof-of-burn
npm install && npm run build && npm start
```

Open `http://localhost:3950/<your GitHub username>`. Tilt the card with your cursor, flip it, then save a picture or a short video of it.

| | |
|---|---|
| ![Card front](media/card-front.png) | ![Card back](media/card-back.png) |

## Make your video

Twelve seconds, in 3D, with your card in the middle. Pick one and post it.

| | |
|---|---|
| <img src="media/film-crew.webp" width="400" alt="Your card among many others"><br>`--film crew` | <img src="media/film-close.webp" width="400" alt="Your card from very near"><br>`--film close` |
| <img src="media/film-wall.webp" width="400" alt="A moving wall of cards, then yours"><br>`--film wall` | <img src="media/film-deal.webp" width="400" alt="Cards piling up, yours last"><br>`--film deal` |

You need [Blender](https://www.blender.org/download/) 5, ffmpeg and Chrome.

```bash
npm start                                      # in one terminal
npm run film -- <username> --film crew --draft # in another: small and quick
npm run film -- <username> --film crew         # full quality, ready to post
```

The other people in the videos are made up. Only your card has real numbers.

<details>
<summary><b>How long it takes, your own words and music</b></summary>

<br>

- **Time.** One to two hours in full quality on an Apple M4, and the very first run can spend 20 more minutes preparing the graphics card. If it stops, run the same command again and it continues. Tested on macOS only.
- **Size.** 1080x1350 at 60 fps. `--film square` makes a square one with your card alone and no words.
- **AI numbers.** `close` shows the back of your card. [Add your AI year](#add-your-ai-year) first, then pass the full card link in quotes instead of the username.
- **Words.** They are in `render/words.json`. Change them before you render.
- **Music.** Add your own song and the second where its beat lands. It plays muffled while the card is behind the glass and opens when the card comes through. The cuts fall on 87 beats a minute. This needs [uv](https://docs.astral.sh/uv/), and the right to use the song is yours to check.

```bash
npm run film -- <username> --film crew --music song.wav --drop 49.47
```

Set `BLENDER` or `CHROME` if they are not in the usual place.

</details>

## Add your AI year

On your card page, click "Add your Claude Code and Codex year" and choose the folder it asks for. Or use the command:

```bash
npm run ai -- <username>
```

Both read the logs on your own computer and keep only totals: hours, sessions, replies, tokens, favourite model, active days and hours of the day. No prompts, code or file names. The totals are stored in your card's link, so anyone you give the link to can read them. Tokens include cached ones, which are most of the count.

## More

<details>
<summary><b>Private work, GitHub token, another year</b></summary>

<br>

- **Private work** counts if "Private contributions" is on in your GitHub profile settings.
- **A GitHub token** is optional. It makes the share of commits written with Claude show up reliably, because GitHub limits searches without one. It needs no permissions: `cp .env.example .env.local`, then put your token in `GITHUB_TOKEN`.
- **The year** is the current one, and in January still the one that just ended. `CARD_YEAR=2025 npm start` picks another.
- GitHub has no official feed for the calendar, so this reads the same page your profile shows. If GitHub changes it, the card needs an update.
- The Claude share comes from GitHub search, whose counts move a little from one hour to the next.

</details>

<details>
<summary><b>How the code is laid out</b></summary>

<br>

| Path | What |
|---|---|
| `lib/github.js` | Reads the public contribution calendar and works out the stats |
| `lib/ai.js` | Decodes the AI totals in the link, counts commits signed by Claude |
| `components/drawCard.js` | Draws both faces of the card, and a mask that says where the foil is |
| `components/cardShader.js` | Turns the mask into moving light on the site |
| `components/storyVideo.js` | The square video |
| `components/stills.js` | The pictures (`npm run stills -- <username>` saves them all) |
| `components/people.js` | The made-up people on the other cards |
| `components/readAi.js`, `bin/ai-year.mjs` | Read the Claude Code and Codex logs |
| `render/scene.py` | The 3D scene: card, foil, glass, lights |
| `render/motion.py`, `crew.py`, `shots.py` | How the cards move in each film |
| `render/words.json` | What is written in the films |

`npm test` runs the tests.

</details>

## Credits

Made by [xAryes](https://github.com/xAryes), [@chainhera](https://x.com/chainhera) on X.

**Licence:** use it, change it and share it, including at work. You may not sell it, or sell a service that is mostly this. It is the [MIT licence with the Commons Clause](LICENSE).

The photos on the made-up cards are objects from the [Cleveland Museum of Art](https://www.clevelandart.org/open-access) (CC0), redrawn by `render/people_print.py`. The 3D film learned from [Building Ziggy card](https://zackon-blog.pages.dev/posts/building-ziggy-card/) and [this piece on diffraction gratings](https://everdrone.pages.dev/blog/diffraction-grating-octane). Not affiliated with GitHub, Anthropic or OpenAI.

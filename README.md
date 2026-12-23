<div align="center">

# Proof of Burn

**You worked all year. Here is a card to show it off.**

Your GitHub year on the front, your Claude Code and Codex year on the back.<br>
It runs on your own computer, and it is free to use.

<img src="media/film-crew.webp" width="440" alt="Fourteen cards coming through ribbed glass">

[Make yours](#make-yours) · [Films](#films) · [Posters](#posters) · [Add your AI year](#add-your-ai-year)

</div>

## Make yours

You need [Node](https://nodejs.org) 20.9 or newer.

```bash
git clone https://github.com/xAryes/proof-of-burn
cd proof-of-burn
npm install && npm run build && npm start
```

Open `http://localhost:3950/<your GitHub username>`. The card tilts with your cursor, and you can save a picture or a short video of it right there.

| Front: GitHub | Back: your agents |
|---|---|
| ![Card front](media/card-front.png) | ![Card back](media/card-back.png) |

![Your card on the page](media/site-card.jpg)

## Films

Five 3D films of your card, 12 seconds each, rendered in Blender on your own machine.

| `crew` | `wall` | `deal` |
|---|---|---|
| <img src="media/film-crew.webp" width="270" alt="Cards from many people around yours"> | <img src="media/film-wall.webp" width="270" alt="A moving wall of cards"> | <img src="media/film-deal.webp" width="270" alt="Cards thrown on a pile"> |

| `close` | `solo` | no words |
|---|---|---|
| <img src="media/film-close.webp" width="270" alt="Close-ups of the back of the card"> | <img src="media/film-solo.webp" width="270" alt="One card, front and back"> | <img src="media/film.webp" width="270" alt="One card coming through the glass, square"> |

```bash
npm start                                      # in one terminal
npm run film -- <username> --film crew --draft # in another: small and quick
npm run film -- <username> --film crew         # full quality
```

<details>
<summary><b>What you need, how long it takes, your own words and music</b></summary>

<br>

You need [Blender](https://www.blender.org/download/) 5, ffmpeg and Chrome. Tested on macOS only. Set `BLENDER` or `CHROME` if they are not in the usual place.

- **Time.** One to two hours in full quality on an Apple M4, and the very first run can spend 20 more minutes preparing the graphics card. If it stops, run the same command again and it continues.
- **Size.** 1080x1350 at 60 fps. Leave `--film` out for the square one without words.
- **AI numbers.** `close` and `solo` show the back of your card. [Add your AI year](#add-your-ai-year) first, then pass the full card link in quotes instead of the username.
- **Words.** They are in `render/words.json`. Change them before you render.
- **Music.** Add your own song and the second where its beat lands. It plays muffled while the card is behind the glass and opens when the card comes through. The cuts fall on 87 beats a minute. This needs [uv](https://docs.astral.sh/uv/), and the right to use the song is yours to check.

```bash
npm run film -- <username> --film crew --music song.wav --drop 49.47
```

There are also four lighter films, drawn in the browser instead of Blender: `wheel`, `wall`, `deal` and `closeups`. They take one to three minutes each.

```bash
npm run films -- <username>            # all four, or add: film wheel
```

</details>

## Posters

39 pictures of your card, 2160x2700, ready to post.

| | | | |
|---|---|---|---|
| ![Flex your code](media/poster-words-code.jpg) | ![Flex your late nights](media/poster-words-nights.jpg) | ![Flex your tokens](media/poster-words-tokens.jpg) | ![Flex your whole year](media/poster-words-year.jpg) |
| ![The GitHub mark, filled with cards](media/poster-cards-mark.jpg) | ![A pile of cards on blue](media/poster-people-pile.jpg) | ![The black side over coloured light](media/poster-glass-holo-card.jpg) | ![A wall of cards](media/poster-cards-wall.jpg) |
| ![The card under a glass lens](media/poster-glass-lens.jpg) | ![Two cards on blue, up close](media/poster-cards-close-blue.jpg) | ![The card, half of it behind ribbed glass](media/poster-glass-half.jpg) | ![The bill for a year of tokens](media/poster-receipt.jpg) |
| ![A wall of cards behind glass](media/poster-people-glass.jpg) | ![One dot per million tokens, drawing the GitHub mark](media/poster-dots.jpg) | ![The hours of the day as a dial](media/poster-dial.jpg) | ![Cards in a fan](media/poster-cards-fan.jpg) |

```bash
npm run posters -- <username>          # saved in posters/
npm run stills -- <username>           # both sides, square and wide, saved in stills/
```

Both need Chrome and the site running. Eleven posters use your AI year, so pass the full card link in quotes to get them all.

The other people on the cards are made up. Only your card has real numbers.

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
| `components/stills.js`, `posters.js`, `series.js`, `more.js` | The still pictures and the posters |
| `components/films.js`, `people.js` | The lighter films, and the made-up people on the other cards |
| `components/readAi.js`, `bin/ai-year.mjs` | Read the Claude Code and Codex logs |
| `render/scene.py` | The 3D scene: card, foil, glass, lights |
| `render/motion.py`, `crew.py`, `shots.py` | How the cards move in each film |
| `render/words.json` | What is written in the films |

`npm test` runs the tests.

</details>

## Credits

Made by [xAryes](https://github.com/xAryes), [@chainhera](https://x.com/chainhera) on X. If you make a card, tag me, I'd like to see it.

**Licence:** use it, change it and share it, including at work. You may not sell it, or sell a service that is mostly this. It is the [MIT licence with the Commons Clause](LICENSE).

The photos on the made-up cards are objects from the [Cleveland Museum of Art](https://www.clevelandart.org/open-access) (CC0), redrawn by `render/people_print.py`. The 3D film learned from [Building Ziggy card](https://zackon-blog.pages.dev/posts/building-ziggy-card/) and [this piece on diffraction gratings](https://everdrone.pages.dev/blog/diffraction-grating-octane). Not affiliated with GitHub, Anthropic or OpenAI.

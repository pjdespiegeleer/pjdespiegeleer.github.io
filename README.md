# 🎄 Wheel of Fortune — Christmas Edition

A static browser game (HTML/CSS/JS, no build step, no server needed).

## Set up the puzzle
Open `config.js` and change `sentence` (and optionally `title`, `category`,
`defaultTeams`, `questionsFile`, `awards`, `spinCost`, `vowelCost`, `vowelWheel`, `guessCost`, `spinSeconds`, `gameMode`,
`solveReward`, `questionPrices`).
Save and refresh the page.

You can also type a phrase on the start screen (field **Phrase**, hidden by
default so the audience can't read it; tick **show** to check it). If filled
in, it overrides the phrase from `config.js` for that game.

## Play
1. Open `index.html` in a browser (double-click works) or host it (see below).
2. Start screen: choose the number of teams (default 2), their names and the
   **game mode** (see below) → **Start game**.
3. Ask a team a question. If correct, click **+€100 / +€200 / +€300** under that
   team depending on the difficulty. A mistake? Click **✕** next to the award in
   *Recent awards* (or **↶ Undo last**).
4. The active team (highlighted; click a team to select it) may then:
   - **SPIN** (€200, or press the space bar) — as often as they can afford.
     Every occurrence of the consonant is revealed and that letter is removed
     from the wheel, so it can't come up again.
   - **Buy vowel** (`vowelCost`, or press `V`, or click SPIN on the small vowel
     wheel) — spins the **vowel wheel** (A/E/I/O/U); the vowel it lands on is
     revealed and removed from that wheel. Prefer letting teams choose their
     vowel? Set `vowelWheel: false` in `config.js` to get a pick-a-vowel pop-up
     instead (the vowel wheel is then hidden).
   - **Guess the phrase** (`guessCost`, €500, paid for every guess, right or
     wrong; cancelling is free) — type the phrase; leading/trailing spaces, double
     spaces, case, accents and punctuation are ignored.
5. Every revealed letter earns the team €100 per occurrence (e.g. 3× E = €300),
   for both spun consonants and bought vowels.
6. **Next team** (or `N`) passes the turn.

## Game modes
Chosen on the start screen (default: `gameMode` in `config.js`); the active
mode is shown at the top of both pages.

In both modes the game only ends when the phrase is guessed (or revealed with
**Reveal solution**). When all questions are played, the game simply continues
on the wheel.

- **Mode 1** — the team that guesses the phrase wins.
- **Mode 2** — guessing the phrase earns `solveReward` (€2000) and ends the
  game: the **🏆 Final standings** appear and the richest team wins. Reopen them
  with **🏆 Standings** (wheel page or question board). Made a mistake? Click
  ✕ next to the 💬 award in *Recent awards* to hide the phrase again and continue.

## Question board
Click **❓ Question board** (or press `Q`) on the wheel page; **🎡 Wheel**
(or `W`) goes back. Money is kept per team and shown on both pages.

- 5 categories × 6 questions: two rows per price category (`questionPrices` in
  `config.js`, default €100 / €200 / €300).
- Click a tile → the question pops up. **Show answer** (or `A`/space) reveals the answer.
- Click the team that answered correctly (or press `1`, `2`, …): the money is
  awarded automatically and the tile shows the team's colour.
  **✖ Nobody** (or `0`) marks the question as played; **Close** (Esc) leaves it open.
- Undoing a question award (✕ / **↶ Undo last** on the wheel page, marked ❓) puts
  the question back on the board.

### Editing the questions
Edit `questions.yaml` (category `name` + a list of `question`/`answer`).
The order sets the price: questions 1–2 = 1st `questionPrices` value, 3–4 = 2nd, 5–6 = 3rd.

Want a different question set (e.g. one per party)? Put another YAML file next
to `index.html` (or in a subfolder) and point `questionsFile` in `config.js` to
it, e.g. `questionsFile: "questions/kerst2026.yaml"`.

- **Hosted (GitHub Pages / any web server):** the `questionsFile` is loaded automatically.
- **Opened by double-click (file://):** browsers block reading local files, so
  click **📂 Load questions.yaml…** (shows your `questionsFile` name) on the
  start screen once. The browser remembers it; load it again after changing the
  file or after switching `questionsFile`.

The questions are copied into the game when you press **Start game** or
**↺ Reset board**.

### Hints
Add `hint:` to any question. A **💡 Show hint** button (key `H`) appears in
the question and reveals the hint only when you click it. Using the hint lowers
the reward for that question by `hintPenalty` (default € 100, never below € 0):

```yaml
      - question: In welke Vlaamse stad woonde de vriendengroep uit W817?
        hint: Denk aan 't Stad
        answer: Antwerpen
```

### Picture questions
Add `image:` with the path to a picture file in this folder (relative to
`index.html`), e.g. put the file in `images/`:

```yaml
      - question: What is this plant?
        image: images/example-mistletoe.svg
        answer: Mistletoe
```

The picture appears under the question; click it (or tap) to show it full
screen, click again or press `Esc` to close. JPG, PNG, GIF, WEBP and SVG all
work. If the file is missing, the question shows a warning with the path.
Pictures can be combined with `spotify`/`audio`.

### Music questions
Add a song to any question; it plays through a **hidden** player, so the title
and artist are never shown on screen:

```yaml
      - question: 🎵 Name this song and the artist!
        spotify: https://open.spotify.com/track/0bYg9bo50gSsH3LtXe2SQn   # Spotify → Share → Copy Song Link
        start: 30          # optional: start at second 30
        end: 45            # optional: stop at second 45
        answer: All I Want for Christmas Is You — Mariah Carey
```

The question shows **▶ Play / ⏸ Pause** and **⏮ Restart** (keyboard: `P`).
The music stops when the question is closed or answered, or at `end`
(press Play to hear the fragment again from `start`).

- **Spotify** needs internet. Log in to Spotify (open.spotify.com) in the same
  browser before the quiz, otherwise Spotify only plays a 30-second preview.
- **Own file:** use `audio: music/song.mp3` instead (path relative to `index.html`).
  Works offline. Don't upload copyrighted MP3s to a public GitHub repo; keep
  them on the presenting laptop.

Extra controls:
- **Reveal solution** shows the whole sentence (nobody wins).
- **↺ Reset board** hides all letters, refills the wheel, makes all questions available again and sets all money to €0, keeping the teams.
- **⌂ New game** returns to the start screen.

The game auto-saves in the browser, so a page refresh does not lose progress
(use **Continue saved game** on the start screen), including a custom phrase.

## Host on GitHub Pages
1. Create a repository and upload all files of this folder (at the root).
2. Repository **Settings → Pages** → Source: *Deploy from a branch*,
   branch `main`, folder `/ (root)`.
3. The game is available at `https://<user>.github.io/<repo>/`.

> Note: on a public site anyone can read the answer in `config.js` and `questions.yaml`.

`lib/js-yaml.min.js` is the [js-yaml](https://github.com/nodeca/js-yaml) library (MIT license, see `lib/js-yaml.LICENSE`), included so no internet connection is needed.

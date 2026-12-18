(() => {
  "use strict";

  // ---------- Configuration ----------
  const CFG = Object.assign({
    title: "Wheel of Fortune",
    sentence: "Merry Christmas",
    category: "",
    defaultTeams: ["Team 1", "Team 2"],
    maxTeams: 8,
    awards: [100, 200, 300],
    spinCost: 200,
    vowelCost: 700,
    guessCost: 500,
    letterReward: 100,
    spinSeconds: 5,
    questionsFile: "questions.yaml",
    questionPrices: [100, 200, 300],
    hintPenalty: 100,
    gameMode: 1,
    solveReward: 2000,
    maxCategories: 5
  }, window.GAME_CONFIG || {});

  const VOWELS = ["A", "E", "I", "O", "U"];
  const CONSONANTS = "BCDFGHJKLMNPQRSTVWXYZ".split("");
  const STORAGE_KEY = "wof-christmas-state";
  const STATE_VERSION = 2;
  const QUESTIONS_CACHE_KEY = "wof-christmas-questions";
  const TEAM_COLORS = ["#e74c3c", "#3498db", "#f1c40f", "#9b59b6", "#1abc9c", "#e67e22", "#ecf0f1", "#ff69b4"];
  const SEGMENT_COLORS = ["#c0392b", "#1e8449", "#d4ac0d", "#1f618d", "#a93226", "#117a65", "#b9770e", "#6c3483"];
  const VOWEL_COLORS = ["#8e44ad", "#16a085", "#d35400", "#2471a3", "#c0392b"];
  const USE_VOWEL_WHEEL = CFG.vowelWheel !== false;
  const SPIN_COST = Number(CFG.spinCost) || 0;
  const VOWEL_COST = Number(CFG.vowelCost) || 0;
  const GUESS_COST = Math.max(0, Number(CFG.guessCost) || 0);
  const LETTER_REWARD = Number(CFG.letterReward) || 0;
  const SOLVE_REWARD = Number(CFG.solveReward) || 0;
  const HINT_PENALTY = Math.max(0, Number(CFG.hintPenalty) || 0);
  const DEFAULT_MODE = Number(CFG.gameMode) === 2 ? 2 : 1;

  // Strip accents so é/ë/è count as E, etc.
  const norm = (c) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const isLetter = (c) => /^[A-Z]$/.test(norm(c));
  // Phrase comparison: trim, collapse whitespace, ignore case, accents and punctuation.
  const normPhrase = (s) => norm(String(s)).replace(/[^A-Z0-9\s]/g, "").replace(/\s+/g, " ").trim();

  const cleanPhrase = (s) => String(s || "").trim().replace(/\s+/g, " ");
  const CONFIG_SENTENCE = cleanPhrase(CFG.sentence);
  // The active phrase: from config.js, unless overridden on the start screen.
  let SENTENCE = CONFIG_SENTENCE;
  let SENTENCE_LETTERS = new Set();
  function setSentence(s) {
    SENTENCE = cleanPhrase(s);
    SENTENCE_LETTERS = new Set([...SENTENCE].filter(isLetter).map(norm));
  }
  setSentence(CONFIG_SENTENCE);
  const money = (n) => "€ " + Number(n).toLocaleString("nl-BE");

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const el = {
    startScreen: $("start-screen"), gameScreen: $("game-screen"),
    startTitle: $("start-title"), gameTitle: $("game-title"),
    teamCount: $("team-count"), teamInputs: $("team-inputs"), configInfo: $("config-info"),
    phraseInput: $("phrase-input"), phraseShow: $("phrase-show"),
    btnStart: $("btn-start"), btnContinue: $("btn-continue"),
    btnResetBoard: $("btn-reset-board"), btnNewGame: $("btn-new-game"),
    category: $("category"), board: $("board"), wheel: $("wheel"), btnSpin: $("btn-spin"),
    message: $("message"), teams: $("teams"), btnNextTeam: $("btn-next-team"),
    btnVowel: $("btn-vowel"), btnGuess: $("btn-guess"),
    history: $("history"), btnUndo: $("btn-undo"),
    letters: $("letters"), btnSolve: $("btn-solve"),
    vowelModal: $("vowel-modal"), vowelButtons: $("vowel-buttons"), vowelPrompt: $("vowel-prompt"), btnVowelCancel: $("btn-vowel-cancel"),
    guessModal: $("guess-modal"), guessPrompt: $("guess-prompt"), guessInput: $("guess-input"),
    btnGuessOk: $("btn-guess-ok"), btnGuessCancel: $("btn-guess-cancel"),
    questionsInfo: $("questions-info"), btnLoadQuestions: $("btn-load-questions"), questionsFile: $("questions-file"),
    btnToQuestions: $("btn-to-questions"), btnToWheel: $("btn-to-wheel"),
    questionsScreen: $("questions-screen"), questionsTitle: $("questions-title"),
    qbTeams: $("qb-teams"), qbMessage: $("qb-message"), qboard: $("qboard"),
    questionModal: $("question-modal"), qMeta: $("q-meta"), qText: $("q-text"), qAnswer: $("q-answer"),
    qImage: $("q-image"), qHint: $("q-hint"), btnShowHint: $("btn-show-hint"), qImageError: $("q-image-error"), imageZoom: $("image-zoom"), imageZoomImg: $("image-zoom-img"),
    qMusic: $("q-music"), btnMusicPlay: $("btn-music-play"), btnMusicRestart: $("btn-music-restart"),
    qMusicStatus: $("q-music-status"), musicAudio: $("music-audio"), spotifyEmbed: $("spotify-embed"),
    btnShowAnswer: $("btn-show-answer"), qTeams: $("q-teams"), btnQClose: $("btn-q-close"), btnQNobody: $("btn-q-nobody"),
    endModal: $("end-modal"), endWinner: $("end-winner"), endRanking: $("end-ranking"), endPhrase: $("end-phrase"),
    btnEndClose: $("btn-end-close"), btnStandings: $("btn-standings"), btnStandingsWheel: $("btn-standings-wheel"), vowelWheel: $("vowel-wheel"), btnSpinVowel: $("btn-spin-vowel"),
    vowelWheelBox: $("vowel-wheel-box"), vowelWheelLabel: $("vowel-wheel-label"), mode2Text: $("mode2-text"),
    snow: $("snow"), confetti: $("confetti")
  };

  // ---------- State ----------
  // { v, sentence, teams:[{name,money}], active, used:[letters], solved, winner, log:[{team,amount}] }
  let state = null;
  let spinning = false;
  let rotation = 0;
  let vowelRotation = 0;

  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return s && s.v === STATE_VERSION && typeof s.sentence === "string" && s.sentence && Array.isArray(s.teams)
        ? Object.assign({ qdata: null, qboard: {}, mode: 1 }, s) : null;
    } catch (e) { return null; }
  };
  const clearSaved = () => { try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ } };

  const wheelLetters = () => CONSONANTS.filter((c) => !state.used.includes(c));
  const vowelsLeft = () => VOWELS.filter((v) => !state.used.includes(v));
  const activeTeam = () => state.teams[state.active];
  const modalOpen = () => !el.vowelModal.classList.contains("hidden") || !el.guessModal.classList.contains("hidden") ||
    !el.questionModal.classList.contains("hidden") || !el.endModal.classList.contains("hidden");
  const isMode2 = () => state && state.mode === 2;

  // ---------- Sound (tiny WebAudio beeps, no files needed) ----------
  let audioCtx = null;
  function tone(freq, dur = 0.15, type = "sine", when = 0, vol = 0.15) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime + when;
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* audio not available */ }
  }
  const sndGood = (n = 1) => { for (let i = 0; i < Math.min(n, 8); i++) tone(880 + i * 60, 0.2, "triangle", i * 0.12); };
  const sndBad = () => { tone(180, 0.4, "sawtooth", 0, 0.12); tone(140, 0.5, "sawtooth", 0.25, 0.12); };
  const sndCash = () => { tone(1500, 0.08, "square", 0, 0.06); tone(2000, 0.15, "square", 0.08, 0.06); };
  const sndWin = () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", i * 0.15, 0.18));

  // ============================================================
  //  START SCREEN
  // ============================================================
  function initStartScreen() {
    document.title = CFG.title;
    el.startTitle.textContent = CFG.title;
    el.gameTitle.textContent = CFG.title;

    el.teamCount.innerHTML = "";
    for (let i = 1; i <= Math.max(1, CFG.maxTeams); i++) el.teamCount.add(new Option(String(i), String(i)));
    el.teamCount.value = String(Math.min(Math.max(1, CFG.defaultTeams.length || 2), CFG.maxTeams));
    el.teamCount.addEventListener("change", renderTeamInputs);
    renderTeamInputs();

    el.mode2Text.textContent = `2 · Game ends when the phrase is guessed (+${money(SOLVE_REWARD)}), richest team wins`;
    const modeRadio = document.querySelector(`input[name="game-mode"][value="${DEFAULT_MODE}"]`);
    if (modeRadio) modeRadio.checked = true;

    el.phraseInput.addEventListener("input", updatePhraseInfo);
    el.phraseShow.addEventListener("change", () => { el.phraseInput.type = el.phraseShow.checked ? "text" : "password"; });
    updatePhraseInfo();
    el.btnContinue.classList.toggle("hidden", !load());
    el.btnLoadQuestions.addEventListener("click", () => el.questionsFile.click());
    el.questionsFile.addEventListener("change", loadQuestionsFromFile);
    loadQuestionsAuto();
  }

  // ---------- Questions (YAML) ----------
  // { categories: [{ name, questions: [{ question, answer, value }] }] }
  let QDATA = null;
  let QSOURCE = "";
  // Prize per row: each price category covers two rows (1-2, 3-4, 5-6).
  // (A legacy "questionValues" list with one value per row is still accepted.)
  const QVALUES = (Array.isArray(CFG.questionValues) && CFG.questionValues.length
    ? CFG.questionValues
    : (CFG.questionPrices || [100, 200, 300]).flatMap((p) => [p, p])).map(Number);

  function parseQuestions(text) {
    if (!window.jsyaml) throw new Error("YAML library (lib/js-yaml.min.js) is missing");
    const doc = window.jsyaml.load(text);
    const cats = doc && Array.isArray(doc.categories) ? doc.categories : null;
    if (!cats || cats.length === 0) throw new Error('no "categories" list found');
    return {
      categories: cats.slice(0, CFG.maxCategories).map((c, ci) => ({
        name: String((c && c.name) ?? `Category ${ci + 1}`),
        questions: (Array.isArray(c && c.questions) ? c.questions : []).slice(0, QVALUES.length).map((q, qi) => ({
          question: String((q && q.question) ?? ""),
          answer: String((q && q.answer) ?? ""),
          spotify: q && q.spotify ? String(q.spotify).trim() : "",
          audio: q && q.audio ? String(q.audio).trim() : "",
          image: q && q.image ? String(q.image).trim() : "",
          hint: q && q.hint != null ? String(q.hint).trim() : "",
          start: Math.max(0, Number(q && q.start) || 0),
          end: Math.max(0, Number(q && q.end) || 0),
          value: QVALUES[qi]
        }))
      }))
    };
  }

  function setQuestions(text, source) {
    QDATA = parseQuestions(text);
    QSOURCE = source;
    try { localStorage.setItem(QUESTIONS_CACHE_KEY, JSON.stringify({ name: fileName(source), text })); } catch (e) { /* ignore */ }
    updateQuestionsInfo();
  }

  const fileName = (path) => String(path || "").split(/[\\/]/).pop().toLowerCase();

  // Last loaded questions; only used when it belongs to the file set in config.js.
  function cachedQuestions() {
    let raw = null;
    try { raw = localStorage.getItem(QUESTIONS_CACHE_KEY); } catch (e) { /* ignore */ }
    if (!raw) return null;
    let entry;
    try { entry = JSON.parse(raw); } catch (e) { entry = null; }
    if (!entry || typeof entry.text !== "string") entry = { name: "questions.yaml", text: raw }; // older cache format
    return entry.name === fileName(CFG.questionsFile) ? entry.text : null;
  }

  async function loadQuestionsAuto() {
    const label = `📂 Load ${fileName(CFG.questionsFile) || "questions file"}…`;
    el.btnLoadQuestions.textContent = label;
    let text = null, missing = false;
    try {
      const res = await fetch(CFG.questionsFile + "?t=" + Date.now(), { cache: "no-store" });
      if (res.ok) text = await res.text();
      else missing = location.protocol.startsWith("http") && res.status === 404;
    } catch (e) {
      // Opened as a local file (file://): browsers block fetch. Fall back to the last loaded copy.
    }
    if (text !== null) {
      try { setQuestions(text, CFG.questionsFile); } catch (e) { showQuestionsError(e); }
      return;
    }
    const cached = cachedQuestions();
    if (cached) {
      try {
        QDATA = parseQuestions(cached);
        QSOURCE = `saved copy of ${fileName(CFG.questionsFile)} — reload the file if you changed it`;
        updateQuestionsInfo();
        return;
      } catch (e) { /* ignore */ }
    }
    updateQuestionsInfo(missing);
  }

  function loadQuestionsFromFile() {
    const file = el.questionsFile.files[0];
    el.questionsFile.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        setQuestions(String(reader.result), file.name);
        if (state && el.questionsScreen.classList.contains("active")) {
          state.qdata = QDATA; state.qboard = {}; save(); renderQuestionBoard();
        }
      } catch (e) { showQuestionsError(e); }
    };
    reader.readAsText(file);
  }

  function showQuestionsError(e) {
    el.questionsInfo.textContent = "⚠ Error in questions file: " + (e && e.message ? e.message : e);
    el.questionsInfo.classList.add("warn");
    alert("Could not read the questions file:\n\n" + (e && e.message ? e.message : e));
  }

  function updateQuestionsInfo(missing = false) {
    el.questionsInfo.classList.toggle("warn", !QDATA);
    if (QDATA) {
      const n = QDATA.categories.reduce((s, c) => s + c.questions.length, 0);
      el.questionsInfo.textContent = `Question board: ${QDATA.categories.length} categories, ${n} questions (from ${QSOURCE}).`;
    } else if (missing) {
      el.questionsInfo.textContent = `⚠ ${CFG.questionsFile} was not found — check questionsFile in config.js.`;
    } else {
      el.questionsInfo.textContent = `⚠ ${CFG.questionsFile} could not be loaded automatically (the browser blocks this ` +
        "when the game is opened as a local file). Click the button below to load it.";
    }
  }

  const chosenPhrase = () => cleanPhrase(el.phraseInput.value) || CONFIG_SENTENCE;

  function updatePhraseInfo() {
    const phrase = chosenPhrase();
    const source = cleanPhrase(el.phraseInput.value) ? "custom phrase" : "config.js";
    const letterCount = [...phrase].filter(isLetter).length;
    el.configInfo.textContent = letterCount
      ? `Puzzle from ${source}: ${letterCount} letters, ${phrase.split(" ").length} words. ` +
        `Spin costs ${money(SPIN_COST)}, a vowel costs ${money(VOWEL_COST)}, guessing the phrase costs ${money(GUESS_COST)}.`
      : "⚠ No phrase set — type one above or edit config.js!";
    el.btnStart.disabled = letterCount === 0;
  }

  function renderTeamInputs() {
    const n = parseInt(el.teamCount.value, 10);
    const existing = [...el.teamInputs.querySelectorAll("input")].map((i) => i.value);
    el.teamInputs.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const label = document.createElement("label");
      const dot = document.createElement("span");
      dot.className = "team-dot";
      dot.style.background = TEAM_COLORS[i % TEAM_COLORS.length];
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 30;
      input.value = existing[i] ?? CFG.defaultTeams[i] ?? `Team ${i + 1}`;
      input.placeholder = `Team ${i + 1}`;
      label.append(dot, input);
      el.teamInputs.append(label);
    }
  }

  function startNewGame() {
    const names = [...el.teamInputs.querySelectorAll("input")].map((inp, i) => inp.value.trim() || `Team ${i + 1}`);
    setSentence(chosenPhrase());
    const modeInput = document.querySelector('input[name="game-mode"]:checked');
    state = {
      v: STATE_VERSION, sentence: SENTENCE, mode: modeInput && modeInput.value === "2" ? 2 : 1,
      teams: names.map((name) => ({ name, money: 0 })),
      active: 0, used: [], letterTeams: {}, solved: false, winner: null, log: [],
      qdata: QDATA, qboard: {}
    };
    save();
    showGame();
  }

  // ============================================================
  //  GAME SCREEN
  // ============================================================
  function showGame() {
    el.startScreen.classList.remove("active");
    el.questionsScreen.classList.remove("active");
    el.gameScreen.classList.add("active");
    el.category.textContent = CFG.category || "";
    rotation = 0;
    resetWheelRotation();
    el.vowelWheelBox.classList.toggle("hidden", !USE_VOWEL_WHEEL);
    buildBoard();
    renderAll();
    renderModeBadge();
    if (state.solved) announceWinner(false);
    else setMessage(`Ask ${activeTeam().name} a question!`);
  }

  function renderModeBadge() {
    const text = isMode2()
      ? `Mode 2 · ends when the phrase is guessed (+${money(SOLVE_REWARD)}) · richest team wins`
      : "Mode 1 · ends when the phrase is guessed";
    document.querySelectorAll(".mode-badge").forEach((b) => (b.textContent = text));
  }

  function showStart() {
    el.gameScreen.classList.remove("active");
    el.questionsScreen.classList.remove("active");
    el.startScreen.classList.add("active");
    el.btnContinue.classList.toggle("hidden", !load());
  }

  // ---------- Navigation between wheel and question board ----------
  function goToQuestions() {
    if (!state || spinning || modalOpen()) return;
    el.gameScreen.classList.remove("active");
    el.questionsScreen.classList.add("active");
    el.qbMessage.textContent = state.solved
      ? (isMode2() ? "The game is over — see the 🏆 standings!" : "The game is over!")
      : allQuestionsPlayed() ? "All questions are played — go to the wheel 🎡: the game continues until the phrase is guessed!" : "Pick a category and an amount!";
    el.qbMessage.className = "qb-message";
    renderQuestionBoard();
  }

  function goToWheel() {
    if (!state || modalOpen()) return;
    el.questionsScreen.classList.remove("active");
    el.gameScreen.classList.add("active");
    sizeBoard();
    renderAll();
  }

  // ============================================================
  //  QUESTION BOARD
  // ============================================================
  const qKey = (c, r) => `${c}-${r}`;

  function renderQuestionBoard() {
    el.questionsTitle.textContent = "❓ Question board";
    el.btnStandings.classList.toggle("hidden", !(isMode2() && state.solved));
    renderQbTeams();
    el.qboard.innerHTML = "";
    const data = state.qdata;
    if (!data || !data.categories.length) {
      const p = document.createElement("div");
      p.className = "qb-empty";
      p.textContent = `No questions loaded. Load ${CFG.questionsFile} to fill the board.`;
      const b = document.createElement("button");
      b.className = "btn btn-primary";
      b.textContent = el.btnLoadQuestions.textContent;
      b.addEventListener("click", () => el.questionsFile.click());
      p.append(document.createElement("br"), b);
      el.qboard.append(p);
      return;
    }
    el.qboard.style.gridTemplateColumns = `repeat(${data.categories.length}, minmax(0, 1fr))`;
    data.categories.forEach((cat) => {
      const h = document.createElement("div");
      h.className = "qb-header";
      h.textContent = cat.name;
      el.qboard.append(h);
    });
    for (let r = 0; r < QVALUES.length; r++) {
      data.categories.forEach((cat, c) => {
        const q = cat.questions[r];
        const tile = document.createElement("button");
        tile.className = "qb-tile";
        if (!q || !q.question) {
          tile.classList.add("empty");
          tile.disabled = true;
          el.qboard.append(tile);
          return;
        }
        const result = state.qboard[qKey(c, r)];
        if (result === undefined) {
          tile.textContent = money(q.value);
        } else {
          tile.classList.add("played");
          if (result >= 0 && state.teams[result]) {
            tile.style.setProperty("--team-color", TEAM_COLORS[result % TEAM_COLORS.length]);
            tile.classList.add("won");
            tile.textContent = state.teams[result].name;
          } else {
            tile.textContent = "✖";
          }
        }
        tile.title = `${cat.name} — ${money(q.value)}`;
        tile.addEventListener("click", () => openQuestion(c, r));
        el.qboard.append(tile);
      });
    }
  }

  function renderQbTeams() {
    el.qbTeams.innerHTML = "";
    state.teams.forEach((t, i) => {
      const d = document.createElement("div");
      d.className = "qb-team";
      d.style.setProperty("--team-color", TEAM_COLORS[i % TEAM_COLORS.length]);
      const name = document.createElement("span");
      name.textContent = t.name;
      const m = document.createElement("strong");
      m.textContent = money(t.money);
      d.append(name, m);
      el.qbTeams.append(d);
    });
  }

  // ---------- Music questions (hidden players: title/artist never shown) ----------
  const music = { kind: "", q: null, playing: false, started: false, api: null, apiPromise: null, spotify: null, onReady: null };

  function spotifyUri(s) {
    if (/^spotify:(track|episode):[A-Za-z0-9]+$/.test(s)) return s;
    const m = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|episode)\/([A-Za-z0-9]+)/i);
    return m ? `spotify:${m[1].toLowerCase()}:${m[2]}` : "";
  }

  function loadSpotifyApi() {
    if (music.api) return Promise.resolve(music.api);
    if (!music.apiPromise) {
      music.apiPromise = new Promise((resolve, reject) => {
        window.onSpotifyIframeApiReady = (api) => { music.api = api; resolve(api); };
        const s = document.createElement("script");
        s.src = "https://open.spotify.com/embed/iframe-api/v1";
        s.async = true;
        s.onerror = () => { music.apiPromise = null; s.remove(); reject(new Error("Could not load Spotify (no internet?)")); };
        document.head.append(s);
      });
    }
    return music.apiPromise;
  }

  async function spotifyController(uri) {
    const api = await loadSpotifyApi();
    if (music.spotify) return music.spotify;
    return new Promise((resolve) => {
      api.createController(el.spotifyEmbed, { uri, width: 300, height: 152 }, (c) => {
        c.addListener("playback_update", (e) => {
          if (!e || !e.data) return;
          music.playing = !e.data.isPaused;
          if (music.playing && music.kind === "spotify" && Date.now() - music.playAt > 1500 && pastEnd(e.data.position / 1000)) { reachedEnd(); return; }
          updateMusicUi();
        });
        c.addListener("ready", () => { const f = music.onReady; music.onReady = null; if (f) f(); });
        music.spotify = c;
        resolve(c);
      });
    });
  }

  function musicStatus(text) { el.qMusicStatus.textContent = text; }

  // "end" (seconds) is only used when it is after "start".
  function pastEnd(seconds) {
    const q = music.q;
    return !!q && q.end > q.start && seconds >= q.end;
  }

  // Stop at the end timestamp; the next Play starts again from "start".
  function reachedEnd() {
    if (music.kind === "audio") el.musicAudio.pause();
    else if (music.spotify) music.spotify.pause();
    music.playing = false; music.started = false;
    updateMusicUi();
    musicStatus("⏹ End of fragment — press Play to hear it again.");
  }

  function updateMusicUi() {
    el.btnMusicPlay.textContent = music.playing ? "⏸ Pause" : "▶ Play";
    el.qMusic.classList.toggle("playing", music.playing);
    if (music.playing) musicStatus("");
  }

  function prepareMusic(q) {
    stopMusic();
    music.q = q; music.started = false; music.playing = false;
    music.kind = q.spotify ? "spotify" : q.audio ? "audio" : "";
    el.qMusic.classList.toggle("hidden", !music.kind);
    musicStatus("");
    updateMusicUi();
    if (music.kind === "spotify") {
      if (!spotifyUri(q.spotify)) musicStatus("⚠ Not a valid Spotify track link in questions.yaml.");
      else loadSpotifyApi().catch((e) => musicStatus("⚠ " + e.message));
    } else if (music.kind === "audio") {
      el.musicAudio.src = q.audio;
      el.musicAudio.load();
    }
  }

  async function playMusicFromStart() {
    const q = music.q;
    music.started = true;
    music.playAt = Date.now(); // Spotify may briefly report the old position after a restart
    if (music.kind === "audio") {
      try {
        el.musicAudio.currentTime = q.start;
        await el.musicAudio.play();
      } catch (e) { musicStatus("⚠ Could not play the audio file — check the path in questions.yaml."); }
      return;
    }
    const uri = spotifyUri(q.spotify);
    if (!uri) return;
    musicStatus("Loading…");
    try {
      const c = await spotifyController(uri);
      if (music.q !== q) return;
      music.onReady = () => { if (music.q === q) c.play(); };
      c.loadUri(uri, false, q.start);
    } catch (e) { musicStatus("⚠ " + e.message); }
  }

  function toggleMusic() {
    if (!music.kind) return;
    if (!music.started) { playMusicFromStart(); return; }
    if (music.kind === "audio") {
      if (el.musicAudio.paused) el.musicAudio.play().catch(() => {}); else el.musicAudio.pause();
    } else if (music.spotify) {
      if (music.playing) music.spotify.pause(); else music.spotify.resume();
    }
  }

  function restartMusic() { if (music.kind) playMusicFromStart(); }

  function stopMusic() {
    music.onReady = null;
    if (!el.musicAudio.paused) el.musicAudio.pause();
    if (music.spotify && music.playing) music.spotify.pause();
    music.playing = false; music.started = false;
    updateMusicUi();
  }

  let openQ = null; // { c, r }

  function openQuestion(c, r) {
    if (modalOpen()) return;
    if (state.solved) {
      el.qbMessage.textContent = "The game is over — the phrase has been guessed. Start a new game or reset the board.";
      el.qbMessage.className = "qb-message";
      return;
    }
    const cat = state.qdata.categories[c];
    const q = cat.questions[r];
    if (state.qboard[qKey(c, r)] !== undefined &&
        !confirm("This question was already played. Open it again?\n(Use \"Undo\" on the wheel page to revert money.)")) return;
    openQ = { c, r, hintUsed: false };
    el.qText.textContent = q.question;
    if (q.image) {
      el.qImage.onerror = () => { el.qImage.classList.add("hidden"); el.qImageError.textContent = `⚠ Image not found: ${q.image}`; el.qImageError.classList.remove("hidden"); };
      el.qImage.src = q.image;
      el.qImage.classList.remove("hidden");
    } else {
      el.qImage.removeAttribute("src");
      el.qImage.classList.add("hidden");
    }
    el.qImageError.classList.add("hidden");
    el.qHint.textContent = q.hint ? "💡 " + q.hint : "";
    el.qHint.classList.add("hidden");
    el.btnShowHint.classList.toggle("hidden", !q.hint);
    el.btnShowHint.textContent = HINT_PENALTY ? `💡 Show hint (−${money(HINT_PENALTY)})` : "💡 Show hint";
    prepareMusic(q);
    el.qAnswer.textContent = q.answer ? "✅ " + q.answer : "(no answer in the file)";
    el.qAnswer.classList.add("hidden");
    el.btnShowAnswer.classList.remove("hidden");
    el.qTeams.innerHTML = "";
    state.teams.forEach((t, i) => {
      const b = document.createElement("button");
      b.className = "btn q-team-btn";
      b.style.setProperty("--team-color", TEAM_COLORS[i % TEAM_COLORS.length]);
      b.textContent = `✔ ${t.name}`;
      b.dataset.team = i;
      b.addEventListener("click", () => answerQuestion(i));
      el.qTeams.append(b);
    });
    updateQuestionValue();
    el.questionModal.classList.remove("hidden");
    tone(660, 0.15, "triangle");
  }

  // Reward of the open question, lowered when the hint was used.
  function openQuestionValue() {
    if (!openQ) return 0;
    const base = state.qdata.categories[openQ.c].questions[openQ.r].value;
    return openQ.hintUsed ? Math.max(0, base - HINT_PENALTY) : base;
  }

  function updateQuestionValue() {
    const cat = state.qdata.categories[openQ.c];
    const base = cat.questions[openQ.r].value;
    const value = openQuestionValue();
    el.qMeta.textContent = value !== base
      ? `${cat.name} · ${money(value)} (hint used, was ${money(base)})`
      : `${cat.name} · ${money(value)}`;
    el.qTeams.querySelectorAll(".q-team-btn").forEach((b) => {
      const t = state.teams[Number(b.dataset.team)];
      b.title = `${t.name} answered correctly: +${money(value)} (key ${Number(b.dataset.team) + 1})`;
    });
  }

  function showHint() {
    if (!openQ || el.btnShowHint.classList.contains("hidden")) return;
    el.qHint.classList.remove("hidden");
    el.btnShowHint.classList.add("hidden");
    openQ.hintUsed = true;
    updateQuestionValue();
  }

  function showAnswer() {
    el.qAnswer.classList.remove("hidden");
    el.btnShowAnswer.classList.add("hidden");
  }

  function closeQuestion() {
    stopMusic();
    el.imageZoom.classList.add("hidden");
    el.questionModal.classList.add("hidden");
    openQ = null;
  }

  // teamIdx = -1 means nobody answered correctly.
  function answerQuestion(teamIdx) {
    if (!openQ) return;
    const { c, r } = openQ;
    const key = qKey(c, r);
    const value = openQuestionValue();
    closeQuestion();
    state.qboard[key] = teamIdx;
    if (teamIdx >= 0) {
      award(teamIdx, value, key);
      el.qbMessage.textContent = `Correct! +${money(value)} for ${state.teams[teamIdx].name} 💶 — go to the wheel 🎡 to spin, or pick another question.`;
      el.qbMessage.className = "qb-message good";
    } else {
      save();
      sndBad();
      el.qbMessage.textContent = "Nobody got it right… pick another question!";
      el.qbMessage.className = "qb-message bad";
    }
    renderQuestionBoard();
    if (allQuestionsPlayed() && !state.solved) {
      el.qbMessage.textContent += " All questions are played — go to the wheel 🎡: the game continues until the phrase is guessed!";
    }
  }

  // ---------- Question board progress ----------
  const totalQuestions = () => (state.qdata ? state.qdata.categories.reduce((n, c) => n + c.questions.length, 0) : 0);
  const allQuestionsPlayed = () => {
    const total = totalQuestions();
    if (!total) return false;
    let played = 0;
    state.qdata.categories.forEach((c, ci) => c.questions.forEach((q, ri) => { if (qKey(ci, ri) in state.qboard) played++; }));
    return played >= total;
  };

  function showStandings(celebrate) {
    const ranked = state.teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.money - a.t.money);
    const top = ranked[0].t.money;
    const winners = ranked.filter((r) => r.t.money === top);
    el.endWinner.textContent = winners.length > 1
      ? `🤝 Tie between ${winners.map((w) => w.t.name).join(" & ")}!`
      : `🎉 ${winners[0].t.name} wins with ${money(top)}!`;
    el.endRanking.innerHTML = "";
    ranked.forEach(({ t, i }) => {
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "team-dot";
      dot.style.background = TEAM_COLORS[i % TEAM_COLORS.length];
      const name = document.createElement("span");
      name.className = "end-name";
      name.textContent = t.name;
      const amount = document.createElement("span");
      amount.className = "end-money";
      amount.textContent = money(t.money);
      li.append(dot, name, amount);
      el.endRanking.append(li);
    });
    const solver = state.winner !== null && state.winner !== undefined ? state.teams[state.winner] : null;
    el.endPhrase.textContent = `The phrase was: "${SENTENCE}"` + (solver ? ` — guessed by ${solver.name}.` : " — nobody guessed it.");
    el.endModal.classList.remove("hidden");
    el.btnStandings.classList.remove("hidden");
    if (celebrate) { sndWin(); confetti(); }
  }

  function closeStandings() {
    el.endModal.classList.add("hidden");
    if (el.gameScreen.classList.contains("active")) updateControls();
  }

  function renderAll() {
    drawWheel();
    renderTeams();
    renderHistory();
    renderLetters();
    updateControls();
  }

  function setMessage(text, kind = "") {
    el.message.textContent = text;
    el.message.className = "message" + (kind ? " " + kind : "");
  }

  function updateControls() {
    const team = activeTeam();
    const busy = spinning || modalOpen();
    el.btnSpin.disabled = busy || state.solved || wheelLetters().length === 0 || team.money < SPIN_COST;
    el.btnSpin.title = team.money < SPIN_COST ? `Not enough money (spin costs ${money(SPIN_COST)})` : `Spin for ${money(SPIN_COST)} (space bar)`;
    el.btnVowel.disabled = busy || state.solved || vowelsLeft().length === 0 || team.money < VOWEL_COST;
    el.btnVowel.title = team.money < VOWEL_COST ? `Not enough money (a vowel costs ${money(VOWEL_COST)})`
      : USE_VOWEL_WHEEL ? `Spin the vowel wheel for ${money(VOWEL_COST)} (V)` : `Choose a vowel for ${money(VOWEL_COST)} (V)`;
    el.btnSpinVowel.disabled = el.btnVowel.disabled;
    el.btnSpinVowel.title = el.btnVowel.title;
    el.btnGuess.disabled = busy || state.solved || team.money < GUESS_COST;
    el.btnGuess.title = team.money < GUESS_COST ? `Not enough money (guessing costs ${money(GUESS_COST)})` : `Guess the full phrase for ${money(GUESS_COST)}`;
    el.btnNextTeam.disabled = busy;
    el.btnSolve.disabled = busy || state.solved;
    el.btnStandingsWheel.classList.toggle("hidden", !(isMode2() && state.solved));
    el.btnUndo.disabled = busy || state.log.length === 0;
  }

  // ---------- Board ----------
  function buildBoard() {
    el.board.innerHTML = "";
    for (const w of SENTENCE.split(" ")) {
      const wordEl = document.createElement("div");
      wordEl.className = "word";
      for (const ch of w) {
        const tile = document.createElement("div");
        tile.className = "tile";
        const inner = document.createElement("div");
        inner.className = "tile-inner";
        const front = document.createElement("div");
        front.className = "tile-front";
        const back = document.createElement("div");
        back.className = "tile-back";
        back.textContent = ch.toUpperCase();
        inner.append(front, back);
        tile.append(inner);
        if (isLetter(ch)) {
          tile.dataset.letter = norm(ch);
          if (state.used.includes(norm(ch)) || state.solved) tile.classList.add("revealed");
          colorTile(tile, (state.letterTeams || {})[norm(ch)]);
        } else {
          tile.classList.add("punct");
        }
        wordEl.append(tile);
      }
      el.board.append(wordEl);
    }
    sizeBoard();
  }

  function sizeBoard() {
    const words = SENTENCE.split(" ");
    const longest = Math.max(1, ...words.map((w) => w.length));
    const totalLetters = SENTENCE.replace(/\s+/g, "").length;
    const width = el.board.clientWidth || window.innerWidth * 0.9;
    const byWord = (width - 40) / (longest * 1.1);
    const byTotal = Math.sqrt((width * window.innerHeight * 0.22) / Math.max(1, totalLetters * 1.6));
    const tile = Math.max(22, Math.min(72, byWord, byTotal));
    document.documentElement.style.setProperty("--tile", tile + "px");
  }

  // Border of a revealed tile shows the color of the team that found the letter.
  function colorTile(tile, teamIdx) {
    if (teamIdx === undefined || teamIdx === null) return;
    tile.style.setProperty("--team-color", TEAM_COLORS[teamIdx % TEAM_COLORS.length]);
    tile.classList.add("team-found");
  }

  function revealLetter(letter, teamIdx) {
    const tiles = [...el.board.querySelectorAll(`.tile[data-letter="${letter}"]`)];
    tiles.forEach((t, i) => setTimeout(() => {
      colorTile(t, teamIdx);
      t.classList.add("revealed", "flash");
      tone(1200, 0.08, "square", 0, 0.06);
    }, i * 350));
    return tiles.length;
  }

  const allLettersShown = () => [...SENTENCE_LETTERS].every((l) => state.used.includes(l));

  // ---------- Teams & money ----------
  function renderTeams() {
    el.teams.innerHTML = "";
    state.teams.forEach((t, i) => {
      const li = document.createElement("li");
      li.className = "team" + (i === state.active ? " active" : "");

      const top = document.createElement("div");
      top.className = "team-top";
      const dot = document.createElement("span");
      dot.className = "team-dot";
      dot.style.background = TEAM_COLORS[i % TEAM_COLORS.length];
      const name = document.createElement("span");
      name.className = "team-name";
      name.textContent = t.name;
      const amount = document.createElement("span");
      amount.className = "team-money";
      amount.textContent = money(t.money);
      top.append(dot, name, amount);

      const awards = document.createElement("div");
      awards.className = "team-awards";
      for (const a of CFG.awards) {
        const b = document.createElement("button");
        b.className = "award-btn";
        b.textContent = "+" + money(a);
        b.title = `Award ${money(a)} to ${t.name}`;
        b.addEventListener("click", (e) => { e.stopPropagation(); award(i, a); });
        awards.append(b);
      }

      li.append(top, awards);
      li.addEventListener("click", () => {
        if (spinning || modalOpen()) return;
        state.active = i; save(); renderTeams(); updateControls();
        setMessage(`${t.name}, it's your turn!`);
      });
      el.teams.append(li);
    });
  }

  function award(teamIdx, amount, questionKey) {
    if (spinning || modalOpen()) return;
    const team = state.teams[teamIdx];
    team.money += amount;
    state.log.push(questionKey ? { team: teamIdx, amount, q: questionKey } : { team: teamIdx, amount });
    state.active = teamIdx;
    save();
    sndCash();
    setMessage(`Correct! +${money(amount)} for ${team.name} 💶`, "good");
    renderTeams(); renderHistory(); updateControls();
  }

  function undoAward(logIdx) {
    if (spinning || modalOpen()) return;
    const entry = state.log[logIdx];
    if (!entry) return;
    const team = state.teams[entry.team];
    // Money may already have been spent; balance never goes below zero.
    team.money = Math.max(0, team.money - entry.amount);
    state.log.splice(logIdx, 1);
    // Reverting a question award puts the question back on the board.
    if (entry.q && state.qboard[entry.q] === entry.team) delete state.qboard[entry.q];
    // Reverting the phrase reward (mode 2) hides the phrase again.
    if (entry.solve && state.winner === entry.team) {
      state.solved = false;
      state.winner = null;
      el.btnStandings.classList.add("hidden");
      buildBoard();
      renderLetters();
    }
    save();
    setMessage(`Reverted ${money(entry.amount)} for ${team.name}.`);
    renderTeams(); renderHistory(); updateControls();
  }

  function renderHistory() {
    el.history.innerHTML = "";
    if (state.log.length === 0) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = "No awards yet";
      el.history.append(li);
      return;
    }
    state.log.slice(-6).reverse().forEach((entry, k) => {
      const idx = state.log.length - 1 - k;
      const li = document.createElement("li");
      const txt = document.createElement("span");
      txt.textContent = `+${money(entry.amount)} → ${state.teams[entry.team].name}` + (entry.q ? " ❓" : entry.solve ? " 💬" : "");
      const b = document.createElement("button");
      b.className = "score-btn";
      b.textContent = "✕";
      b.title = "Revert this award";
      b.addEventListener("click", () => undoAward(idx));
      li.append(txt, b);
      el.history.append(li);
    });
  }

  function nextTeam() {
    if (spinning || modalOpen()) return;
    state.active = (state.active + 1) % state.teams.length;
    save(); renderTeams(); updateControls();
    setMessage(`${activeTeam().name}, it's your turn!`);
  }

  // ---------- Letters overview ----------
  function renderLetters() {
    el.letters.innerHTML = "";
    for (const l of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const d = document.createElement("div");
      d.className = "letter";
      if (VOWELS.includes(l)) d.classList.add("vowel");
      if (state.used.includes(l)) {
        d.classList.add("used");
        if (SENTENCE_LETTERS.has(l)) d.classList.add("hit");
      }
      d.textContent = l;
      el.letters.append(d);
    }
  }

  // ---------- Wheels (consonants / vowels not yet drawn) ----------
  function drawWheel() {
    drawWheelOn(el.wheel, wheelLetters(), (l) => SEGMENT_COLORS[CONSONANTS.indexOf(l) % SEGMENT_COLORS.length]);
    if (USE_VOWEL_WHEEL) {
      drawWheelOn(el.vowelWheel, vowelsLeft(), (l) => VOWEL_COLORS[VOWELS.indexOf(l) % VOWEL_COLORS.length], 90);
      el.vowelWheelLabel.textContent = `Vowels · ${money(VOWEL_COST)}`;
    }
  }

  function drawWheelOn(canvas, segments, colorOf, hubRadius = 70) {
    const dpr = window.devicePixelRatio || 1;
    const size = 600;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = size / 2;
    ctx.clearRect(0, 0, size, size);

    if (segments.length === 0) {
      ctx.beginPath();
      ctx.arc(r, r, r - 2, 0, Math.PI * 2);
      ctx.fillStyle = "#555";
      ctx.fill();
    }

    const seg = (Math.PI * 2) / Math.max(1, segments.length);
    segments.forEach((label, i) => {
      const start = -Math.PI / 2 + i * seg;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 2, start, start + seg);
      ctx.closePath();
      ctx.fillStyle = colorOf(label);
      ctx.fill();
      if (segments.length > 1) {
        ctx.strokeStyle = "#f4c542";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(r, r);
      ctx.rotate(start + seg / 2);
      ctx.fillStyle = "#fff";
      ctx.font = `bold ${segments.length > 6 ? 40 : 80}px 'Segoe UI', sans-serif`;
      ctx.shadowColor = "rgba(0,0,0,.6)";
      ctx.shadowBlur = 4;
      ctx.translate(r - (segments.length > 6 ? 50 : 75), 0);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(r, r, hubRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#f4c542";
    ctx.fill();
  }

  // Spins a wheel element to a random segment; returns the chosen index, the new rotation and the duration.
  function animateSpin(wheelEl, currentRotation, count) {
    const segDeg = 360 / count;
    const idx = Math.floor(Math.random() * count);
    const angle = idx * segDeg + segDeg * (0.15 + 0.7 * Math.random());
    const current = ((currentRotation % 360) + 360) % 360;
    const delta = ((360 - angle) - current + 720) % 360;
    const newRotation = currentRotation + 360 * (5 + Math.floor(Math.random() * 3)) + delta;

    const secs = Math.max(1, Number(CFG.spinSeconds) || 5);
    wheelEl.style.transition = `transform ${secs}s cubic-bezier(0.15, 0.6, 0.1, 1)`;
    wheelEl.style.transform = `rotate(${newRotation}deg)`;
    let t = 0, gap = 0.04;
    while (t < secs - 0.3) { tone(600, 0.03, "square", t, 0.04); t += gap; gap *= 1.07; }
    return { idx, rotation: newRotation, secs };
  }

  function spin() {
    if (spinning || !state || state.solved || modalOpen()) return;
    const team = activeTeam();
    const segments = wheelLetters();
    if (segments.length === 0) { setMessage("All consonants have been drawn — buy a vowel or guess!", "bad"); return; }
    if (team.money < SPIN_COST) { setMessage(`${team.name} needs ${money(SPIN_COST)} to spin (has ${money(team.money)}).`, "bad"); sndBad(); return; }

    team.money -= SPIN_COST;
    spinning = true;
    save(); renderTeams(); updateControls();
    setMessage(`${team.name} pays ${money(SPIN_COST)} and spins… 🎡`);

    const res = animateSpin(el.wheel, rotation, segments.length);
    rotation = res.rotation;
    setTimeout(() => { spinning = false; applyLetter(segments[res.idx], team); }, res.secs * 1000 + 150);
  }

  function applyLetter(letter, team) {
    state.used.push(letter);
    const teamIdx = state.teams.indexOf(team);
    state.letterTeams = state.letterTeams || {};
    state.letterTeams[letter] = teamIdx;
    const count = revealLetter(letter, teamIdx);
    const earned = count * LETTER_REWARD;
    team.money += earned;
    const left = ` ${team.name} now has ${money(team.money)}.`;
    if (count > 0) {
      setMessage(`${count}× "${letter}"! +${money(earned)} 🎉${left}`, "good");
      sndGood(count);
    } else {
      setMessage(`No "${letter}" in the puzzle… 😢${left}`, "bad");
      sndBad();
    }
    save();
    // The drawn letter disappears from the wheel; give the new layout a moment after the reveal.
    setTimeout(() => { if (state) { resetWheelRotation(); drawWheel(); } }, 1200);
    renderTeams(); renderLetters(); updateControls();
    if (allLettersShown()) setTimeout(() => finish(null), 350 * count + 400);
  }

  function resetWheelRotation() {
    rotation = 0;
    vowelRotation = 0;
    for (const w of [el.wheel, el.vowelWheel]) {
      w.style.transition = "none";
      w.style.transform = "rotate(0deg)";
    }
  }

  // ---------- Buy a vowel ----------
  function buyVowelAction() {
    if (USE_VOWEL_WHEEL) spinVowel(); else openVowelModal();
  }

  function spinVowel() {
    if (spinning || !state || state.solved || modalOpen()) return;
    const team = activeTeam();
    const segments = vowelsLeft();
    if (segments.length === 0) { setMessage("All vowels have been drawn — spin the wheel or guess!", "bad"); return; }
    if (team.money < VOWEL_COST) { setMessage(`${team.name} needs ${money(VOWEL_COST)} for a vowel (has ${money(team.money)}).`, "bad"); sndBad(); return; }

    team.money -= VOWEL_COST;
    spinning = true;
    save(); renderTeams(); updateControls();
    setMessage(`${team.name} pays ${money(VOWEL_COST)} for a vowel and spins the vowel wheel… 🎡`);

    const res = animateSpin(el.vowelWheel, vowelRotation, segments.length);
    vowelRotation = res.rotation;
    setTimeout(() => { spinning = false; applyLetter(segments[res.idx], team); }, res.secs * 1000 + 150);
  }

  function openVowelModal() {
    if (spinning || state.solved || modalOpen()) return;
    const team = activeTeam();
    if (team.money < VOWEL_COST) { setMessage(`${team.name} needs ${money(VOWEL_COST)} for a vowel.`, "bad"); return; }
    el.vowelPrompt.textContent = `${team.name}, choose a vowel (${money(VOWEL_COST)}):`;
    el.vowelButtons.innerHTML = "";
    for (const v of VOWELS) {
      const b = document.createElement("button");
      b.textContent = v;
      b.disabled = state.used.includes(v);
      b.addEventListener("click", () => buyVowel(v));
      el.vowelButtons.append(b);
    }
    el.vowelModal.classList.remove("hidden");
    updateControls();
  }

  function buyVowel(v) {
    const team = activeTeam();
    if (state.used.includes(v) || team.money < VOWEL_COST) return;
    el.vowelModal.classList.add("hidden");
    team.money -= VOWEL_COST;
    applyLetter(v, team);
  }

  function closeVowelModal() { el.vowelModal.classList.add("hidden"); updateControls(); }

  // ---------- Guess the phrase ----------
  function openGuessModal() {
    if (spinning || state.solved || modalOpen()) return;
    const team = activeTeam();
    if (team.money < GUESS_COST) { setMessage(`${team.name} needs ${money(GUESS_COST)} to guess the phrase (has ${money(team.money)}).`, "bad"); sndBad(); return; }
    el.guessPrompt.textContent = GUESS_COST
      ? `${team.name}, what is the phrase? (costs ${money(GUESS_COST)}, right or wrong)`
      : `${team.name}, what is the phrase?`;
    el.guessInput.value = "";
    el.guessModal.classList.remove("hidden");
    updateControls();
    el.guessInput.focus();
  }

  function closeGuessModal() { el.guessModal.classList.add("hidden"); updateControls(); }

  function submitGuess() {
    const guess = normPhrase(el.guessInput.value);
    if (!guess) { el.guessInput.focus(); return; }
    closeGuessModal();
    const team = activeTeam();
    if (team.money < GUESS_COST) return;
    team.money -= GUESS_COST;
    save();
    renderTeams();
    if (guess === normPhrase(SENTENCE)) {
      finish(state.active);
    } else {
      setMessage(`"${el.guessInput.value.trim().replace(/\s+/g, " ")}" is wrong, ${team.name}! ❌` + (GUESS_COST ? ` (−${money(GUESS_COST)})` : ""), "bad");
      sndBad();
      updateControls();
    }
  }

  // ---------- End of game ----------
  function finish(winnerIdx) {
    state.solved = true;
    state.winner = winnerIdx;
    if (isMode2() && winnerIdx !== null && winnerIdx !== undefined && SOLVE_REWARD) {
      state.teams[winnerIdx].money += SOLVE_REWARD;
      state.log.push({ team: winnerIdx, amount: SOLVE_REWARD, solve: true });
      renderTeams(); renderHistory();
    }
    save();
    [...el.board.querySelectorAll(".tile[data-letter]")].forEach((t) => t.classList.add("revealed"));
    announceWinner(true);
    updateControls();
    if (isMode2()) setTimeout(() => { if (state.solved && !modalOpen()) showStandings(false); }, 1800);
  }

  function announceWinner(celebrate) {
    const solved = state.winner !== null && state.winner !== undefined;
    if (isMode2()) {
      setMessage((solved
        ? `🎉 ${state.teams[state.winner].name} guessed the phrase: +${money(SOLVE_REWARD)}!`
        : "The phrase is revealed!") + " The game is over — the richest team wins (🏆 standings).", "good");
    } else if (solved) {
      setMessage(`🎉 ${state.teams[state.winner].name} guessed the phrase and wins!`, "good");
    } else {
      setMessage("The phrase is revealed!", "good");
    }
    if (celebrate) { sndWin(); confetti(); }
  }

  function revealSolution() {
    if (!confirm(isMode2() ? "Reveal the full solution (nobody gets the phrase reward)?" : "Reveal the full solution (nobody wins)?")) return;
    finish(null);
  }

  function confetti() {
    const colors = ["#e74c3c", "#f4c542", "#2ecc71", "#fff", "#3498db"];
    for (let i = 0; i < 150; i++) {
      const p = document.createElement("div");
      p.className = "confetti-piece";
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 2.5 + Math.random() * 2.5 + "s";
      p.style.animationDelay = Math.random() * 1.5 + "s";
      el.confetti.append(p);
      setTimeout(() => p.remove(), 7000);
    }
  }

  // ---------- Resets ----------
  function resetBoard() {
    if (spinning) return;
    if (!confirm("Reset the board? Letters are hidden again, the wheel is refilled, all questions are available again and all money is set to € 0 (teams are kept).")) return;
    Object.assign(state, { used: [], letterTeams: {}, solved: false, winner: null, active: 0, log: [],
      qboard: {}, qdata: QDATA || state.qdata });
    state.teams.forEach((t) => (t.money = 0));
    el.btnStandings.classList.add("hidden");
    save();
    showGame();
  }

  function newGame() {
    if (spinning) return;
    if (!confirm("Go back to the start screen? The current game will be discarded.")) return;
    clearSaved();
    state = null;
    el.vowelModal.classList.add("hidden");
    el.guessModal.classList.add("hidden");
    el.endModal.classList.add("hidden");
    el.btnStandings.classList.add("hidden");
    closeQuestion();
    showStart();
  }

  // ---------- Snow ----------
  function makeSnow() {
    for (let i = 0; i < 45; i++) {
      const f = document.createElement("span");
      f.className = "flake";
      f.textContent = "❄";
      f.style.left = Math.random() * 100 + "vw";
      f.style.fontSize = 8 + Math.random() * 14 + "px";
      f.style.animationDuration = 8 + Math.random() * 12 + "s";
      f.style.animationDelay = -Math.random() * 20 + "s";
      el.snow.append(f);
    }
  }

  // ---------- Wiring ----------
  el.btnStart.addEventListener("click", startNewGame);
  el.btnContinue.addEventListener("click", () => {
    state = load();
    if (!state) return;
    if (!state.qdata) state.qdata = QDATA;
    setSentence(state.sentence);
    showGame();
  });
  el.btnSpin.addEventListener("click", spin);
  el.btnNextTeam.addEventListener("click", nextTeam);
  el.btnVowel.addEventListener("click", buyVowelAction);
  el.btnSpinVowel.addEventListener("click", spinVowel);
  el.btnVowelCancel.addEventListener("click", closeVowelModal);
  el.btnGuess.addEventListener("click", openGuessModal);
  el.btnGuessOk.addEventListener("click", submitGuess);
  el.btnGuessCancel.addEventListener("click", closeGuessModal);
  el.btnUndo.addEventListener("click", () => undoAward(state.log.length - 1));
  el.btnSolve.addEventListener("click", revealSolution);
  el.btnResetBoard.addEventListener("click", resetBoard);
  el.btnNewGame.addEventListener("click", newGame);
  el.btnToQuestions.addEventListener("click", goToQuestions);
  el.btnToWheel.addEventListener("click", goToWheel);
  el.btnShowAnswer.addEventListener("click", showAnswer);
  el.btnQClose.addEventListener("click", closeQuestion);
  el.btnShowHint.addEventListener("click", showHint);
  el.qImage.addEventListener("click", () => { el.imageZoomImg.src = el.qImage.src; el.imageZoom.classList.remove("hidden"); });
  el.imageZoom.addEventListener("click", () => el.imageZoom.classList.add("hidden"));
  el.btnMusicPlay.addEventListener("click", toggleMusic);
  el.btnMusicRestart.addEventListener("click", restartMusic);
  el.musicAudio.addEventListener("play", () => { music.playing = true; updateMusicUi(); });
  el.musicAudio.addEventListener("pause", () => { music.playing = false; updateMusicUi(); });
  el.musicAudio.addEventListener("timeupdate", () => {
    if (music.kind === "audio" && music.playing && pastEnd(el.musicAudio.currentTime)) reachedEnd();
  });
  el.musicAudio.addEventListener("error", () => { if (music.kind === "audio") musicStatus("⚠ Could not play the audio file — check the path in questions.yaml."); });
  el.btnQNobody.addEventListener("click", () => answerQuestion(-1));
  el.btnStandings.addEventListener("click", () => { if (!modalOpen()) showStandings(false); });
  el.btnStandingsWheel.addEventListener("click", () => { if (!modalOpen()) showStandings(false); });
  el.btnEndClose.addEventListener("click", closeStandings);
  window.addEventListener("resize", () => { if (state) sizeBoard(); });
  document.addEventListener("keydown", (e) => {
    if (!state) return;
    if (!el.endModal.classList.contains("hidden")) {
      if (e.key === "Escape" || e.key === "Enter") closeStandings();
      return;
    }
    if (el.questionsScreen.classList.contains("active")) {
      if (!el.questionModal.classList.contains("hidden")) {
        if (!el.imageZoom.classList.contains("hidden")) { if (e.key === "Escape") el.imageZoom.classList.add("hidden"); return; }
        if (e.key === "Escape") closeQuestion();
        else if ((e.key === "h" || e.key === "H") && !el.btnShowHint.classList.contains("hidden")) { e.preventDefault(); showHint(); }
        else if ((e.key === "p" || e.key === "P") && music.kind) { e.preventDefault(); toggleMusic(); }
        else if (e.key === "a" || e.key === "A" || e.code === "Space") { e.preventDefault(); showAnswer(); }
        else if (/^[1-9]$/.test(e.key) && Number(e.key) <= state.teams.length) answerQuestion(Number(e.key) - 1);
        else if (e.key === "0") answerQuestion(-1);
        return;
      }
      if (e.key === "w" || e.key === "W") goToWheel();
      return;
    }
    if (!el.gameScreen.classList.contains("active")) return;
    if (!el.guessModal.classList.contains("hidden")) {
      if (e.key === "Enter") submitGuess();
      if (e.key === "Escape") closeGuessModal();
      return;
    }
    if (!el.vowelModal.classList.contains("hidden")) {
      const v = e.key.toUpperCase();
      if (VOWELS.includes(v)) buyVowel(v);
      if (e.key === "Escape") closeVowelModal();
      return;
    }
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") { e.preventDefault(); spin(); }
    if (e.key === "v" || e.key === "V") buyVowelAction();
    if (e.key === "n" || e.key === "N") nextTeam();
    if (e.key === "q" || e.key === "Q") goToQuestions();
  });

  makeSnow();
  initStartScreen();
})();

// ============================================================
//  GAME CONFIGURATION — edit this file to set up your game.
// ============================================================
window.GAME_CONFIG = {
  // Title shown on the start screen and in the header.
  title: "Wheel of Fortune — Christmas Edition",

  // The sentence the audience has to guess.
  // Letters (also accented ones like é, ë) are hidden; spaces and
  // punctuation (, . ! ? ' - etc.) are always shown.
  sentence: "De kalkoen is hopelijk bijna gaar, want het is kerstfeest in Rotselaar!",

  // Optional hint/category shown above the board (leave "" for none).
  category: "",

  // YAML file with the questions for the question board (path relative to index.html,
  // e.g. "questions.yaml" or "questions/kerst2026.yaml").
  questionsFile: "questions_hermans.yaml",

  // Default team names pre-filled on the start screen
  // (the number of names = default number of teams).
  defaultTeams: ["Team Rudolph", "Team Frosty"],

  // Maximum number of teams that can be selected on the start screen.
  maxTeams: 8,

  // Default game mode on the start screen (can be changed there).
  // In both modes the game only ends when the phrase is guessed
  // (running out of questions does not end it):
  //   1 = the team that guesses the phrase wins.
  //   2 = guessing the phrase earns solveReward; the richest team wins.
  gameMode: 1,
  solveReward: 2000,         // game mode 2: reward for guessing the phrase

  // Prize money per question category on the question board:
  // [rows 1-2, rows 3-4, rows 5-6].
  questionPrices: [150, 300, 500],
  hintPenalty: 100,          // reward is lowered by this amount when the hint is shown

  // Money (in euro).
  awards: [150, 300, 500],   // manual buttons to reward a correct answer
  spinCost: 200,             // price of one spin of the wheel
  vowelCost: 800,            // price of buying one vowel
  // true  = buying a vowel spins the separate vowel wheel (random vowel, removed afterwards)
  // false = buying a vowel lets the team choose one in a pop-up (no vowel wheel shown)
  vowelWheel: true,
  guessCost: 500,            // price of one guess of the full phrase (right or wrong)
  letterReward: 100,         // earned per occurrence of a revealed letter

  // How long the wheel spins, in seconds.
  spinSeconds: 4
};

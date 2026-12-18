// ============================================================
//  GAME CONFIGURATION — edit this file to set up your game.
// ============================================================
window.GAME_CONFIG = {
  // Title shown on the start screen and in the header.
  title: "Wheel of Fortune — D-Team Edition",

  // The sentence the audience has to guess.
  // Letters (also accented ones like é, ë) are hidden; spaces and
  // punctuation (, . ! ? ' - etc.) are always shown.
  sentence: "Miljaar, ik zit weer vast in de merge file op maandagochtend!",

  // Optional hint/category shown above the board (leave "" for none).
  category: "",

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
  awards: [100, 200, 300],   // manual buttons to reward a correct answer
  spinCost: 200,             // price of one spin of the wheel
  vowelCost: 1000,            // price of buying one vowel
  guessCost: 500,            // price of one guess of the full phrase (right or wrong)
  letterReward: 100,         // earned per occurrence of a revealed letter

  // How long the wheel spins, in seconds.
  spinSeconds: 4
};

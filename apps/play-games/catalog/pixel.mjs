// Candidates from HossamBalaha/Pixel-Arcade. Left out on purpose: trademarked or
// imitated titles, games calling remote APIs or using the bundled word corpus,
// trivia quizzes (facts unverified), gambling games and duplicates.
const groups = {
  board:
    "amazons backgammon baghchal breakthrough dominoeschain fanorona halma hasamishogi konane linesofaction minigo nim royalur seega senet sprouts tablut tttnotakto tictactoeextreme snakesladders pigdice shutthebox yachtdice liarsdice mexicodice avoidance",
  card: "crazyeights gofish golfcards oldmaid war speedcards pyramidsolitaire",
  puzzle:
    "aqre arrowmaze ballsort binairo blackbox chocobanana clouds crossmath dominosa dominoessolitaire fillapix fillomino gears heyawake hidato hexpuzzle kakurasu lasermaze magicsquare magnets masyu numberlink pathpuzzle pegsolitaire pipelines rippleeffect shikaku sudoku sudokux sudokuhyper suguru sukoro sumplete tangram tapa thermometer yajilin mahjongsolitaire match3classic",
  brain:
    "balancescale coinweighing knightstour logicgrid matchsticks nqueens rivercrossing robotmaze twentyfour waterjugs hanoi memorysequence nback reactiontest stroop oddoneout estimation higherlower numberguess equationbuilder bullscows dotdashmini",
  arcade:
    "balloonpop blockstacker bubbleshooter bulletdodge caveflyer dodgeballgame fishcatch gravityflip hexdodge juggler jumpcatchgame lanerunner mazeescape pinball reactionwall roadcrosser runnerdude stopthebar tankduel whackamole wheelie zigzag quicktap",
  sports:
    "airhockey archery darts hoopshot minigolf papertoss skeetshoot slalom",
  word: "acrostic affixwords alphabetize anagramcross compoundwords crossword fillin cryptogram ghostword hiddenproverb letterweaver missingvowels palindromehunt pangramhunt piglatin portmanteau proverbmatch scramble sentencebuilder synonymmatch typingspeed wordchain wordhunt wordladder wordpyramid wordrecall wordsearch wordsquare wordtower defineme lettercount",
};

// Names that are someone's mark are replaced with descriptive ones.
export const renames = {
  whackamole: "Mole Tap",
  twentyfour: "Make 24",
  fillapix: "Pixel Counts",
  hidato: "Number Trail",
  sumplete: "Sum Delete",
  tttnotakto: "Three-Board Noughts",
  runnerdude: "Endless Runner",
  match3classic: "Gem Match",
};

// Removed after screenshot review or because they failed to run.
export const dropped = [
  // Broken layout or unreadable pieces
  "tangram",
  "anagramcross",
  "wordsquare",
  "acrostic",
  "wordhunt",
  // Broken puzzle data
  "dominosa",
  "fillin",
  "fillomino",
  "yajilin",
  // Raw markup shown to the player
  "waterjugs",
  "matchsticks",
  "affixwords",
  // Its own solution breaks the rules, or Solve cannot show one
  "binairo",
  "numberlink",
  // Accept made-up words
  "wordchain",
  "wordtower",
  "ghostword",
];

export const picks = Object.entries(groups).flatMap(([category, ids]) =>
  ids
    .split(" ")
    .filter((id) => !dropped.includes(id))
    .map((id) => ({ id, category })),
);

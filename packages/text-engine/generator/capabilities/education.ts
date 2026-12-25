/** Group G: education and productivity generators. */
import {
  boolean,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalString,
  parseList,
  parseRows,
  seededRandom,
  select,
  shuffle,
  table,
  text,
  textarea,
} from "../core.ts";
import {
  arithmeticQuestions,
  calendarHtml,
  checklistHtml,
  crossword,
  crosswordHtml,
  flashcardsHtml,
  multiplicationQuestions,
  spellingQuestions,
  studySchedule,
  sudoku,
  sudokuHtml,
  sudokuText,
  timetableHtml,
  wordSearch,
  wordSearchHtml,
  worksheetHtml,
  type WorksheetQuestion,
} from "../education.ts";
import {
  htmlArtifact,
  jsonArtifact,
  textArtifact,
  type CapabilityDraft,
} from "./shared.ts";

function worksheetResult(
  title: string,
  questions: WorksheetQuestion[],
  html: string,
  columns: number,
  answerRows: (string | number)[][],
) {
  const textOutput = questions
    .map((question, index) => `${index + 1}. ${question.prompt} ____`)
    .join("\n");
  const answerKey = questions
    .map((question, index) => `${index + 1}. ${question.answer}`)
    .join("\n");
  return ok(
    `${textOutput}\n\nAnswer key\n${answerKey}`,
    "text",
    {
      questions: questions.length,
      columns,
    },
    {
      table: table(["#", "Question", "Answer"], answerRows),
      preview: { kind: "html", value: html },
      artifacts: [
        htmlArtifact(title, html),
        textArtifact(`${title}-answers`, answerKey),
      ],
    },
  );
}

const flashcards: CapabilityDraft = {
  id: "flashcards",
  label: "Flashcard Generator",
  description: "Turn a term/definition list into printable cut-out flashcards.",
  keywords: ["flashcards", "study", "education", "printable"],
  fields: [
    text("title", "Deck title", "French basics"),
    textarea(
      "cards",
      "Cards (front|back)",
      "Bonjour|Hello\nMerci|Thank you\nAu revoir|Goodbye\nS'il vous plaît|Please",
      5,
    ),
    select("export", "Export", "html", ["html", "json"]),
  ],
  example: { cards: "Bonjour|Hello\nMerci|Thank you" },
  assumptions: ["Cards print two per row; cut along the dashed borders."],
  formats: ["HTML", "JSON", "TXT"],
  handler: (input) => {
    const cards = parseRows(
      optionalString(input, "cards", "", 20_000),
      200,
    ).map((row, index) => {
      if (!row[0] || !row[1])
        throw new Error(`Card ${index + 1} needs a front and a back.`);
      return { front: row[0], back: row[1] };
    });
    if (!cards.length) throw new Error("Add at least one card.");
    const title = optionalString(input, "title", "Flashcards", 120);
    const html = flashcardsHtml({ title, cards });
    return ok(
      cards.map((card) => `${card.front}\t${card.back}`).join("\n"),
      "text",
      { cards: cards.length },
      {
        table: table(
          ["#", "Front", "Back"],
          cards.map((card, index) => [index + 1, card.front, card.back]),
        ),
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact(title, html), jsonArtifact(title, cards)],
      },
    );
  },
};

const multiplication: CapabilityDraft = {
  id: "multiplication_worksheet",
  label: "Multiplication Worksheet Generator",
  description:
    "Create a times-table practice sheet with a matching answer key.",
  keywords: ["worksheet", "multiplication", "math", "education"],
  fields: [
    text("tables", "Times tables", "2, 3, 4, 5"),
    number("questions", "Questions", 12, 4, 100),
    number("maxFactor", "Highest factor", 12, 2, 20),
    number("columns", "Columns", 3, 1, 4),
    boolean("includeAnswers", "Include answer key", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { tables: "2, 3, 4", questions: 12 },
  assumptions: [
    "Questions are drawn from the chosen tables and shuffled with a seed.",
  ],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const tables = parseList(optionalString(input, "tables", "2, 3, 4, 5"), 12)
      .map(Number)
      .filter((value) => Number.isInteger(value) && value >= 1 && value <= 20);
    if (!tables.length) throw new Error("Times tables must be numbers 1–20.");
    const questions = multiplicationQuestions({
      tables,
      questions: optionalNumber(input, "questions", 12, 4, 100),
      maxFactor: optionalNumber(input, "maxFactor", 12, 2, 20),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    const columns = optionalNumber(input, "columns", 3, 1, 4);
    const includeAnswers = optionalBoolean(input, "includeAnswers", true);
    const html = worksheetHtml({
      title: "Multiplication practice",
      instructions: "Solve each multiplication problem.",
      questions,
      includeAnswers,
      columns,
      showName: true,
    });
    return worksheetResult(
      "multiplication-worksheet",
      questions,
      html,
      columns,
      questions.map((question, index) => [
        index + 1,
        question.prompt,
        question.answer,
      ]),
    );
  },
};

const arithmetic: CapabilityDraft = {
  id: "arithmetic_worksheet",
  label: "Arithmetic Worksheet Generator",
  description: "Practice addition, subtraction, multiplication and division.",
  keywords: ["worksheet", "arithmetic", "math", "education"],
  fields: [
    text("operations", "Operations", "+, -, ×"),
    number("digits", "Digits", 2, 1, 4),
    number("questions", "Questions", 16, 4, 100),
    boolean("allowNegative", "Allow negative answers", false),
    number("columns", "Columns", 4, 1, 4),
    boolean("includeAnswers", "Include answer key", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { operations: "+, -", questions: 16 },
  assumptions: ["Division questions are constructed to divide evenly."],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const operations = parseList(
      optionalString(input, "operations", "+, -, ×"),
      4,
    );
    const questions = arithmeticQuestions({
      operations,
      digits: optionalNumber(input, "digits", 2, 1, 4),
      questions: optionalNumber(input, "questions", 16, 4, 100),
      allowNegative: optionalBoolean(input, "allowNegative", false),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    const columns = optionalNumber(input, "columns", 4, 1, 4);
    const html = worksheetHtml({
      title: "Arithmetic practice",
      instructions: "Work out each answer. Show your steps if you need space.",
      questions,
      includeAnswers: optionalBoolean(input, "includeAnswers", true),
      columns,
      showName: true,
    });
    return worksheetResult(
      "arithmetic-worksheet",
      questions,
      html,
      columns,
      questions.map((question, index) => [
        index + 1,
        question.prompt,
        question.answer,
      ]),
    );
  },
};

const spelling: CapabilityDraft = {
  id: "spelling_worksheet",
  label: "Spelling Worksheet Generator",
  description:
    "Create spelling practice with missing letters, scrambling or repetition.",
  keywords: ["worksheet", "spelling", "language", "education"],
  fields: [
    textarea(
      "words",
      "Words",
      "accommodate\nrhythm\nnecessary\nseparate\nbeautiful",
      5,
    ),
    select("style", "Style", "missing-letters", [
      "write-twice",
      "missing-letters",
      "scramble",
      "mix",
    ]),
    number("columns", "Columns", 2, 1, 3),
    boolean("includeAnswers", "Include answer key", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { words: "rhythm\nnecessary\nseparate" },
  assumptions: [
    "Use words appropriate to the learner; the tool does not grade difficulty.",
  ],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const words = parseList(optionalString(input, "words", "", 5000), 60);
    if (!words.length) throw new Error("Add some spelling words.");
    const style = optionalString(input, "style", "missing-letters") as
      "write-twice" | "missing-letters" | "scramble" | "mix";
    const questions = spellingQuestions({
      words,
      style,
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    const columns = optionalNumber(input, "columns", 2, 1, 3);
    const html = worksheetHtml({
      title: "Spelling practice",
      instructions: "Complete each word. Say it aloud, then write it.",
      questions,
      includeAnswers: optionalBoolean(input, "includeAnswers", true),
      columns,
      showName: true,
    });
    return worksheetResult(
      "spelling-worksheet",
      questions,
      html,
      columns,
      questions.map((question, index) => [
        index + 1,
        question.prompt,
        question.answer,
      ]),
    );
  },
};

const wordSearchCapability: CapabilityDraft = {
  id: "word_search",
  label: "Word Search Puzzle Generator",
  description:
    "Build a word search grid with every word placed and an answer key.",
  keywords: ["word search", "puzzle", "printable", "education"],
  fields: [
    text("title", "Title", "Nature word search"),
    textarea(
      "words",
      "Words",
      "forest, river, meadow, summit, willow, ember, orbit, harbor",
      3,
    ),
    number("size", "Grid size", 14, 8, 30),
    boolean("diagonals", "Allow diagonals", true),
    boolean("backwards", "Allow backwards", true),
    boolean("showKey", "Include answer key", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { words: "forest, river, meadow, summit, willow", size: 14 },
  assumptions: [
    "Every requested word is placed or the generator reports an error.",
  ],
  formats: ["HTML", "TXT", "JSON"],
  handler: (input) => {
    const words = parseList(optionalString(input, "words", "", 5000), 40);
    const size = optionalNumber(input, "size", 14, 8, 30);
    const result = wordSearch({
      words,
      size,
      diagonals: optionalBoolean(input, "diagonals", true),
      backwards: optionalBoolean(input, "backwards", true),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    const title = optionalString(input, "title", "Word search", 120);
    const showKey = optionalBoolean(input, "showKey", true);
    const uppercase = words.map((word) => word.toUpperCase());
    const html = wordSearchHtml({ title, result, words: uppercase, showKey });
    const gridText = result.grid.map((row) => row.join(" ")).join("\n");
    return ok(
      `${title}\n\n${gridText}\n\nWords: ${uppercase.join(", ")}`,
      "text",
      {
        words: uppercase.length,
        size,
      },
      {
        preview: { kind: "html", value: html },
        artifacts: [
          htmlArtifact(title, html),
          jsonArtifact(`${title}-placements`, result.placements),
          textArtifact(`${title}-grid`, gridText),
        ],
      },
    );
  },
};

const crosswordCapability: CapabilityDraft = {
  id: "crossword",
  label: "Crossword Puzzle Generator",
  description:
    "Interlock words from answer/clue pairs into a crossword with clues.",
  keywords: ["crossword", "puzzle", "printable", "education"],
  fields: [
    textarea(
      "words",
      "Words (ANSWER|clue)",
      "HARBOR|A sheltered place for ships\nLANTERN|A portable light\nMEADOW|A grassy field\nORBIT|A path around a planet\nQUARTZ|A hard mineral\nWILLOW|A graceful tree",
      6,
    ),
    number("size", "Grid size", 17, 9, 31),
    boolean("showKey", "Include answer key", true),
    text("seed", "Seed", "utilora"),
  ],
  example: {
    words:
      "HARBOR|A sheltered place for ships\nLANTERN|A portable light\nMEADOW|A grassy field\nORBIT|A path around a planet\nQUARTZ|A hard mineral\nWILLOW|A graceful tree",
    size: 17,
  },
  assumptions: [
    "Crosswords use a bounded greedy interlock; if a word cannot be placed the tool asks you to reduce the list.",
  ],
  formats: ["HTML", "JSON"],
  handler: (input) => {
    const entries = parseRows(
      optionalString(input, "words", "", 10_000),
      30,
    ).map((row) => ({
      answer: row[0] ?? "",
      clue: row[1] ?? "No clue",
    }));
    const result = crossword({
      words: entries,
      size: optionalNumber(input, "size", 17, 9, 31),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    const showKey = optionalBoolean(input, "showKey", true);
    const html = crosswordHtml(result, showKey);
    const gridText = result.grid
      .map((row) => row.map((cell) => cell ?? "█").join(" "))
      .join("\n");
    return ok(
      gridText,
      "text",
      {
        words: result.entries.length,
        width: result.width,
        height: result.height,
      },
      {
        table: table(
          ["#", "Direction", "Clue", "Answer"],
          result.entries.map((entry) => [
            entry.number,
            entry.direction,
            entry.clue,
            entry.answer,
          ]),
        ),
        preview: { kind: "html", value: html },
        artifacts: [
          htmlArtifact("crossword", html),
          jsonArtifact("crossword", result),
        ],
      },
    );
  },
};

const sudokuCapability: CapabilityDraft = {
  id: "sudoku",
  label: "Sudoku Puzzle Generator",
  description:
    "Generate Sudoku puzzles with a guaranteed unique solution and answers.",
  keywords: ["sudoku", "puzzle", "logic", "printable"],
  fields: [
    select("difficulty", "Difficulty", "medium", [
      "easy",
      "medium",
      "hard",
      "expert",
    ]),
    number("count", "Puzzles", 2, 1, 10),
    boolean("includeSolutions", "Include solutions", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { difficulty: "medium", count: 1 },
  assumptions: [
    "Every puzzle is checked for exactly one solution before it is returned.",
    "Difficulty is defined by the number of givens, not by a human solving-technique rating.",
  ],
  formats: ["HTML", "TXT", "JSON"],
  handler: (input) => {
    const difficulty = optionalString(input, "difficulty", "medium") as
      "easy" | "medium" | "hard" | "expert";
    if (!["easy", "medium", "hard", "expert"].includes(difficulty))
      throw new Error("Unknown difficulty.");
    const count = optionalNumber(input, "count", 2, 1, 10);
    const includeSolutions = optionalBoolean(input, "includeSolutions", true);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const puzzles = Array.from({ length: count }, () =>
      sudoku({ difficulty, random }),
    );
    const html = puzzles
      .map(
        (puzzle, index) =>
          `<!-- Puzzle ${index + 1} -->${sudokuHtml(puzzle, includeSolutions)
            .replace(/^<!doctype html>.*?<body>/s, "")
            .replace(/<\/body><\/html>$/, "")}`,
      )
      .join('<hr style="margin:28px 0">');
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sudoku puzzles</title><style>body{font-family:system-ui,sans-serif;margin:30px}table{border-collapse:collapse;margin:12px 0}td{width:38px;height:38px;border:1px solid #999;text-align:center;font-size:18px}td.edge{border-right:3px solid #111}td.band{border-bottom:3px solid #111}table{border:3px solid #111}h1{margin-bottom:0}</style></head><body><h1>Sudoku</h1>${html}</body></html>`;
    const textOutput = puzzles
      .map(
        (puzzle, index) =>
          `Puzzle ${index + 1} (${difficulty}, ${puzzle.givens} givens)\n${sudokuText(puzzle.puzzle)}${includeSolutions ? `\n\nSolution\n${sudokuText(puzzle.solution)}` : ""}`,
      )
      .join("\n\n");
    return ok(
      textOutput,
      "text",
      { count, difficulty, includeSolutions },
      {
        table: table(
          ["#", "Difficulty", "Givens", "Solved?"],
          puzzles.map((puzzle, index) => [
            index + 1,
            difficulty,
            puzzle.givens,
            "yes (unique)",
          ]),
        ),
        preview: { kind: "html", value: document },
        artifacts: [
          htmlArtifact("sudoku", document),
          jsonArtifact("sudoku", puzzles),
          textArtifact("sudoku", textOutput),
        ],
      },
    );
  },
};

const timetable: CapabilityDraft = {
  id: "weekly_timetable",
  label: "Weekly Timetable Generator",
  description:
    "Build a printable weekly timetable, blank or filled with subjects.",
  keywords: ["timetable", "schedule", "school", "printable"],
  fields: [
    text("title", "Title", "My weekly timetable"),
    text("days", "Days", "Monday, Tuesday, Wednesday, Thursday, Friday"),
    text("periods", "Periods", "08:00, 09:00, 10:00, 11:00, 13:00, 14:00"),
    text("subjects", "Subjects", "Math, English, Science, History, Art, Music"),
    boolean("fill", "Fill with subjects", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { title: "My weekly timetable" },
  assumptions: [
    "A printable planning template, not a school-managed schedule.",
  ],
  formats: ["HTML", "CSV"],
  handler: (input) => {
    const days = parseList(
      optionalString(
        input,
        "days",
        "Monday, Tuesday, Wednesday, Thursday, Friday",
      ),
      7,
    );
    const periods = parseList(
      optionalString(
        input,
        "periods",
        "08:00, 09:00, 10:00, 11:00, 13:00, 14:00",
      ),
      20,
    );
    if (!days.length || !periods.length)
      throw new Error("Add at least one day and period.");
    const subjects = parseList(
      optionalString(
        input,
        "subjects",
        "Math, English, Science, History, Art, Music",
        2000,
      ),
      60,
    );
    const fill = optionalBoolean(input, "fill", true);
    if (fill && !subjects.length)
      throw new Error("Add subjects or turn off filling.");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const pool = subjects.length ? shuffle(subjects, random) : [];
    const rows = periods.map((_, periodIndex) =>
      days.map((_, dayIndex) =>
        fill
          ? (pool[
              (periodIndex * days.length + dayIndex) % Math.max(1, pool.length)
            ] ?? "")
          : null,
      ),
    );
    const html = timetableHtml({
      title: optionalString(input, "title", "My weekly timetable", 120),
      days,
      periods,
      rows,
    });
    const csv = [
      ["Period", ...days].join(","),
      ...periods.map((period, index) =>
        [period, ...rows[index]!.map((cell) => cell ?? "")].join(","),
      ),
    ].join("\n");
    return ok(
      csv,
      "csv",
      { days: days.length, periods: periods.length, filled: fill },
      {
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact("weekly-timetable", html)],
      },
    );
  },
};

const studyPlan: CapabilityDraft = {
  id: "study_schedule",
  label: "Study Schedule Generator",
  description: "Spread study hours across the days before an exam.",
  keywords: ["study", "schedule", "exam", "planner"],
  fields: [
    textarea(
      "subjects",
      "Subjects (name|hours)",
      "Math|6\nHistory|4\nBiology|5",
      3,
    ),
    text("startDate", "Start date", "2026-03-01"),
    text("examDate", "Exam date", "2026-03-15"),
    number("hoursPerDay", "Hours per day", 2, 0.5, 16),
  ],
  example: {
    subjects: "Math|6\nHistory|4",
    startDate: "2026-03-01",
    examDate: "2026-03-15",
  },
  assumptions: [
    "Sessions are one hour or less and fill each day up to the daily limit.",
  ],
  formats: ["HTML", "CSV", "TXT"],
  handler: (input) => {
    const subjects = parseRows(
      optionalString(input, "subjects", "", 5000),
      30,
    ).map((row) => ({
      subject: row[0] ?? "Study",
      hours: Number(row[1] ?? 1),
    }));
    const result = studySchedule({
      subjects,
      startDate: optionalString(input, "startDate", "2026-03-01", 40),
      examDate: optionalString(input, "examDate", "2026-03-15", 40),
      hoursPerDay: optionalNumber(input, "hoursPerDay", 2, 0.5, 16),
    });
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Study schedule</title><style>body{font-family:system-ui,sans-serif;margin:30px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 12px;text-align:left}</style></head><body><h1>Study schedule</h1><p>${result.rows.length} sessions across ${result.daysAvailable} days${result.remainingHours ? ` · ${result.remainingHours} hours did not fit before the exam` : ""}</p><table><thead><tr><th>Date</th><th>Subject</th><th>Hours</th></tr></thead><tbody>${result.rows.map((row) => `<tr><td>${row.date}</td><td>${row.subject}</td><td>${row.hours}</td></tr>`).join("")}</tbody></table></body></html>`;
    return ok(
      result.rows
        .map((row) => `${row.date}\t${row.subject}\t${row.hours}h`)
        .join("\n"),
      "text",
      { sessions: result.rows.length, remainingHours: result.remainingHours },
      {
        table: table(
          ["Date", "Subject", "Hours"],
          result.rows.map((row) => [row.date, row.subject, row.hours]),
        ),
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact("study-schedule", html)],
        warnings:
          result.remainingHours > 0
            ? [
                `${result.remainingHours} study hours do not fit before the exam date.`,
              ]
            : [],
      },
    );
  },
};

const checklist: CapabilityDraft = {
  id: "checklist",
  label: "Printable Checklist Generator",
  description: "Turn a list into a printable checklist with optional notes.",
  keywords: ["checklist", "todo", "printable", "productivity"],
  fields: [
    text("title", "Title", "Launch checklist"),
    textarea(
      "items",
      "Items",
      "Write release notes\nRun the full test suite\nCheck accessibility\nPublish the changelog",
      5,
    ),
    number("columns", "Columns", 1, 1, 3),
    select("style", "Style", "checkbox", ["checkbox", "numbered"]),
    boolean("notes", "Include note lines", false),
  ],
  example: {
    title: "Launch checklist",
    items: "Write release notes\nRun the full test suite\nCheck accessibility",
  },
  assumptions: [
    "A printable checklist; nothing is tracked or saved by the tool.",
  ],
  formats: ["HTML", "TXT", "CSV"],
  handler: (input) => {
    const items = parseList(optionalString(input, "items", "", 20_000), 200);
    if (!items.length) throw new Error("Add at least one checklist item.");
    const title = optionalString(input, "title", "Checklist", 120);
    const columns = optionalNumber(input, "columns", 1, 1, 3);
    const style = optionalString(input, "style", "checkbox") as
      "checkbox" | "numbered";
    const html = checklistHtml({
      title,
      items,
      columns,
      style,
      notes: optionalBoolean(input, "notes", false),
    });
    return ok(
      items
        .map(
          (item, index) =>
            `${style === "numbered" ? `${index + 1}.` : "[ ]"} ${item}`,
        )
        .join("\n"),
      "text",
      {
        items: items.length,
        columns,
      },
      {
        preview: { kind: "html", value: html },
        artifacts: [htmlArtifact(title, html)],
      },
    );
  },
};

export const EDUCATION_CAPABILITIES: CapabilityDraft[] = [
  flashcards,
  multiplication,
  arithmetic,
  spelling,
  wordSearchCapability,
  crosswordCapability,
  sudokuCapability,
  timetable,
  studyPlan,
  checklist,
];

export { calendarHtml };

import {
  assertInteger,
  assertNonNegative,
  assertPositive,
  assertRange,
  defineCalculator,
  inputNumber,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { gcd } from "../core/math.ts";

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

const LETTER_POINTS: Record<string, number> = {
  "A+": 4,
  A: 4,
  "A-": 3.7,
  "B+": 3.3,
  B: 3,
  "B-": 2.7,
  "C+": 2.3,
  C: 2,
  "C-": 1.7,
  "D+": 1.3,
  D: 1,
  "D-": 0.7,
  F: 0,
};

const LETTER_SCALE =
  "4.0 scale: A+/A = 4.0, A− = 3.7, B+ = 3.3, B = 3.0, B− = 2.7, C+ = 2.3, C = 2.0, C− = 1.7, D+ = 1.3, D = 1.0, D− = 0.7, F = 0";

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function finite(value: number, label = "Result"): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is outside the representable range.`);
  return value;
}

function gradePoints(raw: string): number {
  const grade = raw.trim().toUpperCase().replace(/−/g, "-");
  const points = LETTER_POINTS[grade];
  if (points !== undefined) return points;
  const numeric = Number(grade);
  if (Number.isFinite(numeric)) {
    if (numeric < 0 || numeric > 4)
      throw new Error(`Numeric grade “${raw}” must be between 0 and 4.0.`);
    return numeric;
  }
  throw new Error(
    `Unknown grade “${raw}”. Use A–F with an optional +/− or a number from 0 to 4.0.`,
  );
}

function letterFromPercent(percent: number): string {
  if (percent >= 97) return "A+";
  if (percent >= 93) return "A";
  if (percent >= 90) return "A-";
  if (percent >= 87) return "B+";
  if (percent >= 83) return "B";
  if (percent >= 80) return "B-";
  if (percent >= 77) return "C+";
  if (percent >= 73) return "C";
  if (percent >= 70) return "C-";
  if (percent >= 67) return "D+";
  if (percent >= 63) return "D";
  if (percent >= 60) return "D-";
  return "F";
}

function classification(percent: number): string {
  if (percent >= 90) return "Outstanding";
  if (percent >= 75) return "Distinction";
  if (percent >= 60) return "First division";
  if (percent >= 50) return "Second division";
  if (percent >= 40) return "Pass";
  return "Fail";
}

function splitLines(
  raw: string,
  emptyMessage: string,
  tooManyMessage: string,
): string[] {
  const entries = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (entries.length === 0) throw new Error(emptyMessage);
  if (entries.length > 100) throw new Error(tooManyMessage);
  return entries;
}

function parsePairs(
  raw: string,
  firstLabel: string,
  secondLabel: string,
): { first: number; second: number }[] {
  const entries = splitLines(
    raw,
    `Enter at least one line with ${firstLabel} and ${secondLabel}.`,
    "Enter at most 100 lines.",
  );
  return entries.map((line, index) => {
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 2)
      throw new Error(
        `Line ${index + 1} must contain ${firstLabel} and ${secondLabel}.`,
      );
    const first = Number(parts[0]);
    const second = Number(parts[1]);
    if (!Number.isFinite(first) || !Number.isFinite(second))
      throw new Error(`Line ${index + 1} contains a non-numeric value.`);
    return { first, second };
  });
}

function parseGradeLines(raw: string): { grade: string; credits: number }[] {
  const entries = splitLines(
    raw,
    "Enter at least one course line.",
    "Enter at most 100 course lines.",
  );
  return entries.map((line, index) => {
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 2)
      throw new Error(`Course line ${index + 1} must be “grade, credits”.`);
    const credits = Number(parts[1]);
    if (!Number.isFinite(credits) || credits <= 0)
      throw new Error(`Course line ${index + 1} needs positive credits.`);
    return { grade: parts[0]!, credits };
  });
}

export const academicSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "gpa_calculator",
    name: "GPA Calculator",
    slug: "gpa",
    topic: "mathematics",
    description:
      "Compute a credit-weighted GPA from course letter grades or numeric grade points.",
    keywords: ["gpa", "grade point average", "letter grades"],
    formula: {
      id: "academic.gpa",
      expression: "GPA = Σ(grade points × credits) / Σcredits",
      variables:
        "grade = letter A–F with ± or a 0–4.0 number, credits = course credits",
      assumptions: [
        "Letter grades use the standard 4.0 scale with 0.3 steps for +/−.",
        "Credits must be positive and weight each course.",
      ],
      source: "Standard 4.0 grade point average",
    },
    fields: [
      {
        key: "courses",
        label: "Courses (grade, credits)",
        kind: "text",
        default: "A, 3\nB, 3\nA-, 4",
        rows: 4,
        hint: "One course per line: letter grade (A, B+, C−…) or numeric points, then credits.",
      },
    ],
    outputs: [
      { key: "gpa", label: "GPA", kind: "number" },
      { key: "totalCredits", label: "Total credits", kind: "number" },
      { key: "courseCount", label: "Courses", kind: "integer" },
      { key: "scale", label: "Scale used", kind: "text" },
    ],
    example: { courses: "A, 3\nB, 3\nA-, 4" },
    compute: (input) => {
      const courses = parseGradeLines(s(input, "courses"));
      let totalCredits = 0;
      let weightedPoints = 0;
      for (const course of courses) {
        const points = gradePoints(course.grade);
        totalCredits += course.credits;
        weightedPoints += points * course.credits;
      }
      return {
        gpa: round(weightedPoints / totalCredits, 2),
        totalCredits,
        courseCount: courses.length,
        scale: LETTER_SCALE,
      };
    },
  }),

  defineCalculator({
    id: "cgpa_calculator",
    name: "CGPA Calculator",
    slug: "cgpa",
    topic: "mathematics",
    description:
      "Combine semester GPAs and credits into a cumulative grade point average.",
    keywords: ["cgpa", "cumulative gpa", "semester credits"],
    formula: {
      id: "academic.cgpa",
      expression: "CGPA = Σ(semester GPA × credits) / Σcredits",
      variables: "semester GPA on any consistent scale, credits per semester",
      assumptions: [
        "Every semester GPA uses the same scale.",
        "Credits weight each semester; zero or negative credits are rejected.",
      ],
      source: "Credit-weighted grade point average",
    },
    fields: [
      {
        key: "semesters",
        label: "Semesters (GPA, credits)",
        kind: "text",
        default: "3.8, 15\n3.5, 18\n3.9, 12",
        rows: 4,
        hint: "One semester per line: GPA then credits.",
      },
    ],
    outputs: [
      { key: "cgpa", label: "CGPA", kind: "number" },
      { key: "totalCredits", label: "Total credits", kind: "number" },
      { key: "semesterCount", label: "Semesters", kind: "integer" },
      { key: "scale", label: "Scale note", kind: "text" },
    ],
    example: { semesters: "3.8, 15\n3.5, 18\n3.9, 12" },
    compute: (input) => {
      const semesters = parsePairs(
        s(input, "semesters"),
        "semester GPA",
        "credits",
      );
      let totalCredits = 0;
      let weightedPoints = 0;
      semesters.forEach((semester, index) => {
        assertRange(semester.first, 0, 10, `Semester GPA on line ${index + 1}`);
        if (!(semester.second > 0))
          throw new Error(`Credits on line ${index + 1} must be positive.`);
        totalCredits += semester.second;
        weightedPoints += semester.first * semester.second;
      });
      return {
        cgpa: round(weightedPoints / totalCredits, 2),
        totalCredits,
        semesterCount: semesters.length,
        scale:
          "Credit-weighted mean of the semester GPAs you enter; the scale (4.0, 10.0, …) is the one those GPAs use.",
      };
    },
  }),

  defineCalculator({
    id: "weighted_grade_calculator",
    name: "Weighted Grade Calculator",
    slug: "weighted-grade",
    topic: "mathematics",
    description:
      "Average assignment or exam scores by weight and convert the result to a letter grade.",
    keywords: ["weighted grade", "grade weights", "final grade"],
    formula: {
      id: "academic.weighted_grade",
      expression: "grade = Σ(score × weight) / Σweight",
      variables: "score in percent, weight in any consistent unit",
      assumptions: [
        "Weights are relative; they do not need to sum to 100.",
        "Letter bands: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F < 60 with ±3 and A+ ≥ 97.",
      ],
      source: "Weighted arithmetic mean",
    },
    fields: [
      {
        key: "entries",
        label: "Scores (score, weight)",
        kind: "text",
        default: "90, 30\n85, 50\n95, 20",
        rows: 4,
        hint: "One entry per line: score in percent, then weight.",
      },
    ],
    outputs: [
      {
        key: "weightedAverage",
        label: "Weighted average",
        kind: "number",
        unit: "%",
      },
      { key: "letterGrade", label: "Letter grade", kind: "text" },
      { key: "totalWeight", label: "Total weight", kind: "number" },
      { key: "entryCount", label: "Entries", kind: "integer" },
    ],
    example: { entries: "90, 30\n85, 50\n95, 20" },
    compute: (input) => {
      const entries = parsePairs(s(input, "entries"), "score", "weight");
      let totalWeight = 0;
      let weighted = 0;
      entries.forEach((entry, index) => {
        assertRange(entry.first, 0, 100, `Score on line ${index + 1}`);
        if (entry.second < 0)
          throw new Error(`Weight on line ${index + 1} must not be negative.`);
        totalWeight += entry.second;
        weighted += entry.first * entry.second;
      });
      if (totalWeight === 0)
        throw new Error("At least one weight must be positive.");
      const average = weighted / totalWeight;
      return {
        weightedAverage: round(average, 2),
        letterGrade: letterFromPercent(average),
        totalWeight,
        entryCount: entries.length,
      };
    },
  }),

  defineCalculator({
    id: "final_exam_grade_calculator",
    name: "Final Exam Grade Calculator",
    slug: "final-exam-grade",
    topic: "mathematics",
    description:
      "Find the final exam score you need to reach a target course grade.",
    keywords: [
      "final exam grade",
      "what do i need on the final",
      "target grade",
    ],
    formula: {
      id: "academic.final_exam_grade",
      expression: "required = (target − current × (1 − w)) / w",
      variables: "w = final exam weight as a fraction",
      assumptions: [
        "The final exam is the only remaining graded component.",
        "Scores and weights are percentages of the course grade.",
      ],
      source: "Final-grade algebra",
    },
    fields: [
      {
        key: "currentGrade",
        label: "Current grade (%)",
        kind: "number",
        default: 80,
        min: 0,
        max: 100,
      },
      {
        key: "targetGrade",
        label: "Target course grade (%)",
        kind: "number",
        default: 85,
        min: 0,
        max: 100,
      },
      {
        key: "finalWeight",
        label: "Final exam weight (%)",
        kind: "number",
        default: 30,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "requiredScore",
        label: "Required final score",
        kind: "number",
        unit: "%",
      },
      {
        key: "feasible",
        label: "Reachable with 100% or less",
        kind: "boolean",
      },
      { key: "message", label: "Summary", kind: "text" },
    ],
    example: { currentGrade: 80, targetGrade: 85, finalWeight: 30 },
    compute: (input) => {
      const current = assertRange(
        n(input, "currentGrade"),
        0,
        100,
        "Current grade",
      );
      const target = assertRange(
        n(input, "targetGrade"),
        0,
        100,
        "Target grade",
      );
      const weight = n(input, "finalWeight");
      if (!(weight > 0 && weight <= 100))
        throw new Error(
          "Final exam weight must be greater than 0 and at most 100%.",
        );
      const w = weight / 100;
      const required = (target - current * (1 - w)) / w;
      const feasible = required <= 100;
      const message = !feasible
        ? `Not reachable: the final exam would need ${round(required, 2)}%.`
        : required <= 0
          ? "Target already secured: even 0% on the final keeps it."
          : `You need ${round(required, 2)}% on the final exam.`;
      return { requiredScore: round(required, 2), feasible, message };
    },
  }),

  defineCalculator({
    id: "required_exam_score_calculator",
    name: "Required Exam Score Calculator",
    slug: "required-exam-score",
    topic: "mathematics",
    description:
      "Find the exam score needed for a target overall grade and the best grade still possible.",
    keywords: ["required exam score", "needed score", "maximum possible grade"],
    formula: {
      id: "academic.required_exam_score",
      expression:
        "required = (target − current × (1 − w)) / w; max = current × (1 − w) + 100w",
      variables: "w = exam weight as a fraction",
      assumptions: [
        "The exam is the only remaining component.",
        "The current grade already includes all completed work.",
      ],
      source: "Weighted grade algebra",
    },
    fields: [
      {
        key: "currentGrade",
        label: "Current overall grade (%)",
        kind: "number",
        default: 82,
        min: 0,
        max: 100,
      },
      {
        key: "examWeight",
        label: "Exam weight (%)",
        kind: "number",
        default: 25,
        min: 0,
        max: 100,
      },
      {
        key: "targetOverall",
        label: "Target overall grade (%)",
        kind: "number",
        default: 85,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "requiredExamScore",
        label: "Required exam score",
        kind: "number",
        unit: "%",
      },
      {
        key: "maximumPossibleOverall",
        label: "Maximum possible overall grade",
        kind: "number",
        unit: "%",
      },
      {
        key: "contributionNeeded",
        label: "Overall points still needed",
        kind: "number",
        unit: "%",
      },
      {
        key: "feasible",
        label: "Reachable with 100% or less",
        kind: "boolean",
      },
    ],
    example: { currentGrade: 82, examWeight: 25, targetOverall: 85 },
    compute: (input) => {
      const current = assertRange(
        n(input, "currentGrade"),
        0,
        100,
        "Current overall grade",
      );
      const weight = n(input, "examWeight");
      if (!(weight > 0 && weight <= 100))
        throw new Error("Exam weight must be greater than 0 and at most 100%.");
      const target = assertRange(
        n(input, "targetOverall"),
        0,
        100,
        "Target overall grade",
      );
      const w = weight / 100;
      const contribution = current * (1 - w);
      const required = (target - contribution) / w;
      return {
        requiredExamScore: round(required, 2),
        maximumPossibleOverall: round(contribution + 100 * w, 2),
        contributionNeeded: round(target - contribution, 2),
        feasible: required <= 100,
      };
    },
  }),

  defineCalculator({
    id: "grade_percentage_calculator",
    name: "Grade Percentage Calculator",
    slug: "grade-percentage",
    topic: "mathematics",
    description:
      "Convert points earned out of points possible into a percentage and letter grade.",
    keywords: ["grade percentage", "points to percent", "test score"],
    formula: {
      id: "academic.grade_percentage",
      expression: "percentage = points earned ÷ points possible × 100",
      assumptions: [
        "Letter bands: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, F < 60 with ±3 and A+ ≥ 97.",
        "Earned points above the possible total are treated as bonus.",
      ],
      source: "Percentage definition",
    },
    fields: [
      {
        key: "pointsEarned",
        label: "Points earned",
        kind: "number",
        default: 85,
        min: 0,
      },
      {
        key: "pointsPossible",
        label: "Points possible",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      { key: "percentage", label: "Percentage", kind: "number", unit: "%" },
      { key: "letterGrade", label: "Letter grade", kind: "text" },
      { key: "fraction", label: "Score", kind: "text" },
    ],
    example: { pointsEarned: 85, pointsPossible: 100 },
    compute: (input) => {
      const earned = assertNonNegative(
        n(input, "pointsEarned"),
        "Points earned",
      );
      const possible = assertPositive(
        n(input, "pointsPossible"),
        "Points possible",
      );
      const percentage = (earned / possible) * 100;
      return {
        percentage: round(percentage, 2),
        letterGrade: letterFromPercent(percentage),
        fraction: `${earned} / ${possible}`,
      };
    },
  }),

  defineCalculator({
    id: "marks_to_percentage_calculator",
    name: "Marks-to-Percentage Calculator",
    slug: "marks-to-percentage",
    topic: "mathematics",
    description:
      "Convert obtained marks into a percentage with a generic performance band.",
    keywords: ["marks to percentage", "exam marks", "score percent"],
    formula: {
      id: "academic.marks_to_percentage",
      expression: "percentage = marks ÷ total marks × 100",
      assumptions: [
        "Marks obtained cannot exceed the total marks.",
        "Bands are generic (90/75/60/50/40); institutions may differ.",
      ],
      source: "Percentage of total marks",
    },
    fields: [
      {
        key: "marks",
        label: "Marks obtained",
        kind: "number",
        default: 68,
        min: 0,
      },
      {
        key: "totalMarks",
        label: "Total marks",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      { key: "percentage", label: "Percentage", kind: "number", unit: "%" },
      { key: "lostMarks", label: "Marks lost", kind: "number" },
      { key: "classification", label: "Generic band", kind: "text" },
    ],
    example: { marks: 68, totalMarks: 100 },
    compute: (input) => {
      const marks = assertNonNegative(n(input, "marks"), "Marks obtained");
      const total = assertPositive(n(input, "totalMarks"), "Total marks");
      if (marks > total)
        throw new Error("Marks obtained must not exceed the total marks.");
      const percentage = (marks / total) * 100;
      return {
        percentage: round(percentage, 2),
        lostMarks: total - marks,
        classification: classification(percentage),
      };
    },
  }),

  defineCalculator({
    id: "percentage_to_marks_calculator",
    name: "Percentage-to-Marks Calculator",
    slug: "percentage-to-marks",
    topic: "mathematics",
    description:
      "Convert a percentage into marks out of a total, with the rounded and remaining marks.",
    keywords: ["percentage to marks", "convert percent", "score out of total"],
    formula: {
      id: "academic.percentage_to_marks",
      expression: "marks = percentage × total marks ÷ 100",
      assumptions: ["The percentage is between 0 and 100."],
      source: "Percentage definition rearranged",
    },
    fields: [
      {
        key: "percentage",
        label: "Percentage (%)",
        kind: "number",
        default: 68,
        min: 0,
        max: 100,
      },
      {
        key: "totalMarks",
        label: "Total marks",
        kind: "number",
        default: 100,
        min: 0,
      },
    ],
    outputs: [
      { key: "marks", label: "Marks", kind: "number" },
      { key: "roundedMarks", label: "Rounded marks", kind: "integer" },
      { key: "remainingMarks", label: "Remaining marks", kind: "number" },
    ],
    example: { percentage: 68, totalMarks: 100 },
    compute: (input) => {
      const percentage = assertRange(
        n(input, "percentage"),
        0,
        100,
        "Percentage",
      );
      const total = assertPositive(n(input, "totalMarks"), "Total marks");
      const marks = (percentage * total) / 100;
      return {
        marks,
        roundedMarks: Math.round(marks),
        remainingMarks: total - marks,
      };
    },
  }),

  defineCalculator({
    id: "attendance_percentage_calculator",
    name: "Attendance Percentage Calculator",
    slug: "attendance-percentage",
    topic: "mathematics",
    description:
      "Find your attendance percentage and how many more classes you can miss at a target.",
    keywords: [
      "attendance percentage",
      "how many classes can i miss",
      "75 percent attendance",
    ],
    formula: {
      id: "academic.attendance_percentage",
      expression:
        "attendance = attended ÷ held × 100; can miss = ⌊attended × 100 / target − held⌋",
      assumptions: [
        "Classes are counted whole.",
        "The target is a percentage between 0 and 100 (exclusive of 0).",
      ],
      source: "Attendance ratio",
    },
    fields: [
      {
        key: "classesAttended",
        label: "Classes attended",
        kind: "number",
        default: 42,
        min: 0,
        step: 1,
      },
      {
        key: "classesHeld",
        label: "Classes held",
        kind: "number",
        default: 50,
        min: 0,
        step: 1,
      },
      {
        key: "targetPercentage",
        label: "Target attendance (%)",
        kind: "number",
        default: 75,
        min: 0,
        max: 100,
      },
    ],
    outputs: [
      {
        key: "attendancePercentage",
        label: "Attendance",
        kind: "number",
        unit: "%",
      },
      { key: "classesMissed", label: "Classes missed", kind: "integer" },
      {
        key: "canStillMiss",
        label: "Classes you can still miss",
        kind: "integer",
      },
    ],
    example: { classesAttended: 42, classesHeld: 50, targetPercentage: 75 },
    compute: (input) => {
      const attended = assertInteger(
        assertNonNegative(n(input, "classesAttended"), "Classes attended"),
        "Classes attended",
      );
      const held = assertInteger(
        assertPositive(n(input, "classesHeld"), "Classes held"),
        "Classes held",
      );
      if (attended > held)
        throw new Error("Classes attended cannot exceed classes held.");
      const target = n(input, "targetPercentage");
      if (!(target > 0 && target <= 100))
        throw new Error(
          "Target attendance must be greater than 0 and at most 100%.",
        );
      return {
        attendancePercentage: round((attended / held) * 100, 2),
        classesMissed: held - attended,
        canStillMiss: Math.max(
          0,
          Math.floor((attended * 100) / target - held + 1e-9),
        ),
      };
    },
  }),

  defineCalculator({
    id: "required_attendance_calculator",
    name: "Required Attendance Calculator",
    slug: "required-attendance",
    topic: "mathematics",
    description:
      "Find how many of the remaining classes you must attend to reach an attendance target.",
    keywords: ["required attendance", "bunk calculator", "attendance target"],
    formula: {
      id: "academic.required_attendance",
      expression:
        "must attend = max(0, ⌈target × (held + remaining)⌉ − attended)",
      assumptions: [
        "All classes are counted whole.",
        "Remaining classes are classes not yet held.",
      ],
      source: "Attendance target planning",
    },
    fields: [
      {
        key: "classesAttended",
        label: "Classes attended",
        kind: "number",
        default: 42,
        min: 0,
        step: 1,
      },
      {
        key: "classesHeld",
        label: "Classes held",
        kind: "number",
        default: 50,
        min: 0,
        step: 1,
      },
      {
        key: "targetPercentage",
        label: "Target attendance (%)",
        kind: "number",
        default: 75,
        min: 0,
        max: 100,
      },
      {
        key: "remainingClasses",
        label: "Remaining classes",
        kind: "number",
        default: 10,
        min: 0,
        step: 1,
      },
    ],
    outputs: [
      {
        key: "mustAttend",
        label: "Remaining classes you must attend",
        kind: "integer",
      },
      {
        key: "canMiss",
        label: "Remaining classes you can miss",
        kind: "integer",
      },
      { key: "achievable", label: "Target achievable", kind: "boolean" },
      {
        key: "bestPossibleAttendance",
        label: "Best possible attendance",
        kind: "number",
        unit: "%",
      },
    ],
    example: {
      classesAttended: 42,
      classesHeld: 50,
      targetPercentage: 75,
      remainingClasses: 10,
    },
    compute: (input) => {
      const attended = assertInteger(
        assertNonNegative(n(input, "classesAttended"), "Classes attended"),
        "Classes attended",
      );
      const held = assertInteger(
        assertNonNegative(n(input, "classesHeld"), "Classes held"),
        "Classes held",
      );
      if (attended > held)
        throw new Error("Classes attended cannot exceed classes held.");
      const target = n(input, "targetPercentage");
      if (!(target > 0 && target <= 100))
        throw new Error(
          "Target attendance must be greater than 0 and at most 100%.",
        );
      const remaining = assertInteger(
        assertNonNegative(n(input, "remainingClasses"), "Remaining classes"),
        "Remaining classes",
      );
      if (held + remaining === 0)
        throw new Error("Enter at least one class held or remaining.");
      const requiredTotal = Math.ceil(
        (target / 100) * (held + remaining) - 1e-9,
      );
      const mustAttend = Math.max(0, requiredTotal - attended);
      return {
        mustAttend,
        canMiss: Math.max(0, remaining - mustAttend),
        achievable: mustAttend <= remaining,
        bestPossibleAttendance: round(
          ((attended + remaining) / (held + remaining)) * 100,
          2,
        ),
      };
    },
  }),

  defineCalculator({
    id: "study_time_calculator",
    name: "Study Time Calculator",
    slug: "study-time",
    topic: "mathematics",
    description:
      "Plan study time from topics, minutes per topic, difficulty and planned breaks.",
    keywords: ["study time", "study planner", "pomodoro planning"],
    formula: {
      id: "academic.study_time",
      expression:
        "study = topics × minutes × difficulty; total = study + breaks",
      variables: "breaks = study / 60 × break minutes per hour",
      assumptions: [
        "Difficulty multipliers are planning heuristics (easy 0.8, normal 1.0, hard 1.3, very hard 1.6), not measured data.",
        "Break time is proportional to study time.",
      ],
      source: "Study planning heuristic",
    },
    fields: [
      {
        key: "topics",
        label: "Topics or chapters",
        kind: "number",
        default: 5,
        min: 1,
        step: 1,
      },
      {
        key: "minutesPerTopic",
        label: "Minutes per topic",
        kind: "number",
        default: 40,
        min: 0,
      },
      {
        key: "difficulty",
        label: "Difficulty",
        kind: "select",
        default: "normal",
        options: ["easy", "normal", "hard", "very hard"],
      },
      {
        key: "breakMinutesPerHour",
        label: "Break minutes per study hour",
        kind: "number",
        default: 10,
        min: 0,
      },
    ],
    outputs: [
      { key: "studyMinutes", label: "Study time", kind: "number", unit: "min" },
      { key: "breakMinutes", label: "Break time", kind: "number", unit: "min" },
      { key: "totalMinutes", label: "Total time", kind: "number", unit: "min" },
      { key: "totalHours", label: "Total time", kind: "number", unit: "h" },
    ],
    example: {
      topics: 5,
      minutesPerTopic: 40,
      difficulty: "normal",
      breakMinutesPerHour: 10,
    },
    compute: (input) => {
      const topics = assertInteger(
        assertPositive(n(input, "topics"), "Topics"),
        "Topics",
      );
      const minutes = assertPositive(
        n(input, "minutesPerTopic"),
        "Minutes per topic",
      );
      const difficulty = s(input, "difficulty");
      const factors: Record<string, number> = {
        easy: 0.8,
        normal: 1,
        hard: 1.3,
        "very hard": 1.6,
      };
      const factor = factors[difficulty];
      if (factor === undefined)
        throw new Error(`Unknown difficulty “${difficulty}”.`);
      const breakMinutes = assertNonNegative(
        n(input, "breakMinutesPerHour"),
        "Break minutes",
      );
      const study = topics * minutes * factor;
      const breaks = (study / 60) * breakMinutes;
      const total = study + breaks;
      return {
        studyMinutes: round(study, 1),
        breakMinutes: round(breaks, 1),
        totalMinutes: round(total, 1),
        totalHours: round(total / 60, 2),
      };
    },
  }),

  defineCalculator({
    id: "scale_factor_calculator",
    name: "Scale Factor Calculator",
    slug: "scale-factor",
    topic: "mathematics",
    description:
      "Find the scale factor between two dimensions plus the reverse, area and volume factors.",
    keywords: ["scale factor", "enlargement", "similar figures"],
    formula: {
      id: "academic.scale_factor",
      expression: "k = new ÷ original; area = k²; volume = k³",
      assumptions: [
        "Both dimensions use the same unit.",
        "Area and volume factors apply to similar shapes.",
      ],
      source: "Similarity transformation",
    },
    fields: [
      {
        key: "originalDimension",
        label: "Original dimension (any unit)",
        kind: "number",
        default: 10,
        min: 0,
      },
      {
        key: "newDimension",
        label: "New dimension (same unit)",
        kind: "number",
        default: 25,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "scaleFactor",
        label: "Scale factor (new : original)",
        kind: "number",
      },
      { key: "reverseFactor", label: "Reverse factor", kind: "number" },
      { key: "areaFactor", label: "Area factor (k²)", kind: "number" },
      { key: "volumeFactor", label: "Volume factor (k³)", kind: "number" },
    ],
    example: { originalDimension: 10, newDimension: 25 },
    compute: (input) => {
      const original = assertPositive(
        n(input, "originalDimension"),
        "Original dimension",
      );
      const next = assertPositive(n(input, "newDimension"), "New dimension");
      const k = next / original;
      return {
        scaleFactor: k,
        reverseFactor: 1 / k,
        areaFactor: finite(k * k, "Area factor"),
        volumeFactor: finite(k * k * k, "Volume factor"),
      };
    },
  }),

  defineCalculator({
    id: "map_scale_calculator",
    name: "Map Scale Calculator",
    slug: "map-scale",
    topic: "mathematics",
    description:
      "Convert between map and real distances with a 1:N scale, in both directions.",
    keywords: ["map scale", "1:25000", "map distance"],
    formula: {
      id: "academic.map_scale",
      expression: "real = map × N; map = real ÷ N",
      variables: "map distance in cm, real distance in km, scale 1:N",
      assumptions: [
        "The map uses a uniform scale with no projection distortion.",
        "1:N means one map unit represents N real units.",
      ],
      source: "Map scale definition",
    },
    fields: [
      {
        key: "mapDistance",
        label: "Map distance (cm)",
        kind: "number",
        default: 5,
        min: 0,
      },
      {
        key: "scaleDenominator",
        label: "Map scale (1 : N)",
        kind: "number",
        default: 25000,
        min: 0,
        hint: "Enter N, for example 25000 for 1:25000.",
      },
      {
        key: "realDistance",
        label: "Real distance (km)",
        kind: "number",
        default: 10,
        min: 0,
      },
    ],
    outputs: [
      {
        key: "realDistanceMeters",
        label: "Real distance for the map distance",
        kind: "number",
        unit: "m",
      },
      {
        key: "realDistanceKilometers",
        label: "Real distance for the map distance",
        kind: "number",
        unit: "km",
      },
      {
        key: "mapDistanceForReal",
        label: "Map distance for the real distance",
        kind: "number",
        unit: "cm",
      },
      {
        key: "centimetersPerKilometer",
        label: "Map centimeters per real kilometer",
        kind: "number",
        unit: "cm/km",
      },
    ],
    example: { mapDistance: 5, scaleDenominator: 25000, realDistance: 10 },
    compute: (input) => {
      const mapDistance = assertNonNegative(
        n(input, "mapDistance"),
        "Map distance",
      );
      const scale = assertPositive(
        n(input, "scaleDenominator"),
        "Scale denominator",
      );
      const realDistance = assertNonNegative(
        n(input, "realDistance"),
        "Real distance",
      );
      const realMeters = finite((mapDistance / 100) * scale, "Real distance");
      return {
        realDistanceMeters: realMeters,
        realDistanceKilometers: realMeters / 1000,
        mapDistanceForReal: finite(
          (realDistance * 100000) / scale,
          "Map distance",
        ),
        centimetersPerKilometer: 100000 / scale,
      };
    },
  }),

  defineCalculator({
    id: "image_aspect_ratio_calculator",
    name: "Image Aspect Ratio Calculator",
    slug: "image-aspect-ratio",
    topic: "mathematics",
    description:
      "Simplify an image's width and height into an aspect ratio and detect common presets.",
    keywords: ["aspect ratio", "16:9", "image dimensions"],
    formula: {
      id: "academic.image_aspect_ratio",
      expression: "ratio = width : height, reduced by gcd(width, height)",
      assumptions: [
        "Width and height are whole pixel counts.",
        "Preset detection allows a 0.5% tolerance.",
      ],
      source: "Ratio simplification with the greatest common divisor",
    },
    fields: [
      {
        key: "width",
        label: "Width (px)",
        kind: "number",
        default: 1920,
        min: 0,
        step: 1,
      },
      {
        key: "height",
        label: "Height (px)",
        kind: "number",
        default: 1080,
        min: 0,
        step: 1,
      },
    ],
    outputs: [
      { key: "simplifiedRatio", label: "Simplified ratio", kind: "text" },
      {
        key: "decimalRatio",
        label: "Decimal ratio (width ÷ height)",
        kind: "number",
      },
      { key: "commonPreset", label: "Common preset", kind: "text" },
      { key: "orientation", label: "Orientation", kind: "text" },
      { key: "megapixels", label: "Megapixels", kind: "number", unit: "MP" },
    ],
    example: { width: 1920, height: 1080 },
    compute: (input) => {
      const width = assertPositive(
        assertInteger(n(input, "width"), "Width"),
        "Width",
      );
      const height = assertPositive(
        assertInteger(n(input, "height"), "Height"),
        "Height",
      );
      const divisor = gcd(width, height) || 1;
      const ratio = width / height;
      const presets: ReadonlyArray<[number, number, string]> = [
        [16, 9, "16:9"],
        [9, 16, "9:16"],
        [4, 3, "4:3"],
        [3, 4, "3:4"],
        [21, 9, "21:9"],
        [9, 21, "9:21"],
        [16, 10, "16:10"],
        [10, 16, "10:16"],
        [3, 2, "3:2"],
        [2, 3, "2:3"],
        [5, 4, "5:4"],
        [4, 5, "4:5"],
        [1, 1, "1:1"],
        [32, 9, "32:9"],
      ];
      const match = presets.find(
        ([w, h]) => Math.abs(ratio - w / h) <= 0.005 * (w / h),
      );
      return {
        simplifiedRatio: `${width / divisor}:${height / divisor}`,
        decimalRatio: round(ratio, 4),
        commonPreset: match ? match[2] : "No common preset",
        orientation:
          width > height ? "Landscape" : width < height ? "Portrait" : "Square",
        megapixels: round(finite((width * height) / 1e6, "Megapixels"), 2),
      };
    },
  }),

  defineCalculator({
    id: "screen_size_calculator",
    name: "Screen Size and Dimensions Calculator",
    slug: "screen-size",
    topic: "mathematics",
    description:
      "Convert a diagonal screen size and aspect ratio into width, height and area.",
    keywords: ["screen size", "monitor dimensions", "tv size"],
    formula: {
      id: "academic.screen_size",
      expression: "width = d r / √(r² + 1); height = d / √(r² + 1)",
      variables: "d = diagonal, r = width ÷ height",
      assumptions: [
        "The screen is a perfect rectangle.",
        "Aspect ratio is width : height; bezels are ignored.",
      ],
      source: "Pythagorean theorem applied to the screen diagonal",
    },
    fields: [
      {
        key: "diagonal",
        label: "Diagonal (inches)",
        kind: "number",
        default: 55,
        min: 0,
      },
      {
        key: "aspectRatio",
        label: "Aspect ratio",
        kind: "select",
        default: "16:9",
        options: ["16:9", "4:3", "21:9", "16:10", "custom"],
      },
      {
        key: "customWidth",
        label: "Custom ratio width",
        kind: "number",
        default: 16,
        min: 0,
        hint: "Used only when the aspect ratio is custom.",
      },
      {
        key: "customHeight",
        label: "Custom ratio height",
        kind: "number",
        default: 9,
        min: 0,
        hint: "Used only when the aspect ratio is custom.",
      },
    ],
    outputs: [
      { key: "widthInches", label: "Width", kind: "number", unit: "in" },
      { key: "heightInches", label: "Height", kind: "number", unit: "in" },
      { key: "widthCm", label: "Width", kind: "number", unit: "cm" },
      { key: "heightCm", label: "Height", kind: "number", unit: "cm" },
      {
        key: "areaSquareInches",
        label: "Screen area",
        kind: "number",
        unit: "in²",
      },
    ],
    example: {
      diagonal: 55,
      aspectRatio: "16:9",
      customWidth: 16,
      customHeight: 9,
    },
    compute: (input) => {
      const diagonal = assertPositive(n(input, "diagonal"), "Diagonal");
      const aspect = s(input, "aspectRatio");
      let ratio: number;
      if (aspect === "custom") {
        const customWidth = assertPositive(
          n(input, "customWidth"),
          "Custom width",
        );
        const customHeight = assertPositive(
          n(input, "customHeight"),
          "Custom height",
        );
        ratio = customWidth / customHeight;
      } else {
        const [widthText, heightText] = aspect.split(":");
        const ratioWidth = Number(widthText);
        const ratioHeight = Number(heightText);
        if (!(ratioWidth > 0 && ratioHeight > 0))
          throw new Error(`Unknown aspect ratio “${aspect}”.`);
        ratio = ratioWidth / ratioHeight;
      }
      const hypotenuse = Math.sqrt(ratio * ratio + 1);
      const width = (diagonal * ratio) / hypotenuse;
      const height = diagonal / hypotenuse;
      return {
        widthInches: width,
        heightInches: height,
        widthCm: width * 2.54,
        heightCm: height * 2.54,
        areaSquareInches: finite(width * height, "Screen area"),
      };
    },
  }),
];

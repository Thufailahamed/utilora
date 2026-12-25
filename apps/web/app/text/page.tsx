import Link from "next/link";
import { WeightText } from "@/components/home/weight-text";
import { HubPage, hubMetadata, toolGroups } from "@/components/hub/hub-page";
import "@/components/text/text-page.css";
import { ChangeBoard, TypeBoard } from "@/components/text/text-boards";
import { TextDesk } from "@/components/text/text-desk";

const DESCRIPTION =
  "Paste a text and see stray spaces, repeated lines, HTML and invisible characters marked. Fix them in one press, change case, sort, compare and count. No upload.";

export const metadata = hubMetadata(
  "text",
  "Text tools: clean, count, compare and convert text",
  DESCRIPTION,
);

const GROUPS = toolGroups("text", [
  {
    title: "Count and measure",
    description: "Words, characters, reading time and how hard it is to read.",
    tone: "ORANGE",
    tools: {
      word_counter: "123",
      character_counter: "abc",
      sentence_counter: "A.",
      paragraph_counter: "¶",
      line_counter: "≡",
      reading_time: "4′",
      speaking_time: "“4′",
      keyword_frequency: "×7",
      readability_analyzer: "A+",
      text_statistics: "Σ",
    },
  },
  {
    title: "Compare and extract",
    description: "What changed between two texts, and what is hidden in one.",
    tone: "SKY",
    tools: {
      text_diff: "±",
      text_similarity: "≈",
      extract_emails: "@",
      extract_urls: "://",
      extract_phone_numbers: "+1",
      extract_numbers: "42",
      extract_hashtags: "#",
      extract_mentions: "@me",
      extract_unique_words: "1×",
      extract_between_delimiters: "( )",
    },
  },
  {
    title: "Change the case",
    description: "For headlines, for sentences and for code.",
    tone: "YELLOW",
    tools: {
      case_converter: "Aa",
      uppercase_converter: "AA",
      lowercase_converter: "aa",
      title_case_converter: "Ti",
      sentence_case_converter: "Ab.",
      camel_case_converter: "aB",
      pascal_case_converter: "AB",
      snake_case_converter: "a_b",
      kebab_case_converter: "a-b",
      toggle_case_converter: "aA",
      capitalize_words: "A·B",
      alternate_case_converter: "aBa",
    },
  },
  {
    title: "Clean up",
    description: "Take out what should not be there, and nothing else.",
    tone: "GREEN",
    tools: {
      remove_extra_spaces: "a b",
      remove_all_whitespace: "ab",
      remove_empty_lines: "–",
      remove_duplicate_lines: "=",
      remove_line_breaks: "↵",
      remove_html_tags: "</>",
      remove_punctuation: "?!",
      remove_numbers: "0̸",
      remove_special_characters: "%&",
      remove_emojis: ":)",
      remove_accents: "é",
      unicode_normalizer: "U+",
    },
  },
  {
    title: "Rearrange",
    description: "Find, replace, sort, split and repeat.",
    tone: "PINK",
    tools: {
      find_replace: "a→b",
      regex_replace: ".*",
      reverse_text: "cba",
      reverse_words: "b a",
      reverse_lines: "↑↓",
      sort_lines: "A–Z",
      shuffle_lines: "?",
      add_line_numbers: "1.",
      add_prefix_suffix: "[a]",
      text_repeater: "aaa",
      split_text: "a|b",
      join_lines: "a+b",
    },
  },
  {
    title: "Encode and write",
    description: "Morse, binary, Markdown, speech and filler text.",
    tone: "VIOLET",
    tools: {
      text_to_binary: "01",
      binary_to_text: "01→",
      text_to_hex: "6A",
      hex_to_text: "6A→",
      text_to_ascii: "65",
      ascii_to_text: "65→",
      text_to_morse: "•–",
      morse_to_text: "•–→",
      lorem_ipsum_generator: "Lor",
      text_slug_generator: "/a-b",
      markdown_to_html: "**",
      html_to_markdown: "<b>",
      markdown_previewer: "M↓",
      text_to_speech: "“a”",
      text_encoding_converter: "UTF",
    },
  },
]);

export default function TextHome() {
  return (
    <HubPage
      id="text"
      description={DESCRIPTION}
      index={{
        title: "Every tool for words.",
        description:
          "For one exact job, or for a script or agent that repeats it.",
        placeholder: "Try “duplicate”, “morse” or “slug”",
        noun: "text tools",
        groups: GROUPS,
      }}
      privacy={{
        title: "Your words stay yours.",
        facts: [
          [
            "Nothing is sent",
            "The desk works inside this page. Your text is not uploaded, logged or saved.",
          ],
          [
            "Undo for everything",
            "Every fix and change is one step you can take back, up to fifty of them.",
          ],
          [
            "No rewriting",
            "The desk follows fixed rules. It does not guess, and no AI touches your sentences.",
          ],
          [
            "Limits, stated plainly",
            "Up to 250,000 characters at a time. Reload the page and the text is gone.",
          ],
        ],
      }}
      faqs={[
        {
          q: "What does the desk look for?",
          a: "Leftover HTML tags, double and trailing spaces, lines that appear more than once, runs of empty lines, and invisible characters such as zero-width spaces and non-breaking spaces. It also points out words typed twice, but leaves those to you.",
        },
        {
          q: "Why are words typed twice not fixed with the rest?",
          a: "Because they can be right: “she had had enough”. Press Fix next to them if they are not.",
        },
        {
          q: "How are characters counted?",
          a: "The way you see them. An emoji or an accented letter counts as one character, even when a computer stores it as several.",
        },
        {
          q: "How long is the reading time?",
          a: "It assumes 200 words a minute, a common pace for adults reading silently. The reading time tool lets you set your own.",
        },
        {
          q: "Does it check spelling or grammar?",
          a: "No. It fixes the shape of a text, not the writing.",
        },
      ]}
      also={
        <>
          Working with files instead? See <Link href="/files">file tools</Link>{" "}
          and <Link href="/pdf">PDF tools</Link>.
        </>
      }
    >
      <TextDesk />
      <section aria-labelledby="text-voices">
        <div className="ut-head">
          <h2 id="text-voices">
            <WeightText>Same words, other voice.</WeightText>
          </h2>
          <p>Type a few words. Press the version you need to copy it.</p>
        </div>
        <TypeBoard />
      </section>
      <section aria-labelledby="text-change">
        <div className="ut-head">
          <h2 id="text-change">
            <WeightText>Spot what changed.</WeightText>
          </h2>
          <p>Put in two versions. Every word that left or arrived is marked.</p>
        </div>
        <ChangeBoard />
      </section>
    </HubPage>
  );
}

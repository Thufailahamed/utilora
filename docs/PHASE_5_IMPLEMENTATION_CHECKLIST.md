# Phase 5 Implementation Checklist

Persistent status of the Text (70) and Files (40) tool divisions. Updated as
milestones complete. The canonical registry is the source of truth; this table
maps the Phase 5 catalog to published tool IDs.

**Summary: 109 of 110 catalog tools published. 1 blocked (7Z extraction).**

- Text: **70 / 70 published** (plus the pre-existing `text_encoding_converter`, for 71 text tools total).
- Files: **39 / 40 published** (plus the pre-existing `csv_inspector`, for 40 file tools total).
- Registry total: **247 tools** (144 before Phase 5 + 103 new).

## Text division (70)

### A. Text analysis and statistics (10)

| #   | Tool                          | ID                        | Status    |
| --- | ----------------------------- | ------------------------- | --------- |
| 1   | Word Counter                  | `word_counter` (existing) | Published |
| 2   | Character Counter             | `character_counter`       | Published |
| 3   | Sentence Counter              | `sentence_counter`        | Published |
| 4   | Paragraph Counter             | `paragraph_counter`       | Published |
| 5   | Line Counter                  | `line_counter`            | Published |
| 6   | Reading Time Calculator       | `reading_time`            | Published |
| 7   | Speaking Time Calculator      | `speaking_time`           | Published |
| 8   | Keyword Frequency Analyzer    | `keyword_frequency`       | Published |
| 9   | Text Readability Analyzer     | `readability_analyzer`    | Published |
| 10  | Comprehensive Text Statistics | `text_statistics`         | Published |

### B. Text case and formatting (12)

| #   | Tool                     | ID                         | Status    |
| --- | ------------------------ | -------------------------- | --------- |
| 11  | Universal Case Converter | `case_converter`           | Published |
| 12  | Uppercase Converter      | `uppercase_converter`      | Published |
| 13  | Lowercase Converter      | `lowercase_converter`      | Published |
| 14  | Title Case Converter     | `title_case_converter`     | Published |
| 15  | Sentence Case Converter  | `sentence_case_converter`  | Published |
| 16  | Camel Case Converter     | `camel_case_converter`     | Published |
| 17  | Pascal Case Converter    | `pascal_case_converter`    | Published |
| 18  | Snake Case Converter     | `snake_case_converter`     | Published |
| 19  | Kebab Case Converter     | `kebab_case_converter`     | Published |
| 20  | Toggle Case Converter    | `toggle_case_converter`    | Published |
| 21  | Capitalize Words         | `capitalize_words`         | Published |
| 22  | Alternate Case Converter | `alternate_case_converter` | Published |

### C. Text cleaning and normalization (12)

| #   | Tool                          | ID                          | Status    |
| --- | ----------------------------- | --------------------------- | --------- |
| 23  | Remove Extra Spaces           | `remove_extra_spaces`       | Published |
| 24  | Remove All Whitespace         | `remove_all_whitespace`     | Published |
| 25  | Remove Empty Lines            | `remove_empty_lines`        | Published |
| 26  | Remove Duplicate Lines        | `remove_duplicate_lines`    | Published |
| 27  | Remove Line Breaks            | `remove_line_breaks`        | Published |
| 28  | Remove HTML Tags              | `remove_html_tags`          | Published |
| 29  | Remove Punctuation            | `remove_punctuation`        | Published |
| 30  | Remove Numbers from Text      | `remove_numbers`            | Published |
| 31  | Remove Special Characters     | `remove_special_characters` | Published |
| 32  | Remove Emojis                 | `remove_emojis`             | Published |
| 33  | Remove Accents and Diacritics | `remove_accents`            | Published |
| 34  | Unicode Text Normalizer       | `unicode_normalizer`        | Published |

### D. Text manipulation (12)

| #   | Tool                       | ID                  | Status    |
| --- | -------------------------- | ------------------- | --------- |
| 35  | Find and Replace Text      | `find_replace`      | Published |
| 36  | Regular Expression Replace | `regex_replace`     | Published |
| 37  | Reverse Text               | `reverse_text`      | Published |
| 38  | Reverse Word Order         | `reverse_words`     | Published |
| 39  | Reverse Line Order         | `reverse_lines`     | Published |
| 40  | Sort Text Lines            | `sort_lines`        | Published |
| 41  | Shuffle Text Lines         | `shuffle_lines`     | Published |
| 42  | Add Line Numbers           | `add_line_numbers`  | Published |
| 43  | Add Prefix and Suffix      | `add_prefix_suffix` | Published |
| 44  | Text Repeater              | `text_repeater`     | Published |
| 45  | Split Text                 | `split_text`        | Published |
| 46  | Join Text Lines            | `join_lines`        | Published |

### E. Text extraction and comparison (10)

| #   | Tool                            | ID                           | Status    |
| --- | ------------------------------- | ---------------------------- | --------- |
| 47  | Text Difference Checker         | `text_diff` (existing)       | Published |
| 48  | Text Similarity Checker         | `text_similarity`            | Published |
| 49  | Extract Email Addresses         | `extract_emails`             | Published |
| 50  | Extract URLs                    | `extract_urls`               | Published |
| 51  | Extract Phone Number Candidates | `extract_phone_numbers`      | Published |
| 52  | Extract Numbers                 | `extract_numbers`            | Published |
| 53  | Extract Hashtags                | `extract_hashtags`           | Published |
| 54  | Extract Mentions                | `extract_mentions`           | Published |
| 55  | Extract Text Between Delimiters | `extract_between_delimiters` | Published |
| 56  | Extract Unique Words            | `extract_unique_words`       | Published |

### F. Text encoding and conversion (8)

| #   | Tool                | ID               | Status    |
| --- | ------------------- | ---------------- | --------- |
| 57  | Text to Binary      | `text_to_binary` | Published |
| 58  | Binary to Text      | `binary_to_text` | Published |
| 59  | Text to Hexadecimal | `text_to_hex`    | Published |
| 60  | Hexadecimal to Text | `hex_to_text`    | Published |
| 61  | Text to ASCII Codes | `text_to_ascii`  | Published |
| 62  | ASCII Codes to Text | `ascii_to_text`  | Published |
| 63  | Text to Morse Code  | `text_to_morse`  | Published |
| 64  | Morse Code to Text  | `morse_to_text`  | Published |

### G. Writing and practical text utilities (6)

| #   | Tool                  | ID                      | Status                                            |
| --- | --------------------- | ----------------------- | ------------------------------------------------- |
| 65  | Lorem Ipsum Generator | `lorem_ipsum_generator` | Published                                         |
| 66  | Text Slug Generator   | `text_slug_generator`   | Published                                         |
| 67  | Markdown to HTML      | `markdown_to_html`      | Published                                         |
| 68  | HTML to Markdown      | `html_to_markdown`      | Published                                         |
| 69  | Markdown Previewer    | `markdown_previewer`    | Published                                         |
| 70  | Text to Speech        | `text_to_speech`        | Published (speech plan; playback is browser-only) |

## Files division (40)

### A. Archive and compression (10)

| #   | Tool                     | ID                                 | Status                                                          |
| --- | ------------------------ | ---------------------------------- | --------------------------------------------------------------- |
| 1   | ZIP File Creator         | `archive_zip_creator` (existing)   | Published                                                       |
| 2   | ZIP File Extractor       | `archive_zip_extractor`            | Published                                                       |
| 3   | ZIP File Viewer          | `archive_zip_inspector` (existing) | Published                                                       |
| 4   | GZIP Compressor          | `gzip_compressor`                  | Published                                                       |
| 5   | GZIP Decompressor        | `gzip_decompressor`                | Published                                                       |
| 6   | TAR Archive Creator      | `tar_creator`                      | Published                                                       |
| 7   | TAR Archive Extractor    | `tar_extractor`                    | Published                                                       |
| 8   | TAR.GZ Archive Creator   | `targz_creator`                    | Published                                                       |
| 9   | TAR.GZ Archive Extractor | `targz_extractor`                  | Published                                                       |
| 10  | 7Z Archive Extractor     | `seven_zip_extractor`              | **Blocked** — no maintained 7z decoder installed; not published |

### B. File inspection and verification (8)

| #   | Tool                       | ID                         | Status    |
| --- | -------------------------- | -------------------------- | --------- |
| 11  | File Information Inspector | `file_info_inspector`      | Published |
| 12  | File Type Detector         | `file_type_detector`       | Published |
| 13  | File Extension Inspector   | `file_extension_inspector` | Published |
| 14  | File Checksum Generator    | `file_checksum`            | Published |
| 15  | File Checksum Verifier     | `file_checksum_verifier`   | Published |
| 16  | Binary File Comparison     | `binary_file_compare`      | Published |
| 17  | Duplicate File Finder      | `duplicate_file_finder`    | Published |
| 18  | File Entropy Analyzer      | `file_entropy_analyzer`    | Published |

### C. File organization and management (8)

| #   | Tool                     | ID                         | Status    |
| --- | ------------------------ | -------------------------- | --------- |
| 19  | Bulk File Renamer        | `bulk_file_renamer`        | Published |
| 20  | File Name Cleaner        | `file_name_cleaner`        | Published |
| 21  | File Name Case Converter | `file_name_case_converter` | Published |
| 22  | File Extension Renamer   | `file_extension_renamer`   | Published |
| 23  | File List Generator      | `file_list_generator`      | Published |
| 24  | File Size Analyzer       | `file_size_analyzer`       | Published |
| 25  | File Splitter            | `file_splitter`            | Published |
| 26  | File Joiner              | `file_joiner`              | Published |

### D. File encoding and binary utilities (6)

| #   | Tool                | ID                   | Status    |
| --- | ------------------- | -------------------- | --------- |
| 27  | File to Base64      | `file_to_base64`     | Published |
| 28  | Base64 to File      | `base64_to_file`     | Published |
| 29  | File to Hexadecimal | `file_to_hex`        | Published |
| 30  | Hexadecimal to File | `hex_to_file`        | Published |
| 31  | Binary File Viewer  | `binary_file_viewer` | Published |
| 32  | Hex Editor          | `hex_editor`         | Published |

### E. Document and data file conversion (8)

| #   | Tool        | ID                       | Status    |
| --- | ----------- | ------------------------ | --------- |
| 33  | CSV to JSON | `csv_to_json` (existing) | Published |
| 34  | JSON to CSV | `json_to_csv` (existing) | Published |
| 35  | CSV to TSV  | `csv_to_tsv`             | Published |
| 36  | TSV to CSV  | `tsv_to_csv`             | Published |
| 37  | CSV to XLSX | `csv_to_xlsx`            | Published |
| 38  | XLSX to CSV | `xlsx_to_csv`            | Published |
| 39  | TXT to DOCX | `txt_to_docx`            | Published |
| 40  | DOCX to TXT | `docx_to_txt`            | Published |

## Milestones

| Milestone                           | Status   | Notes                                                                                                                                       |
| ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Architecture audit               | Complete | Repository, engines, prior phase reports and dependency inventory reviewed                                                                  |
| B. Text analysis and formatting     | Complete | 21 tools (incl. existing word counter)                                                                                                      |
| C. Text cleaning and manipulation   | Complete | 24 tools                                                                                                                                    |
| D. Text extraction and comparison   | Complete | 10 tools (incl. existing text diff)                                                                                                         |
| E. Encoding and writing utilities   | Complete | 14 tools                                                                                                                                    |
| F. Archive utilities                | Partial  | 9 of 10; 7Z extraction blocked                                                                                                              |
| G. File inspection and verification | Complete | 8 tools                                                                                                                                     |
| H. File organization                | Complete | 8 tools                                                                                                                                     |
| I. Binary and encoding utilities    | Complete | 6 tools                                                                                                                                     |
| J. Document and data conversion     | Complete | 6 new tools; advanced spreadsheet/document features documented as unsupported                                                               |
| K. Integration                      | Partial  | MCP, REST API, SDK and CLI derive from the registry; connected workflows and marketing metadata not added                                   |
| L. Quality assurance                | Partial  | Typecheck, lint, format, 516 tests, web build and Chrome E2E pass; Firefox/WebKit compat, benchmarks and manual screen-reader audit pending |

## Verification evidence

See `docs/TEXT_FILE_TEST_REPORT.md`. Latest: typecheck 25/25, lint and
format clean, 516 Vitest tests passing, web build 919 static pages, Phase 5
Chrome desktop + mobile Playwright 13 passed / 1 skipped.

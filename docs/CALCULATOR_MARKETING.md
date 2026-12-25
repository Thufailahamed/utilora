# Calculator Marketing Demonstrations

The One Tool a Day series needs one deterministic, honest demonstration per
calculator. Phase 6 prepares the machine-readable metadata; it does not record
or publish any video.

## Prepared

`docs/calculator-marketing.json` is generated from the catalog by
`scripts/generate-calculator-docs.mjs`. Each entry contains:

- calculator id, name, topic and canonical URL,
- the real problem the calculator solves (the spec description),
- the demonstration input (the validated example),
- the expected result (computed from the same example),
- a video hook and tutorial title,
- a content category for scheduling.

## Not prepared

- Recorded videos, screenshots or voice-over.
- Publishing dates, social posts or ads.
- Any claim of popularity, accuracy or speed beyond the measured tests.

## Suggested format

1. **Hook (3 s):** show the problem, not the tool name.
2. **Input (5 s):** type the example values.
3. **Result (5 s):** show the result and one secondary output.
4. **Explanation (10 s):** the formula in one sentence and one assumption.
5. **Call to action:** the canonical URL.

Every demonstration uses the same example as the registry test, so the video
can never show a result the tool does not actually produce.

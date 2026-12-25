# Media Workspace

Every media tool page renders a workspace panel above the canonical calculation form. It is a lazy client chunk configured from the tool's registry metadata, so one component serves all media tools.

## Features

- **File intake:** drag-and-drop or file picker, 16 MB cap, format sniffing.
- **Preview:** `<video>` for video, `<audio>` for audio, image preview for GIF, a text editor for subtitles.
- **Metadata table:** format, kind, duration, size, dimensions and codec from `inspectMedia`.
- **Video timeline:** start/end range sliders with timecodes and a real clip export (canvas + MediaRecorder), with stop/cancel and a codec-support check.
- **Audio waveform:** Web Audio decode, peak waveform drawn on canvas, start/end selection and WAV export of the selection.
- **GIF frames:** decoded frame thumbnails with dimensions, frame count and duration.
- **Subtitle editor:** edit SRT/VTT text, see cue and word counts, shift timing and export SRT or VTT.
- **Option summary:** the tool's own configuration fields with their allowed values.
- **Status and errors:** a polite live region for results and clear alerts for failures.

## Accessibility

- Native file input and labelled controls.
- Range inputs with visible value text.
- The waveform canvas has an accessible name; the numeric selection is the accessible equivalent.
- Status messages use `role="status"`, errors `role="alert"`.
- Reduced-motion disables the spinner animation.
- Layouts reflow to 320 px.

## What it does not do

- It does not upload, share or sync media.
- It does not claim codec support the browser lacks.
- It is not the advanced Video Studio or Audio Studio; those are future phases.

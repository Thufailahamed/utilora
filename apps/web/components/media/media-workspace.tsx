"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Captions,
  Download,
  FileVideo,
  Image as ImageIcon,
  LoaderCircle,
  Play,
  ShieldCheck,
  Square,
  Upload,
  X,
} from "lucide-react";
import {
  cueStats,
  decodeGif,
  formatTimecode,
  gifFrameToRgba,
  gifSummary,
  inspectMedia,
  parseSrt,
  parseVtt,
  serializeSrt,
  serializeVtt,
  shiftCues,
  trimAudio,
  encodeWav,
  waveformPeaks,
  type PcmAudio,
} from "@utilora/media-engine";

export type MediaWorkspaceField = {
  key: string;
  label: string;
  kind: string;
  options?: readonly string[];
};

export type MediaWorkspaceProps = {
  toolId: string;
  name: string;
  category: "video" | "audio";
  fields: MediaWorkspaceField[];
};

const MAX_FILE_BYTES = 16 * 1024 * 1024;

function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const mime of [
    "video/mp4;codecs=avc1.42E01E",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ])
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  return "";
}

type GifPreview = {
  width: number;
  height: number;
  thumbnails: string[];
  frames: number;
  durationSec: number;
};

export function MediaWorkspace({
  toolId,
  name,
  category,
  fields,
}: MediaWorkspaceProps) {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dragging, setDragging] = useState(false);
  const [info, setInfo] = useState<ReturnType<typeof inspectMedia> | null>(
    null,
  );
  const [duration, setDuration] = useState(0);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [pcm, setPcm] = useState<PcmAudio | null>(null);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [gifPreview, setGifPreview] = useState<GifPreview | null>(null);
  const [subtitleText, setSubtitleText] = useState("");
  const [subtitleShift, setSubtitleShift] = useState(0);
  const [fileKind, setFileKind] = useState<"media" | "gif" | "subtitle" | null>(
    null,
  );
  const [recording, setRecording] = useState(false);
  const cancelRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveformRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
      void audioContextRef.current?.close();
    };
  }, [url]);

  const notify = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 4500);
  };

  const loadFile = useCallback(async (next: File) => {
    setError("");
    setMessage("");
    if (next.size > MAX_FILE_BYTES) {
      setError("Keep media files under 16 MB in this workspace.");
      return;
    }
    const buffer = new Uint8Array(await next.arrayBuffer());
    setFile(next);
    setBytes(buffer);
    setPcm(null);
    setWaveform([]);
    setGifPreview(null);
    setSubtitleText("");
    setInfo(null);
    setUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(next);
    });
    const lower = next.name.toLowerCase();
    // Subtitles and GIFs are not media containers: handle them directly.
    if (/\.(srt|vtt)$/.test(lower)) {
      setFileKind("subtitle");
      setSubtitleText(new TextDecoder().decode(buffer));
      return;
    }
    if (lower.endsWith(".gif")) {
      try {
        const gif = decodeGif(buffer);
        const summary = gifSummary(gif);
        const thumbnails: string[] = [];
        const canvas = document.createElement("canvas");
        canvas.width = gif.width;
        canvas.height = gif.height;
        const context = canvas.getContext("2d");
        for (const frame of gif.frames.slice(0, 8)) {
          if (!context) break;
          const rgba = gifFrameToRgba(frame, gif.width, gif.height);
          context.putImageData(
            new ImageData(new Uint8ClampedArray(rgba), gif.width, gif.height),
            0,
            0,
          );
          thumbnails.push(canvas.toDataURL("image/png"));
        }
        setGifPreview({
          width: gif.width,
          height: gif.height,
          thumbnails,
          frames: summary.frames,
          durationSec: summary.durationSec,
        });
        setFileKind("gif");
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "This GIF could not be read.",
        );
      }
      return;
    }
    setFileKind("media");
    try {
      const inspection = inspectMedia(buffer, {
        name: next.name,
        mime: next.type,
      });
      setInfo(inspection);
      setDuration(inspection.durationSec ?? 0);
      setSelection({ start: 0, end: inspection.durationSec ?? 0 });
    } catch (caught) {
      setInfo(null);
      setError(
        caught instanceof Error
          ? caught.message
          : "This file could not be read.",
      );
    }
  }, []);

  const decodeAudio = useCallback(async () => {
    if (!bytes) return;
    setError("");
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) throw new Error("This browser has no Web Audio support.");
      const context = audioContextRef.current ?? new Ctx();
      audioContextRef.current = context;
      const buffer = await context.decodeAudioData(bytes.slice().buffer);
      const channels = Array.from(
        { length: buffer.numberOfChannels },
        (_, index) => buffer.getChannelData(index).slice(),
      );
      const decoded: PcmAudio = {
        sampleRate: buffer.sampleRate,
        channels,
        length: buffer.length,
      };
      setPcm(decoded);
      const peaks = waveformPeaks(decoded, 320);
      setWaveform(peaks);
      setDuration(buffer.duration);
      setSelection({ start: 0, end: Math.round(buffer.duration * 100) / 100 });
      drawWaveform(peaks);
      notify(
        `Decoded ${buffer.numberOfChannels} channel(s) at ${buffer.sampleRate} Hz.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `Could not decode this audio locally: ${caught.message}`
          : "Could not decode this audio locally.",
      );
    }
  }, [bytes]);

  const drawWaveform = (peaks: number[]) => {
    const canvas = waveformRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = canvas.width;
    const height = canvas.height;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#d3fa72";
    const bar = width / peaks.length;
    peaks.forEach((peak, index) => {
      const barHeight = Math.max(2, peak * height);
      context.fillRect(
        index * bar + 1,
        (height - barHeight) / 2,
        Math.max(1, bar - 2),
        barHeight,
      );
    });
  };

  const exportAudioSelection = () => {
    if (!pcm) return;
    try {
      if (selection.end <= selection.start)
        throw new Error("Choose a selection first.");
      const trimmed = trimAudio(pcm, selection.start, selection.end);
      const wav = encodeWav(trimmed);
      downloadBytes(wav, `${toolId}-selection.wav`, "audio/wav");
      notify(
        `Exported ${(trimmed.length / trimmed.sampleRate).toFixed(2)} s as WAV.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not export the selection.",
      );
    }
  };

  const exportVideoClip = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (!(selection.end > selection.start)) {
      setError("Choose a clip range first.");
      return;
    }
    const mime = pickRecorderMime();
    if (!mime) {
      setError(
        "This browser cannot record the edited video. Chrome, Edge and Safari support MediaRecorder; try one of them.",
      );
      return;
    }
    setError("");
    setRecording(true);
    cancelRef.current = false;
    try {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      const stream = canvas.captureStream(24);
      try {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          const audioContext = audioContextRef.current ?? new Ctx();
          audioContextRef.current = audioContext;
          const source =
            audioSourceRef.current ??
            audioContext.createMediaElementSource(video);
          audioSourceRef.current = source;
          const destination = audioContext.createMediaStreamDestination();
          source.connect(destination);
          for (const track of destination.stream.getAudioTracks())
            stream.addTrack(track);
        }
      } catch {
        // Video-only export still works without the audio track.
      }
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 2_500_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });
      await new Promise<void>((resolve) => {
        if (Math.abs(video.currentTime - selection.start) < 0.05) {
          resolve();
          return;
        }
        video.addEventListener("seeked", () => resolve(), { once: true });
        video.currentTime = selection.start;
      });
      recorder.start(250);
      await video.play();
      await new Promise<void>((resolve) => {
        const draw = () => {
          if (
            !video ||
            cancelRef.current ||
            video.currentTime >= selection.end ||
            video.ended
          ) {
            resolve();
            return;
          }
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          requestAnimationFrame(draw);
        };
        draw();
      });
      video.pause();
      recorder.stop();
      await stopped;
      const blob = new Blob(chunks, { type: mime.split(";")[0] });
      if (blob.size === 0)
        throw new Error("The recording was empty. Try a longer range.");
      const extension = mime.includes("mp4") ? "mp4" : "webm";
      const anchor = document.createElement("a");
      const blobUrl = URL.createObjectURL(blob);
      anchor.href = blobUrl;
      anchor.download = `${toolId}-clip.${extension}`;
      anchor.click();
      URL.revokeObjectURL(blobUrl);
      notify(
        `Exported ${(blob.size / 1024).toFixed(0)} KB ${extension.toUpperCase()} clip (${mime.split(";")[0]}).`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not record the clip.",
      );
    } finally {
      setRecording(false);
    }
  };

  const subtitleCues = useMemo(() => {
    if (!subtitleText.trim()) return null;
    try {
      return /^\uFEFF?WEBVTT/.test(subtitleText)
        ? parseVtt(subtitleText)
        : parseSrt(subtitleText);
    } catch {
      return null;
    }
  }, [subtitleText]);

  const exportSubtitle = (format: "srt" | "vtt") => {
    if (!subtitleCues) {
      setError("Paste or open a valid SRT or WebVTT file first.");
      return;
    }
    const cues =
      subtitleShift !== 0
        ? shiftCues(subtitleCues, subtitleShift * 1000)
        : subtitleCues;
    const text = format === "srt" ? serializeSrt(cues) : serializeVtt(cues);
    downloadBytes(
      new TextEncoder().encode(text),
      `${toolId}.${format}`,
      format === "srt" ? "application/x-subrip" : "text/vtt",
    );
    notify(`Exported ${cues.length} cues as ${format.toUpperCase()}.`);
  };

  const isAudio =
    fileKind === "media" && (category === "audio" || info?.kind === "audio");
  const isVideo = fileKind === "media" && info?.kind === "video";
  const isGif = fileKind === "gif";
  const isSubtitle = fileKind === "subtitle";

  return (
    <section
      className="daily-panel media-panel"
      aria-labelledby={`media-${toolId}`}
    >
      <header className="daily-panel-head">
        <div>
          <p className="eyebrow">Media workspace</p>
          <h2 id={`media-${toolId}`}>{name} preview and editor</h2>
          <p className="muted">
            Files stay on this device. Previews and exports are generated
            locally.
          </p>
        </div>
      </header>

      <div
        className={dragging ? "media-drop is-dragging" : "media-drop"}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const dropped = event.dataTransfer.files[0];
          if (dropped) void loadFile(dropped);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={
            category === "video"
              ? "video/*,audio/*,image/gif,.srt,.vtt"
              : "audio/*,video/*"
          }
          hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            if (chosen) void loadFile(chosen);
          }}
        />
        <Upload size={22} aria-hidden="true" />
        <p>
          <strong>Drop a media file here</strong> or{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => fileInputRef.current?.click()}
          >
            choose a file
          </button>
          .
        </p>
        <p className="muted">
          Up to 16 MB. WAV, MP3, M4A, OGG, FLAC, MP4, MOV, WebM, GIF, SRT and
          VTT are read as your browser allows.
        </p>
      </div>

      {error && (
        <p className="daily-error" role="alert">
          {error}
        </p>
      )}

      {file && (
        <div className="media-file-bar">
          <FileVideo size={16} aria-hidden="true" />
          <strong className="media-file-name">{file.name}</strong>
          <span className="muted">{(file.size / 1024).toFixed(1)} KB</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Remove file"
            onClick={() => {
              setFile(null);
              setBytes(null);
              setInfo(null);
              setPcm(null);
              setWaveform([]);
              setGifPreview(null);
              setSubtitleText("");
              setFileKind(null);
              if (url) URL.revokeObjectURL(url);
              setUrl("");
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {info && (
        <dl className="media-meta-grid">
          <div>
            <dt>Format</dt>
            <dd>{info.format.toUpperCase()}</dd>
          </div>
          <div>
            <dt>Kind</dt>
            <dd>{info.kind}</dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>
              {info.durationSec
                ? `${info.durationSec.toFixed(2)} s`
                : "unknown"}
            </dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{(info.size / 1024).toFixed(1)} KB</dd>
          </div>
          <div>
            <dt>Dimensions</dt>
            <dd>
              {info.video ? `${info.video.width}×${info.video.height}` : "—"}
            </dd>
          </div>
          <div>
            <dt>Codec</dt>
            <dd>{info.video?.codec ?? info.audio?.codec ?? "unknown"}</dd>
          </div>
        </dl>
      )}

      {url && !isSubtitle && (
        <div className="media-preview">
          {isVideo ? (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              preload="metadata"
            />
          ) : isAudio ? (
            <audio src={url} controls preload="metadata" />
          ) : isGif ? (
            <img src={url} alt="GIF preview" />
          ) : (
            <p className="muted">No visual preview for this format.</p>
          )}
        </div>
      )}

      {isVideo && duration > 0 && (
        <div className="media-timeline">
          <h3>
            <Play size={15} aria-hidden="true" /> Clip range
          </h3>
          <div className="media-range-row">
            <label>
              <span>
                Start {formatTimecode(selection.start, { millis: true })}
              </span>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.05}
                value={selection.start}
                onChange={(event) =>
                  setSelection((current) => ({
                    ...current,
                    start: Math.min(
                      Number(event.target.value),
                      current.end - 0.1,
                    ),
                  }))
                }
              />
            </label>
            <label>
              <span>End {formatTimecode(selection.end, { millis: true })}</span>
              <input
                type="range"
                min={0}
                max={duration}
                step={0.05}
                value={selection.end}
                onChange={(event) =>
                  setSelection((current) => ({
                    ...current,
                    end: Math.max(
                      Number(event.target.value),
                      current.start + 0.1,
                    ),
                  }))
                }
              />
            </label>
          </div>
          <div className="daily-timer-controls">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void exportVideoClip()}
              disabled={recording}
            >
              {recording ? (
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
              ) : (
                <Download size={16} aria-hidden="true" />
              )}
              {recording ? "Recording…" : "Export clip"}
            </button>
            {recording && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  cancelRef.current = true;
                }}
              >
                <Square size={16} aria-hidden="true" /> Stop
              </button>
            )}
          </div>
          <canvas ref={canvasRef} className="sr-only" aria-hidden="true" />
          <p className="daily-limitation">
            Clip export re-records the video in real time in your browser
            (canvas + MediaRecorder). The output format depends on your browser;
            keep the tab visible while it records.
          </p>
        </div>
      )}

      {isAudio && (
        <div className="media-waveform">
          <div className="daily-timer-controls">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void decodeAudio()}
              disabled={!bytes}
            >
              <AudioLines size={16} aria-hidden="true" /> Decode and draw
              waveform
            </button>
          </div>
          <canvas
            ref={waveformRef}
            width={720}
            height={120}
            className="media-waveform-canvas"
            aria-label="Audio waveform"
            role="img"
          />
          {pcm && (
            <>
              <div className="media-range-row">
                <label>
                  <span>Start {selection.start.toFixed(2)} s</span>
                  <input
                    type="range"
                    min={0}
                    max={pcm.length / pcm.sampleRate}
                    step={0.01}
                    value={selection.start}
                    onChange={(event) =>
                      setSelection((current) => ({
                        ...current,
                        start: Math.min(
                          Number(event.target.value),
                          current.end - 0.05,
                        ),
                      }))
                    }
                  />
                </label>
                <label>
                  <span>End {selection.end.toFixed(2)} s</span>
                  <input
                    type="range"
                    min={0}
                    max={pcm.length / pcm.sampleRate}
                    step={0.01}
                    value={selection.end}
                    onChange={(event) =>
                      setSelection((current) => ({
                        ...current,
                        end: Math.max(
                          Number(event.target.value),
                          current.start + 0.05,
                        ),
                      }))
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                className="button button-secondary"
                onClick={exportAudioSelection}
              >
                <Download size={16} aria-hidden="true" /> Export selection as
                WAV
              </button>
              <p className="muted">
                {pcm.channels.length} channel(s) · {pcm.sampleRate} Hz ·{" "}
                {(pcm.length / pcm.sampleRate).toFixed(2)} s decoded
              </p>
            </>
          )}
          {waveform.length > 0 && (
            <span className="sr-only">
              {waveform.length} waveform buckets drawn.
            </span>
          )}
        </div>
      )}

      {isGif && gifPreview && (
        <div className="media-gif">
          <h3>
            <ImageIcon size={15} aria-hidden="true" /> {gifPreview.frames}{" "}
            frames · {gifPreview.durationSec} s · {gifPreview.width}×
            {gifPreview.height}
          </h3>
          <div className="media-gif-strip">
            {gifPreview.thumbnails.map((thumbnail, index) => (
              <img
                key={index}
                src={thumbnail}
                alt={`GIF frame ${index + 1}`}
                width={64}
                height={64}
              />
            ))}
          </div>
        </div>
      )}

      {(isSubtitle || subtitleText) && (
        <div className="media-subtitles">
          <h3>
            <Captions size={15} aria-hidden="true" /> Subtitle editor
          </h3>
          <textarea
            rows={8}
            value={subtitleText}
            onChange={(event) => setSubtitleText(event.target.value)}
            aria-label="Subtitle text"
          />
          <div className="media-subtitle-actions">
            <span className="muted">
              {subtitleCues
                ? `${cueStats(subtitleCues).cues} cues · ${cueStats(subtitleCues).words} words`
                : "Waiting for valid SRT or VTT"}
            </span>
            <label className="daily-mini-field">
              <span>Shift (s)</span>
              <input
                type="number"
                step={0.5}
                value={subtitleShift}
                onChange={(event) =>
                  setSubtitleShift(Number(event.target.value))
                }
              />
            </label>
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() => exportSubtitle("srt")}
            >
              Export SRT
            </button>
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() => exportSubtitle("vtt")}
            >
              Export VTT
            </button>
          </div>
        </div>
      )}

      {fields.filter((field) => field.kind !== "file").length > 0 && (
        <details className="media-options">
          <summary>Options this tool accepts</summary>
          <ul>
            {fields
              .filter((field) => field.kind !== "file")
              .map((field) => (
                <li key={field.key}>
                  <strong>{field.label}</strong>
                  {field.options ? (
                    <span className="muted"> · {field.options.join(", ")}</span>
                  ) : null}
                </li>
              ))}
          </ul>
        </details>
      )}

      <p className="daily-privacy-note">
        <ShieldCheck size={13} aria-hidden="true" /> Processing stays in this
        browser. Object URLs are released when you remove a file or leave the
        page.
      </p>
      <p className="daily-message" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}

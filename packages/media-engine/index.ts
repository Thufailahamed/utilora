import { detectFileFormat, toUint8Array } from "@utilora/file-core";

export const MEDIA_ENGINE_CAPABILITIES = {
  ffmpegWasm: false,
  notes: [
    "FFmpeg.wasm is not installed or globally loaded in Phase 2; no heavy media bundle is shipped.",
    "Container metadata inspection is implemented for WAV, MP3, MP4/M4A/MOV, OGG and FLAC.",
    "WAV PCM trimming is the single lightweight reference media operation.",
    "WebM/Matroska metadata falls back to the browser media element adapter when available.",
    "Codec availability differs by browser; use detectMediaCapabilities() instead of browser names.",
  ],
  licenses: ["No third-party media dependency is bundled in this package."],
} as const;

export type AudioTrackInfo = {
  codec: string;
  sampleRate: number | null;
  channels: number | null;
  bitDepth: number | null;
  bitrate: number | null;
};

export type VideoTrackInfo = {
  codec: string;
  width: number;
  height: number;
  frameRate: number | null;
};

export type MediaInspection = {
  format: string;
  mime: string;
  kind: "audio" | "video" | "unknown";
  size: number;
  durationSec: number | null;
  bitrate: number | null;
  audio: AudioTrackInfo | null;
  video: VideoTrackInfo | null;
  metadata: { title?: string; artist?: string; album?: string; track?: string };
  warnings: string[];
};

function ascii(bytes: Uint8Array, start: number, length: number) {
  let out = "";
  for (let i = 0; i < length && start + i < bytes.length; i++)
    out += String.fromCharCode(bytes[start + i]!);
  return out;
}

function u16le(bytes: Uint8Array, offset: number) {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}
function u32le(bytes: Uint8Array, offset: number) {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}
function u16be(bytes: Uint8Array, offset: number) {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}
function u32be(bytes: Uint8Array, offset: number) {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}
function u64be(bytes: Uint8Array, offset: number) {
  return u32be(bytes, offset) * 2 ** 32 + u32be(bytes, offset + 4);
}

type WavInfo = {
  audioFormat: number;
  channels: number;
  sampleRate: number;
  byteRate: number;
  blockAlign: number;
  bitsPerSample: number;
  dataOffset: number;
  dataSize: number;
};

function parseWav(bytes: Uint8Array): WavInfo {
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WAVE")
    throw new Error("Invalid WAV header.");
  let offset = 12;
  let fmt: Omit<WavInfo, "dataOffset" | "dataSize"> | null = null;
  let dataOffset = 0;
  let dataSize = 0;
  while (offset + 8 <= bytes.length) {
    const id = ascii(bytes, offset, 4);
    const size = u32le(bytes, offset + 4);
    const start = offset + 8;
    if (start + size > bytes.length) {
      if (id === "data") {
        dataOffset = start;
        dataSize = bytes.length - start;
        break;
      }
      throw new Error("WAV chunk is out of bounds.");
    }
    if (id === "fmt ") {
      if (size < 16) throw new Error("WAV fmt chunk is too short.");
      fmt = {
        audioFormat: u16le(bytes, start),
        channels: u16le(bytes, start + 2),
        sampleRate: u32le(bytes, start + 4),
        byteRate: u32le(bytes, start + 8),
        blockAlign: u16le(bytes, start + 12),
        bitsPerSample: u16le(bytes, start + 14),
      };
    } else if (id === "data") {
      dataOffset = start;
      dataSize = size;
    }
    offset = start + size + (size % 2);
  }
  if (!fmt || !dataOffset)
    throw new Error("WAV is missing fmt or data chunks.");
  return { ...fmt, dataOffset, dataSize };
}

function parseId3v2(bytes: Uint8Array) {
  const metadata: MediaInspection["metadata"] = {};
  if (ascii(bytes, 0, 3) !== "ID3" || bytes.length < 10)
    return { metadata, offset: 0 };
  const version = bytes[3]!;
  const flags = bytes[5]!;
  const size =
    ((bytes[6]! & 0x7f) << 21) |
    ((bytes[7]! & 0x7f) << 14) |
    ((bytes[8]! & 0x7f) << 7) |
    (bytes[9]! & 0x7f);
  let offset = 10;
  const end = Math.min(bytes.length, 10 + size);
  if (flags & 0x40) {
    // Extended header
    if (offset + 4 > end) return { metadata, offset: end };
    const extSize =
      version === 4
        ? ((bytes[offset]! & 0x7f) << 21) |
          ((bytes[offset + 1]! & 0x7f) << 14) |
          ((bytes[offset + 2]! & 0x7f) << 7) |
          (bytes[offset + 3]! & 0x7f)
        : u32be(bytes, offset);
    offset += version === 4 ? extSize : extSize + 4;
  }
  while (offset + 10 <= end) {
    const id = ascii(bytes, offset, 4);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const frameSize =
      version === 4
        ? ((bytes[offset + 4]! & 0x7f) << 21) |
          ((bytes[offset + 5]! & 0x7f) << 14) |
          ((bytes[offset + 6]! & 0x7f) << 7) |
          (bytes[offset + 7]! & 0x7f)
        : u32be(bytes, offset + 4);
    const start = offset + 10;
    if (frameSize <= 0 || start + frameSize > end) break;
    const map: Record<string, keyof MediaInspection["metadata"]> = {
      TIT2: "title",
      TPE1: "artist",
      TALB: "album",
      TRCK: "track",
    };
    const key = map[id];
    if (key) {
      const slice = bytes.subarray(start, start + frameSize);
      if (slice[0] === 1 && slice.length > 2) {
        // UTF-16 with BOM
        const little = slice[1] === 0xff && slice[2] === 0xfe;
        const body = slice.subarray(3);
        let text = "";
        for (let i = 0; i + 1 < body.length; i += 2) {
          const code = little
            ? body[i]! | (body[i + 1]! << 8)
            : (body[i]! << 8) | body[i + 1]!;
          if (code === 0) break;
          text += String.fromCharCode(code);
        }
        metadata[key] = text.slice(0, 200);
      } else if (slice[0] === 3 || slice[0] === 0) {
        const decoded = new TextDecoder("utf-8", { fatal: false }).decode(
          slice.subarray(1),
        );
        metadata[key] = decoded.replace(/\0+$/u, "").slice(0, 200);
      }
    }
    offset = start + frameSize;
  }
  return { metadata, offset: Math.min(bytes.length, 10 + size) };
}

const MP3_BITRATES: Record<string, number[]> = {
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  "2-3": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const MP3_SAMPLE_RATES: Record<number, number[]> = {
  3: [44100, 48000, 32000], // MPEG1
  2: [22050, 24000, 16000], // MPEG2
  0: [11025, 12000, 8000], // MPEG2.5
};

function parseMp3(bytes: Uint8Array) {
  const { metadata, offset: afterId3 } = parseId3v2(bytes);
  let offset = afterId3;
  if (
    bytes[offset] === 0x49 &&
    bytes[offset + 1] === 0x44 &&
    bytes[offset + 2] === 0x33
  ) {
    // ID3v2.4 footer/unknown tag; skip safely by scanning.
    offset += 10;
  }
  while (
    offset + 4 <= bytes.length &&
    !(bytes[offset] === 0xff && (bytes[offset + 1]! & 0xe0) === 0xe0)
  )
    offset++;
  if (offset + 4 > bytes.length) throw new Error("MP3 frame header not found.");
  const b1 = bytes[offset + 1]!;
  const b2 = bytes[offset + 2]!;
  const b3 = bytes[offset + 3]!;
  const versionBits = (b1 >> 3) & 3;
  const layerBits = (b1 >> 1) & 3;
  const bitrateIndex = b2 >> 4;
  const sampleIndex = (b2 >> 2) & 3;
  const channelMode = b3 >> 6;
  const version = versionBits === 3 ? 1 : versionBits === 0 ? 25 : 2;
  const layerKey = layerBits === 3 ? 1 : layerBits === 2 ? 2 : 3;
  const bitrateTable =
    MP3_BITRATES[`${version === 1 ? 1 : 2}-${layerKey}`] ??
    MP3_BITRATES["1-3"]!;
  const sampleTable = MP3_SAMPLE_RATES[versionBits] ?? MP3_SAMPLE_RATES[3]!;
  const bitrate = (bitrateTable[bitrateIndex] ?? 0) * 1000;
  const sampleRate = sampleTable[sampleIndex] ?? 0;
  if (!bitrate || !sampleRate) throw new Error("Unsupported MP3 frame header.");
  const channels = channelMode === 3 ? 1 : 2;
  const audioBytes = Math.max(0, bytes.length - afterId3);
  const durationSec = (audioBytes * 8) / bitrate;
  return {
    durationSec,
    bitrate,
    audio: {
      codec: "MP3",
      sampleRate,
      channels,
      bitDepth: null,
      bitrate,
    },
    metadata,
  };
}

function parseFlac(bytes: Uint8Array) {
  if (ascii(bytes, 0, 4) !== "fLaC") throw new Error("Invalid FLAC header.");
  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset]!;
    const last = Boolean(header & 0x80);
    const type = header & 0x7f;
    const length =
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!;
    const start = offset + 4;
    if (start + length > bytes.length)
      throw new Error("FLAC metadata block is out of bounds.");
    if (type === 0 && length >= 34) {
      // STREAMINFO: 16 bits min/max block, 24 min/max frame, then 20+3+5+36+128 bits.
      let bitOffset = start * 8 + 80;
      const readBits = (count: number) => {
        let value = 0;
        for (let i = 0; i < count; i++) {
          const byte = bytes[Math.floor(bitOffset / 8)]!;
          const bit = (byte >> (7 - (bitOffset % 8))) & 1;
          value = value * 2 + bit;
          bitOffset++;
        }
        return value;
      };
      const sampleRate = readBits(20);
      const channels = readBits(3) + 1;
      const bitsPerSample = readBits(5) + 1;
      const totalSamples = readBits(36);
      const durationSec = sampleRate ? totalSamples / sampleRate : null;
      return {
        durationSec,
        audio: {
          codec: "FLAC",
          sampleRate,
          channels,
          bitDepth: bitsPerSample,
          bitrate: durationSec
            ? Math.round((bytes.length * 8) / durationSec)
            : null,
        },
        metadata: {},
      };
    }
    if (last) break;
    offset = start + length;
  }
  throw new Error("FLAC STREAMINFO block not found.");
}

function parseOgg(bytes: Uint8Array) {
  if (ascii(bytes, 0, 4) !== "OggS") throw new Error("Invalid Ogg header.");
  const payloadStart = 27 + bytes[26]!;
  const codec =
    ascii(bytes, payloadStart, 8) === "OpusHead"
      ? "Opus"
      : bytes[payloadStart] === 1 &&
          ascii(bytes, payloadStart + 1, 6) === "vorbis"
        ? "Vorbis"
        : "Unknown";
  let sampleRate: number | null = null;
  let channels: number | null = null;
  if (codec === "Opus") {
    channels = bytes[payloadStart + 9] ?? null;
    // Opus granule is always 48 kHz.
    sampleRate = 48000;
  } else if (codec === "Vorbis") {
    channels = bytes[payloadStart + 11] ?? null;
    sampleRate = u32le(bytes, payloadStart + 12);
  }
  // Last page granule position.
  let lastGranule = 0;
  const searchStart = Math.max(0, bytes.length - 65_536);
  for (let i = bytes.length - 27; i >= searchStart; i--) {
    if (
      bytes[i] === 0x4f &&
      bytes[i + 1] === 0x67 &&
      bytes[i + 2] === 0x67 &&
      bytes[i + 3] === 0x53
    ) {
      const low = u32le(bytes, i + 6);
      const high = u32le(bytes, i + 10);
      lastGranule = high * 2 ** 32 + low;
      break;
    }
  }
  const durationSec =
    sampleRate && lastGranule ? lastGranule / sampleRate : null;
  return {
    durationSec,
    audio: {
      codec,
      sampleRate,
      channels,
      bitDepth: null,
      bitrate: durationSec
        ? Math.round((bytes.length * 8) / durationSec)
        : null,
    },
    metadata: {},
  };
}

/* ISO BMFF (MP4/M4A/MOV) */

type Mp4Track = {
  handler: string | null;
  codec: string | null;
  width: number;
  height: number;
  sampleRate: number | null;
  channels: number | null;
  durationSec: number | null;
};

function readBoxes(bytes: Uint8Array, start: number, end: number) {
  const boxes: {
    type: string;
    start: number;
    contentStart: number;
    end: number;
  }[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = u32be(bytes, offset);
    const type = ascii(bytes, offset + 4, 4);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > end) break;
      size = u64be(bytes, offset + 8);
      header = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < header || offset + size > end) break;
    boxes.push({
      type,
      start: offset,
      contentStart: offset + header,
      end: offset + size,
    });
    offset += size;
  }
  return boxes;
}

function parseMp4(bytes: Uint8Array) {
  const top = readBoxes(bytes, 0, bytes.length);
  const moov = top.find((box) => box.type === "moov");
  if (!moov) throw new Error("MP4 moov box not found.");
  let durationSec: number | null = null;
  let bitrate: number | null = null;
  const tracks: Mp4Track[] = [];
  for (const box of readBoxes(bytes, moov.contentStart, moov.end)) {
    if (box.type === "mvhd") {
      const version = bytes[box.contentStart]!;
      const offset = box.contentStart + 4;
      const timescale =
        version === 1 ? u32be(bytes, offset + 16) : u32be(bytes, offset + 8);
      const duration =
        version === 1 ? u64be(bytes, offset + 20) : u32be(bytes, offset + 12);
      if (timescale) durationSec = duration / timescale;
    } else if (box.type === "trak") {
      const track: Mp4Track = {
        handler: null,
        codec: null,
        width: 0,
        height: 0,
        sampleRate: null,
        channels: null,
        durationSec: null,
      };
      const trakBoxes = readBoxes(bytes, box.contentStart, box.end);
      const tkhd = trakBoxes.find((item) => item.type === "tkhd");
      if (tkhd) {
        track.width = u32be(bytes, tkhd.end - 8) / 65536;
        track.height = u32be(bytes, tkhd.end - 4) / 65536;
      }
      const mdia = trakBoxes.find((item) => item.type === "mdia");
      if (mdia) {
        for (const mdiaBox of readBoxes(bytes, mdia.contentStart, mdia.end)) {
          if (mdiaBox.type === "hdlr") {
            track.handler = ascii(bytes, mdiaBox.contentStart + 8, 4);
          } else if (mdiaBox.type === "mdhd") {
            const version = bytes[mdiaBox.contentStart]!;
            const offset = mdiaBox.contentStart + 4;
            const timescale =
              version === 1
                ? u32be(bytes, offset + 16)
                : u32be(bytes, offset + 8);
            const duration =
              version === 1
                ? u64be(bytes, offset + 20)
                : u32be(bytes, offset + 12);
            if (timescale) track.durationSec = duration / timescale;
          } else if (mdiaBox.type === "minf") {
            const stbl = readBoxes(
              bytes,
              mdiaBox.contentStart,
              mdiaBox.end,
            ).find((item) => item.type === "stbl");
            if (stbl) {
              const stsd = readBoxes(bytes, stbl.contentStart, stbl.end).find(
                (item) => item.type === "stsd",
              );
              if (stsd && stsd.contentStart + 16 <= stsd.end) {
                // entry count at +4, first entry size at +8, format at +12
                const format = ascii(bytes, stsd.contentStart + 12, 4);
                track.codec = format.trim();
                const entryStart = stsd.contentStart + 16;
                if (track.handler === "soun" && entryStart + 28 <= stsd.end) {
                  track.channels = u16be(bytes, entryStart + 16);
                  track.sampleRate = u32be(bytes, entryStart + 24) / 65536;
                }
              }
            }
          }
        }
      }
      if (track.durationSec === null) track.durationSec = durationSec;
      tracks.push(track);
    }
  }
  const videoTrack = tracks.find((track) => track.handler === "vide");
  const audioTrack = tracks.find((track) => track.handler === "soun");
  if (durationSec) bitrate = Math.round((bytes.length * 8) / durationSec);
  const metadata: MediaInspection["metadata"] = {};
  for (const box of readBoxes(bytes, moov.contentStart, moov.end)) {
    if (box.type === "udta") {
      // Best-effort iTunes-style metadata is intentionally skipped (bounded parser).
    }
  }
  return {
    durationSec,
    bitrate,
    audio: audioTrack
      ? {
          codec: audioTrack.codec ?? "Unknown",
          sampleRate: audioTrack.sampleRate,
          channels: audioTrack.channels,
          bitDepth: null,
          bitrate: null,
        }
      : null,
    video: videoTrack
      ? {
          codec: videoTrack.codec ?? "Unknown",
          width: Math.round(videoTrack.width),
          height: Math.round(videoTrack.height),
          frameRate: null,
        }
      : null,
    metadata,
  };
}

/** Inspect local media bytes without decoding audio/video samples. */
export function inspectMedia(
  input: Uint8Array | ArrayLike<number>,
  hints: { name?: string; mime?: string } = {},
): MediaInspection {
  const bytes = toUint8Array(input);
  const detected = detectFileFormat({
    bytes,
    name: hints.name,
    mime: hints.mime,
  });
  const warnings: string[] = [];
  const base = {
    format: detected.format,
    mime: detected.mime,
    size: bytes.length,
    metadata: {} as MediaInspection["metadata"],
  };
  try {
    if (detected.format === "wav") {
      const info = parseWav(bytes);
      const durationSec = info.byteRate ? info.dataSize / info.byteRate : null;
      const codec =
        info.audioFormat === 1
          ? "PCM"
          : info.audioFormat === 3
            ? "IEEE Float"
            : `Format ${info.audioFormat}`;
      return {
        ...base,
        kind: "audio",
        durationSec,
        bitrate: info.byteRate * 8 || null,
        audio: {
          codec,
          sampleRate: info.sampleRate,
          channels: info.channels,
          bitDepth: info.bitsPerSample,
          bitrate: info.byteRate * 8 || null,
        },
        video: null,
        warnings,
      };
    }
    if (detected.format === "mp3") {
      const info = parseMp3(bytes);
      return {
        ...base,
        kind: "audio",
        durationSec: info.durationSec,
        bitrate: info.bitrate,
        audio: info.audio,
        video: null,
        metadata: info.metadata,
        warnings: [
          "MP3 duration is estimated from the first frame bitrate for CBR streams.",
        ],
      };
    }
    if (detected.format === "flac") {
      const info = parseFlac(bytes);
      return {
        ...base,
        kind: "audio",
        durationSec: info.durationSec,
        bitrate: info.audio.bitrate,
        audio: info.audio,
        video: null,
        warnings,
      };
    }
    if (detected.format === "ogg") {
      const info = parseOgg(bytes);
      return {
        ...base,
        kind: "audio",
        durationSec: info.durationSec,
        bitrate: info.audio.bitrate,
        audio: info.audio,
        video: null,
        warnings:
          info.durationSec === null
            ? ["Ogg duration could not be determined from the last page."]
            : [],
      };
    }
    if (["mp4", "mov", "m4a"].includes(detected.format)) {
      const info = parseMp4(bytes);
      return {
        ...base,
        kind: info.video ? "video" : "audio",
        durationSec: info.durationSec,
        bitrate: info.bitrate,
        audio: info.audio,
        video: info.video,
        metadata: info.metadata,
        warnings,
      };
    }
    if (detected.format === "webm") {
      warnings.push(
        "WebM container metadata parsing is not implemented in the local engine; use the browser media adapter for duration and dimensions.",
      );
      return {
        ...base,
        kind: "video",
        durationSec: null,
        bitrate: null,
        audio: null,
        video: null,
        warnings,
      };
    }
    throw new Error("Unsupported or invalid media format.");
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : "Media inspection failed.",
    );
  }
}

/* WAV PCM trimming (16-bit PCM) */

export type WavTrimResult = {
  bytes: Uint8Array;
  durationSec: number;
  startSec: number;
  endSec: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
};

/** Trim a PCM WAV file by time range without re-encoding. */
export function trimWav(
  input: Uint8Array | ArrayLike<number>,
  options: { startSec: number; endSec?: number },
): WavTrimResult {
  const bytes = toUint8Array(input);
  const info = parseWav(bytes);
  if (info.audioFormat !== 1)
    throw new Error("WAV trimming supports uncompressed PCM only.");
  if (![8, 16, 24].includes(info.bitsPerSample))
    throw new Error("WAV trimming supports 8, 16 or 24-bit PCM.");
  const frames = Math.floor(info.dataSize / info.blockAlign);
  const durationSec = frames / info.sampleRate;
  const startSec = Math.max(0, options.startSec);
  const endSec = Math.min(durationSec, options.endSec ?? durationSec);
  if (
    !Number.isFinite(startSec) ||
    !Number.isFinite(endSec) ||
    endSec <= startSec
  )
    throw new Error("Choose a valid trim range within the audio duration.");
  const startFrame = Math.floor(startSec * info.sampleRate);
  const endFrame = Math.min(frames, Math.floor(endSec * info.sampleRate));
  const startByte = info.dataOffset + startFrame * info.blockAlign;
  const dataSize = (endFrame - startFrame) * info.blockAlign;
  const data = bytes.subarray(startByte, startByte + dataSize);
  const output = new Uint8Array(44 + data.length);
  const view = new DataView(output.buffer);
  output.set([0x52, 0x49, 0x46, 0x46], 0);
  view.setUint32(4, 36 + data.length, true);
  output.set([0x57, 0x41, 0x56, 0x45], 8);
  output.set([0x66, 0x6d, 0x74, 0x20], 12);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, info.channels, true);
  view.setUint32(24, info.sampleRate, true);
  view.setUint32(28, info.byteRate, true);
  view.setUint16(32, info.blockAlign, true);
  view.setUint16(34, info.bitsPerSample, true);
  output.set([0x64, 0x61, 0x74, 0x61], 36);
  view.setUint32(40, data.length, true);
  output.set(data, 44);
  return {
    bytes: output,
    durationSec: (endFrame - startFrame) / info.sampleRate,
    startSec,
    endSec,
    sampleRate: info.sampleRate,
    channels: info.channels,
    bitsPerSample: info.bitsPerSample,
  };
}

/** Create a tiny valid mono 16-bit PCM WAV for tests and examples. */
export function createTestWav(
  samples: number[],
  sampleRate = 8000,
  channels = 1,
  bitsPerSample: 8 | 16 = 16,
) {
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = samples.length * bytesPerSample;
  const output = new Uint8Array(44 + dataSize);
  const view = new DataView(output.buffer);
  output.set([0x52, 0x49, 0x46, 0x46], 0);
  view.setUint32(4, 36 + dataSize, true);
  output.set([0x57, 0x41, 0x56, 0x45], 8);
  output.set([0x66, 0x6d, 0x74, 0x20], 12);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  output.set([0x64, 0x61, 0x74, 0x61], 36);
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (const sample of samples) {
    if (bitsPerSample === 8)
      output[offset++] = Math.max(0, Math.min(255, sample + 128));
    else {
      view.setInt16(offset, Math.max(-32768, Math.min(32767, sample)), true);
      offset += 2;
    }
  }
  return output;
}

/** Browser media capabilities using canPlayType; never browser-name sniffing. */
export function detectMediaCapabilities(
  scope: Record<string, unknown> = globalThis as unknown as Record<
    string,
    unknown
  >,
) {
  const AudioCtor = scope.Audio as (new () => HTMLAudioElement) | undefined;
  const VideoCtor = scope.Video as (new () => HTMLVideoElement) | undefined;
  const audio = AudioCtor ? new AudioCtor() : null;
  const video = VideoCtor ? new VideoCtor() : null;
  const canPlay = (mime: string, videoTag = false) => {
    try {
      const element = videoTag ? video : audio;
      return element ? element.canPlayType(mime) : "";
    } catch {
      return "";
    }
  };
  const support = (value: string) => value === "probably" || value === "maybe";
  return {
    webAudio:
      typeof scope.AudioContext === "function" ||
      typeof scope.webkitAudioContext === "function",
    mediaRecorder: typeof scope.MediaRecorder === "function",
    webCodecs:
      typeof scope.VideoEncoder === "function" &&
      typeof scope.VideoDecoder === "function",
    formats: {
      mp3: support(canPlay("audio/mpeg")),
      wav: support(canPlay("audio/wav")),
      ogg: support(canPlay("audio/ogg; codecs=vorbis")),
      flac: support(canPlay("audio/flac")),
      aac: support(canPlay("audio/mp4; codecs=mp4a.40.2")),
      webmVideo: support(canPlay("video/webm; codecs=vp9", true)),
      mp4Video: support(canPlay("video/mp4; codecs=avc1.42E01E", true)),
    },
  };
}

/* Phase 12 media modules */
export * from "./audio.ts";
export * from "./subtitle.ts";
export * from "./gif.ts";
export * from "./video.ts";

import {
  AQUA,
  BLUE,
  Dot,
  DrawnIcon,
  type DrawnArt,
  GREEN,
  INK,
  LIME,
  Line,
  ORANGE,
  PINK,
  Page,
  RED,
  SKY,
  Tag,
  VIOLET,
  Word,
  YELLOW,
} from "@/components/ui/drawn-icon";

/** Drawn icons for the audio tools and the studio edits. */

const HEIGHTS = [8, 18, 12, 26, 15, 22, 9];

/** A few bars of sound, centered on a line. */
const Bars = ({
  x = 8,
  y = 24,
  step = 5.4,
  heights = HEIGHTS,
  c = INK,
  w = 3.4,
}: {
  x?: number;
  y?: number;
  step?: number;
  heights?: number[];
  c?: string;
  w?: number;
}) => (
  <path
    stroke={c}
    strokeWidth={w}
    d={heights.map((h, i) => `M${x + i * step} ${y - h / 2}v${h}`).join("")}
  />
);
/** A strip of recording. */
const Strip = ({
  x = 5,
  y = 14,
  w = 38,
  h = 20,
  fill = "#fff",
}: {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  fill?: string;
}) => <rect x={x} y={y} width={w} height={h} rx="3.500" fill={fill} />;
const Speaker = () => (
  <path
    fill="#fff"
    d="M8 19h6l8.500-7.500v25L14 29H8a1.500 1.500 0 0 1-1.500-1.500v-7A1.500 1.500 0 0 1 8 19Z"
  />
);

const ART: DrawnArt = {
  /* Cut and arrange */
  audio_trimmer: [
    SKY,
    <>
      <Strip fill={YELLOW} />
      <Bars x={10} step={4.7} heights={[4, 9, 6, 13, 8, 11, 5]} w={2.4} />
      <rect
        x="14"
        y="9"
        width="20"
        height="30"
        rx="4"
        fill="none"
        strokeWidth="6"
      />
      <rect
        x="14"
        y="9"
        width="20"
        height="30"
        rx="4"
        fill="none"
        stroke={LIME}
        strokeWidth="2.500"
      />
    </>,
  ],
  audio_cutter: [
    SKY,
    <>
      <Strip y={6} h={17} fill={PINK} />
      <circle cx="16" cy="37" r="4.500" fill="#fff" />
      <circle cx="32" cy="37" r="4.500" fill="#fff" />
      <Line d="M18.500 33 29 15M29.500 33 19 15" />
    </>,
  ],
  audio_splitter: [
    SKY,
    <>
      <Strip x={4} w={16} fill={ORANGE} />
      <Strip x={28} w={16} fill={YELLOW} />
      <Bars x={9} step={3.2} heights={[6, 11, 7]} w={2} />
      <Bars x={33} step={3.2} heights={[9, 5, 12]} w={2} />
      <path d="M24 7v34" strokeDasharray="3 4" />
    </>,
  ],
  audio_merger: [
    SKY,
    <>
      <Strip x={5} y={8} w={25} h={14} fill={YELLOW} />
      <Strip x={18} y={26} w={25} h={14} fill={RED} />
      <Dot x={12} y={33} r={7}>
        <Line d="M12 29.500v7M8.500 33h7" />
      </Dot>
      <Bars x={11} y={15} step={4} heights={[4, 8, 5, 7]} w={2.2} />
    </>,
  ],
  audio_loop_maker: [
    SKY,
    <>
      <circle cx="24" cy="24" r="10" fill="#fff" />
      <Bars x={19.5} step={4.5} heights={[5, 11, 7]} w={2.6} />
      <Line d="M8 24A16 16 0 0 1 36 13M40 24a16 16 0 0 1-28 11M36.500 6.500V13H30M11.500 41.500V35H18" />
    </>,
  ],
  audio_fade: [
    SKY,
    <>
      <path fill={LIME} d="M5 36 18 13h12l13 23Z" />
      <Bars x={13} y={29} step={4.4} heights={[4, 9, 13, 13, 9, 4]} w={2.4} />
    </>,
  ],
  silence_remover: [
    SKY,
    <>
      <Bars x={7} step={4.8} heights={[12, 22, 14]} />
      <Bars x={31.5} step={4.8} heights={[14, 24, 12]} />
      <Line d="M20.500 24h.1M27 24h.1" c="#fff" />
      <Line d="M21 11l3 3 3-3M21 37l3-3 3 3" />
    </>,
  ],

  /* Speed, pitch and time */
  audio_speed_changer: [
    ORANGE,
    <>
      <path fill="#fff" d="M7 34a17 17 0 1 1 34 0Z" />
      <Line d="M12.500 32.500h2M33.500 32.500h2M24 21.500v2M15.500 25l1.500 1.500" />
      <path fill={RED} d="m22 32 12-11.500L26 35Z" />
      <circle cx="24" cy="33.500" r="3" fill={INK} />
    </>,
  ],
  audio_pitch_changer: [
    ORANGE,
    <>
      <ellipse cx="15" cy="35" rx="6" ry="4.500" fill="#fff" />
      <path d="M21 35V11l10-3v7l-10 3" fill={YELLOW} />
      <Line d="M37 40V22M32.500 26.500 37 22l4.500 4.500" />
    </>,
  ],
  reverse_audio: [
    ORANGE,
    <>
      <Bars
        x={9}
        y={30}
        heights={[22, 17, 20, 12, 14, 7, 4]}
        step={5}
        c="#fff"
      />
      <Line d="M38 11H11M16.500 5.500 11 11l5.500 5.500" />
    </>,
  ],

  /* Level and tone */
  audio_volume_booster: [
    GREEN,
    <>
      <Speaker />
      <Line d="M28.500 18a8.500 8.500 0 0 1 0 12M34 12.500a16 16 0 0 1 0 23" />
    </>,
  ],
  audio_normalizer: [
    GREEN,
    <>
      <path d="M5 13h38M5 35h38" strokeDasharray="3 4" />
      <Bars heights={[22, 22, 22, 22, 22, 22, 22]} c="#fff" />
      <Bars heights={[7, 14, 10, 19, 11, 16, 6]} />
    </>,
  ],
  audio_equalizer: [
    GREEN,
    <>
      <path d="M12 8v32M24 8v32M36 8v32" strokeWidth="2.500" />
      <rect x="7" y="24" width="10" height="7" rx="2.500" fill={RED} />
      <rect x="19" y="12" width="10" height="7" rx="2.500" fill={YELLOW} />
      <rect x="31" y="19" width="10" height="7" rx="2.500" fill={BLUE} />
    </>,
  ],
  audio_noise_reduction: [
    GREEN,
    <>
      <Line d="M5 21l3 6 3-7 3 8 3-6 2 3" c="#fff" />
      <path d="M24 7v34" strokeDasharray="3 4" />
      <path d="M28 24c3-14 5-14 7.500 0s4.500 12 7.500 0" strokeWidth="3" />
    </>,
  ],
  audio_compressor_limiter: [
    GREEN,
    <>
      <Line d="M7 11h34" c={RED} />
      <Bars y={27} heights={[12, 24, 16, 24, 20, 24, 10]} c="#fff" />
    </>,
  ],
  stereo_to_mono: [
    GREEN,
    <>
      <circle cx="14" cy="15" r="7" fill={RED} />
      <circle cx="14" cy="33" r="7" fill={BLUE} />
      <Line d="M23 16l8 5M23 32l8-5" />
      <circle cx="36" cy="24" r="6" fill="#fff" />
    </>,
  ],
  mono_to_stereo: [
    GREEN,
    <>
      <circle cx="12" cy="24" r="6" fill="#fff" />
      <Line d="M19 21l8-5M19 27l8 5" />
      <circle cx="35" cy="15" r="7" fill={RED} />
      <circle cx="35" cy="33" r="7" fill={BLUE} />
    </>,
  ],
  audio_channel_splitter: [
    GREEN,
    <>
      <rect x="5" y="9" width="17" height="30" rx="4" fill={RED} />
      <rect x="26" y="9" width="17" height="30" rx="4" fill={BLUE} />
      <Word x={13.5} y={29} size={14}>
        L
      </Word>
      <Word x={34.5} y={29} size={14} fill="#fff">
        R
      </Word>
    </>,
  ],

  /* Convert and measure */
  universal_audio_converter: [
    AQUA,
    <>
      <Tag x={5} y={11} w={24} fill={RED}>
        MP3
      </Tag>
      <Tag x={19} y={27} w={24} fill={BLUE}>
        WAV
      </Tag>
      <Line d="M36 11v9M32 16.500l4 4 4-4M12 37v-9M8 31.500l4-4 4 4" />
    </>,
  ],
  audio_file_size_compressor: [
    AQUA,
    <>
      <Strip y={15} h={18} fill="#fff" />
      <Bars x={11} step={4.4} heights={[5, 10, 7, 12, 8, 10, 4]} w={2.4} />
      <Line d="M24 3v7.500M20 7l4 4 4-4M24 45v-7.500M20 41l4-4 4 4" />
    </>,
  ],
  audio_metadata_inspector: [
    VIOLET,
    <>
      <Page x={7} y={6} w={26} h={34} />
      <Bars x={13} y={18} step={4.5} heights={[5, 11, 7, 9]} w={2.4} />
      <Line d="M12 29h9M12 34h6" />
      <circle cx="31" cy="30" r="8" fill={SKY} />
      <Line d="M31 29.500V34M31 26.300v.1" />
      <path d="m37 36 5 6" strokeWidth="4" />
    </>,
  ],
  audio_waveform_generator: [
    VIOLET,
    <>
      <rect x="5" y="8" width="38" height="32" rx="4" fill="#fff" />
      <Bars x={10.5} step={4.5} heights={[6, 14, 9, 22, 12, 17, 7]} w={2.8} />
    </>,
  ],
  audio_spectrum_analyzer: [
    VIOLET,
    <>
      <path
        d="M9 39V20M16.500 39V11M24 39V16M31.500 39V25M39 39v-8"
        stroke={INK}
        strokeWidth="6.500"
      />
      <path
        d="M9 39V20M16.500 39V11M24 39V16M31.500 39V25M39 39v-8"
        stroke={LIME}
        strokeWidth="3"
      />
    </>,
  ],
  audio_tone_generator: [
    VIOLET,
    <>
      <circle cx="24" cy="24" r="17" fill="#fff" />
      <path d="M12 24c4-12 8-12 12 0s8 12 12 0" strokeWidth="3" />
    </>,
  ],
  audio_stats_analyzer: [
    VIOLET,
    <>
      <rect x="9" y="6" width="11" height="36" rx="3" fill="#fff" />
      <rect x="28" y="6" width="11" height="36" rx="3" fill="#fff" />
      <path d="M9 24h11v15a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3Z" fill={LIME} />
      <path d="M28 15h11v24a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3Z" fill={RED} />
    </>,
  ],
};

export function AudioIcon({ id }: { id: string }) {
  return <DrawnIcon art={ART} id={id} />;
}

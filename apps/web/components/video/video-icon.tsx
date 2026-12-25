import type { ReactNode } from "react";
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
  Photo,
  RED,
  SKY,
  Tag,
  VIOLET,
  Word,
  YELLOW,
} from "@/components/ui/drawn-icon";

/** Drawn icons for the video tools and the studio edits. */

/** A piece of film with sprocket holes along both edges. */
const Film = ({
  x = 6,
  y = 13,
  w = 36,
  h = 22,
  fill = "#fff",
}: {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  fill?: string;
}) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={INK} />
    <rect
      x={x + 3}
      y={y + 5}
      width={w - 6}
      height={h - 10}
      rx="1.500"
      fill={fill}
      stroke="none"
    />
    <path
      stroke="#fff"
      strokeDasharray="2 3.500"
      strokeLinecap="butt"
      d={`M${x + 4} ${y + 2.4}h${w - 7}M${x + 4} ${y + h - 2.4}h${w - 7}`}
    />
  </>
);
const play = (x: number, y: number, s = 1, fill = INK) => (
  <path
    d={`M${x - 3 * s} ${y - 4.5 * s}v${9 * s}l${7.5 * s} ${-4.5 * s}Z`}
    fill={fill}
  />
);
const Screen = ({
  x,
  y,
  w,
  h,
  fill = "#fff",
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  children?: ReactNode;
}) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3.500" fill={fill} />
    {children}
  </>
);
const Speaker = () => (
  <path
    fill="#fff"
    d="M8 19h7l9-8v26l-9-8H8a1.500 1.500 0 0 1-1.500-1.500v-7A1.500 1.500 0 0 1 8 19Z"
  />
);

const ART: DrawnArt = {
  /* Cut and arrange */
  video_trim_planner: [
    SKY,
    <>
      <Film fill={YELLOW} />
      <rect
        x="13"
        y="9"
        width="22"
        height="30"
        rx="4"
        fill="none"
        stroke={INK}
        strokeWidth="6"
      />
      <rect
        x="13"
        y="9"
        width="22"
        height="30"
        rx="4"
        fill="none"
        stroke={LIME}
        strokeWidth="2.500"
      />
    </>,
  ],
  video_splitter_planner: [
    SKY,
    <>
      <Film x={4} w={17} fill={ORANGE} />
      <Film x={27} w={17} fill={YELLOW} />
      <path d="M24 7v34" strokeDasharray="3 4" />
    </>,
  ],
  video_cutter_planner: [
    SKY,
    <>
      <Film y={6} h={18} fill={PINK} />
      <circle cx="16" cy="37" r="4.500" fill="#fff" />
      <circle cx="32" cy="37" r="4.500" fill="#fff" />
      <Line d="M18.500 33 30 15M29.500 33 18 15" c="#fff" />
      <Line d="M18.500 33 27 19.500M29.500 33 21 19.500" />
    </>,
  ],
  video_merger_planner: [
    SKY,
    <>
      <Film x={5} y={7} w={24} h={17} fill={YELLOW} />
      <Film x={19} y={24} w={24} h={17} fill={RED} />
      <Dot x={13} y={34} r={7}>
        <Line d="M13 30.500v7M9.500 34h7" />
      </Dot>
    </>,
  ],
  video_speed_planner: [
    SKY,
    <>
      <path fill="#fff" d="M7 34a17 17 0 1 1 34 0Z" />
      <Line d="M12.500 32.500h2M33.500 32.500h2M24 21.500v2M15.500 25l1.500 1.500" />
      <path fill={RED} d="m22 32 12-11.500L26 35Z" />
      <circle cx="24" cy="33.500" r="3" fill={INK} />
    </>,
  ],
  video_loop_planner: [
    SKY,
    <>
      <circle cx="24" cy="24" r="10" fill="#fff" />
      {play(23.5, 24)}
      <Line d="M8 24A16 16 0 0 1 36 13M40 24a16 16 0 0 1-28 11M36.500 6.500V13H30M11.500 41.500V35H18" />
    </>,
  ],

  /* Size and shape */
  video_aspect_ratio_changer: [
    ORANGE,
    <>
      <Screen x={5} y={14} w={38} h={21} />
      <rect x="17" y="6" width="14" height="36" rx="3.500" fill={LIME} />
      {play(23.5, 24)}
    </>,
  ],
  video_resolution_changer: [
    ORANGE,
    <>
      <path
        fill="none"
        strokeDasharray="3.500 3.500"
        d="M9 9h30a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3Z"
      />
      <Screen x={6} y={22} w={22} h={17} fill={SKY}>
        {play(16.5, 30.5, 0.8)}
      </Screen>
      <Line d="M31 20l6-6M31.500 14H37v5.500" />
    </>,
  ],
  video_bitrate_changer: [
    ORANGE,
    <>
      <Screen x={6} y={8} w={36} h={32} />
      <path
        d="M13 34V26M20.500 34V17M28 34V22M35.500 34V14"
        stroke={BLUE}
        strokeWidth="4.500"
      />
    </>,
  ],
  video_frame_rate_changer: [
    ORANGE,
    <>
      <Page x={7} y={8} w={20} h={24} f={0} fill={RED} />
      <Page x={13} y={12} w={20} h={24} f={0} fill={YELLOW} />
      <Page x={19} y={16} w={22} h={24} f={0} />
      <Word x={30} y={32} size={11}>
        60
      </Word>
    </>,
  ],
  video_compressor: [
    ORANGE,
    <>
      <Film y={15} h={18} fill={AQUA} />
      <Line d="M24 3v7.500M20 7l4 4 4-4M24 45v-7.500M20 41l4-4 4 4" />
    </>,
  ],
  compress_video_to_target_size: [
    ORANGE,
    <>
      <Film x={12} y={4} w={24} h={16} fill={AQUA} />
      <path
        fill={LIME}
        d="M12 25h24l4 14.500a2.500 2.500 0 0 1-2.400 3H10.400A2.500 2.500 0 0 1 8 39.500Z"
      />
      <Line d="M9 22.500h30" />
      <Word x={24} y={38} size={10}>
        MB
      </Word>
    </>,
  ],
  bulk_video_compressor: [
    ORANGE,
    <>
      <Film x={12} y={5} w={30} h={15} fill={PINK} />
      <Film x={9} y={16} w={30} h={15} fill={YELLOW} />
      <Film x={6} y={27} w={30} h={15} fill={AQUA} />
    </>,
  ],

  /* GIFs, stills and subtitles */
  video_to_gif_planner: [
    VIOLET,
    <>
      <Film y={8} h={22} fill={YELLOW} />
      <Tag x={14} y={29} w={20} fill={RED}>
        GIF
      </Tag>
      {play(23.5, 19, 0.7)}
    </>,
  ],
  video_thumbnail_generator: [
    VIOLET,
    <>
      <Film y={6} h={18} fill={SKY} />
      <g transform="rotate(5 26 32)">
        <Photo x={15} y={21} w={24} h={19} />
      </g>
    </>,
  ],
  video_subtitle_editor: [
    VIOLET,
    <>
      <Screen x={5} y={9} w={38} h={30} fill={SKY} />
      <rect
        x="10"
        y="26"
        width="28"
        height="9"
        rx="2.500"
        fill={INK}
        stroke="none"
      />
      <path stroke="#fff" d="M14 30.500h9M27 30.500h7" />
    </>,
  ],
  gif_inspector: [
    VIOLET,
    <>
      <Screen x={6} y={7} w={28} h={24} />
      <Word x={20} y={22.5} size={11}>
        GIF
      </Word>
      <circle cx="31" cy="30" r="8" fill={LIME} />
      <path d="m37 36 5 6" strokeWidth="4" />
    </>,
  ],
  gif_optimizer: [
    VIOLET,
    <>
      <Screen x={12} y={15} w={24} h={18} />
      <Word x={24} y={28} size={10}>
        GIF
      </Word>
      <Line d="M5 5l5.500 5.500M10.500 6v4.500H6M43 43l-5.500-5.500M37.500 42v-4.500H42M43 5l-5.500 5.500M37.500 6v4.500H42M5 43l5.500-5.500M10.500 42v-4.500H6" />
    </>,
  ],
  media_metadata_inspector: [
    VIOLET,
    <>
      <Page x={7} y={6} w={26} h={34} />
      {play(18, 18)}
      <Line d="M12 29h9M12 34h6" />
      <circle cx="31" cy="30" r="8" fill={SKY} />
      <Line d="M31 29.500V34M31 26.300v.1" />
      <path d="m37 36 5 6" strokeWidth="4" />
    </>,
  ],

  /* Studio edits without a tool page */
  sound: [
    GREEN,
    <>
      <Speaker />
      <Line d="M29.500 18a8.500 8.500 0 0 1 0 12M34.500 12.500a16 16 0 0 1 0 23" />
    </>,
  ],
  look: [
    PINK,
    <>
      <circle cx="24" cy="17.500" r="11" fill={RED} />
      <circle cx="17" cy="29.500" r="11" fill={YELLOW} fillOpacity="0.9" />
      <circle cx="31" cy="29.500" r="11" fill={BLUE} fillOpacity="0.85" />
    </>,
  ],
  caption: [
    PINK,
    <>
      <Screen x={5} y={8} w={38} h={32} fill="#fff" />
      <Word x={24} y={25} size={15}>
        Aa
      </Word>
      <rect x="11" y="30" width="26" height="5" rx="2" fill={LIME} />
    </>,
  ],
  turn: [
    PINK,
    <>
      <g transform="rotate(-14 24 27)">
        <Film x={9} y={17} w={30} h={20} fill={SKY} />
      </g>
      <Line d="M12 12a17 17 0 0 1 24-1M36.500 5v6.500H30" />
    </>,
  ],
  format: [
    AQUA,
    <>
      <Tag x={5} y={11} w={24} fill={RED}>
        MOV
      </Tag>
      <Tag x={19} y={27} w={24} fill={BLUE}>
        MP4
      </Tag>
      <Line d="M36 11v9M32 16.500l4 4 4-4M12 37v-9M8 31.500l4-4 4 4" />
    </>,
  ],
};

export function VideoIcon({ id }: { id: string }) {
  return <DrawnIcon art={ART} id={id} />;
}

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

/** Drawn icons for the PDF tools. */
const toImage = (kind: string, label: string, fill: string, color = "#fff") => (
  <>
    <Page x={8} y={6} w={22} h={28} />
    <Line d="M13 13h7M13 18h12" />
    <Photo x={16} y={19} w={25} h={18} kind={kind} />
    <Tag x={9} y={32} w={label.length > 3 ? 24 : 20} fill={fill} color={color}>
      {label}
    </Tag>
  </>
);
const toPdf = (art: ReactNode) => (
  <>
    <Page x={10} y={6} w={28} h={36} f={7} />
    {art}
    <Tag x={5} y={30} w={21} fill={RED}>
      PDF
    </Tag>
  </>
);
const office = (letter: string, fill: string, art: ReactNode) => (
  <>
    <Page x={15} y={6} w={26} h={35} f={7} />
    {art}
    <rect x="6" y="19" width="19" height="19" rx="4" fill={fill} />
    <Word x={15.5} y={33} size={13} fill="#fff">
      {letter}
    </Word>
  </>
);

const ART: DrawnArt = {
  /* Organize */
  pdf_merge: [
    SKY,
    <>
      <Page x={7} y={6} w={21} h={27} fill={YELLOW} />
      <Page x={20} y={14} w={21} h={28} />
      <Line d="M27 25h9M27 30h9M30 35h6" />
      <Dot x={17} y={34} r={8}>
        <Line d="M17 30v8M13 34h8" />
      </Dot>
    </>,
  ],
  pdf_split: [
    SKY,
    <>
      <path
        fill="#fff"
        d="M9.500 8H20l-3 5 3 5-3 5 3 5-3 5 3 5H9.500A2.500 2.500 0 0 1 7 35.500v-25A2.500 2.500 0 0 1 9.500 8Z"
      />
      <path
        fill={ORANGE}
        d="M28 10h7l6 6v21.500a2.500 2.500 0 0 1-2.500 2.500H28l-3-5 3-5-3-5 3-5-3-5Z"
      />
      <path d="M35 10v6h6" />
      <Line d="M11 15h3M11 20h3M11 25h3M32 24h5M32 29h5M32 34h5" />
    </>,
  ],
  pdf_organize: [
    SKY,
    <>
      <Page x={7} y={7} w={15} h={18} f={4} />
      <Page x={7} y={29} w={15} h={13} f={4} fill={LIME} />
      <Page x={26} y={29} w={15} h={13} f={4} />
      <g transform="rotate(9 34 15)">
        <Page x={27} y={5} w={15} h={18} f={4} fill={ORANGE} />
      </g>
      <Line d="M11 14h7M11 18h7" />
      <path fill="#fff" d="m31 16 3.500 12.500 2.700-4 4.600-1.300Z" />
    </>,
  ],
  pdf_page_extractor: [
    SKY,
    <>
      <Page x={7} y={7} w={23} h={34} />
      <Line d="M12 15h7M12 21h6M12 27h6M12 33h9" />
      <Page x={22} y={16} w={15} h={18} f={4} fill={YELLOW} />
      <Line d="M28 26h15M39 22l4 4-4 4" />
    </>,
  ],
  pdf_delete_pages: [
    SKY,
    <>
      <Page x={8} y={6} w={25} h={33} />
      <Line d="M13 14h8M13 20h13" />
      <path
        fill={RED}
        d="M23 27h17l-1.500 13.200A2.500 2.500 0 0 1 36 42.500h-9a2.500 2.500 0 0 1-2.500-2.300Z"
      />
      <Line d="M20.500 27h22M28.500 27v-3.500h6V27M29.500 32v5.500M34 32v5.500" />
    </>,
  ],
  pdf_reorder_pages: [
    SKY,
    <>
      <Page x={6} y={18} w={16} h={22} f={5} fill={YELLOW} />
      <Page x={26} y={18} w={16} h={22} f={5} />
      <Word x={14} y={34} size={11}>
        2
      </Word>
      <Word x={34} y={34} size={11}>
        1
      </Word>
      <Line d="M14 13c4-7 16-7 20 0M34.500 7.500V13H29" />
    </>,
  ],
  pdf_page_rotator: [
    SKY,
    <>
      <g transform="rotate(16 23 26)">
        <Page x={13} y={14} w={20} h={25} />
        <Line d="M18 24h10M18 29h10M18 34h6" />
      </g>
      <Line d="M7.500 24A17 17 0 0 1 36 11M36.500 5v6.500H30" c={INK} />
      <Dot x={7.5} y={27} r={2.2} fill={RED} />
    </>,
  ],
  pdf_reverse_pages: [
    SKY,
    <>
      <Page x={6} y={7} w={18} h={23} f={0} fill={ORANGE} />
      <Page x={14} y={12} w={18} h={23} f={0} fill={YELLOW} />
      <Page x={22} y={17} w={19} h={24} f={0} />
      <Word x={10.2} y={16.5} size={8}>
        3
      </Word>
      <Word x={18.2} y={21.5} size={8}>
        2
      </Word>
      <Word x={31.5} y={34} size={14}>
        1
      </Word>
    </>,
  ],
  pdf_duplicate_pages: [
    SKY,
    <>
      <Page x={17} y={6} w={23} h={29} fill={LIME} />
      <Page x={8} y={13} w={23} h={29} />
      <Line d="M13 24h13M13 29h13M13 34h8" />
      <rect x="13" y="17.500" width="6" height="2" fill={INK} stroke="none" />
    </>,
  ],
  pdf_insert_pages: [
    SKY,
    <>
      <Page x={5} y={19} w={16} h={22} f={0} />
      <Page x={27} y={19} w={16} h={22} f={0} />
      <Line d="M9 25h8M9 30h8M31 25h8M31 30h8" />
      <Page x={16} y={5} w={16} h={21} f={5} fill={RED} />
      <Line d="M24 13v23M20 32l4 4 4-4" />
    </>,
  ],
  pdf_crop: [
    SKY,
    <>
      <rect
        x="8"
        y="8"
        width="32"
        height="32"
        rx="2.500"
        fill="#fff"
        opacity="0.55"
        stroke="none"
      />
      <Photo x={14} y={14} w={20} h={20} />
      <Line d="M14 5v29h29M5 14h29v29" />
    </>,
  ],
  pdf_resize: [
    SKY,
    <>
      <path
        fill="none"
        strokeDasharray="3.500 3.500"
        d="M9.500 6h29A2.500 2.500 0 0 1 41 8.500v31a2.500 2.500 0 0 1-2.500 2.500h-29A2.500 2.500 0 0 1 7 39.500v-31A2.500 2.500 0 0 1 9.500 6Z"
      />
      <Page x={7} y={20} w={17} h={22} f={5} />
      <Line d="M11 31h8M11 36h8" />
      <Line d="M25 23 35 13M27.500 12H36v8.500" />
    </>,
  ],

  /* From PDF */
  pdf_to_word: [
    YELLOW,
    office("W", BLUE, <Line d="M29 19h7M29 25h7M29 31h7M29 36h4" />),
  ],
  pdf_to_excel: [
    YELLOW,
    office(
      "X",
      "#158a5f",
      <path d="M20 17h21M20 25h21M20 33h21M31 17v24" fill="none" />,
    ),
  ],
  pdf_to_powerpoint: [
    YELLOW,
    office(
      "P",
      "#d8452b",
      <>
        <circle cx="33" cy="25" r="6" fill={PINK} />
        <path d="M33 19v6h6" />
        <Line d="M29 36h8" />
      </>,
    ),
  ],
  pdf_to_jpg: [YELLOW, toImage("jpg", "JPG", BLUE)],
  pdf_to_png: [YELLOW, toImage("png", "PNG", "#d8452b")],
  pdf_to_webp: [YELLOW, toImage("webp", "WEBP", INK)],
  pdf_to_text: [
    YELLOW,
    <>
      <Page x={9} y={6} w={30} h={36} f={8} />
      <Word x={22} y={27} size={16}>
        Aa
      </Word>
      <Line d="M15 32.500h18M15 37h11" />
    </>,
  ],
  pdf_extract_images: [
    YELLOW,
    <>
      <Page x={7} y={10} w={24} h={32} />
      <rect
        x="11"
        y="22"
        width="13"
        height="11"
        rx="1.500"
        fill="none"
        strokeDasharray="2.500 2.500"
      />
      <Line d="M11 37.500h12M11 17h8" />
      <g transform="rotate(8 32 15)">
        <Photo x={21} y={6} w={21} h={17} />
      </g>
    </>,
  ],
  pdf_ocr: [
    YELLOW,
    <>
      <Page x={12} y={9} w={24} h={30} f={0} />
      <Word x={24} y={21.5} size={11}>
        A
      </Word>
      <Line d="M17 32h14M17 36h8" />
      <rect x="5" y="24" width="38" height="4" rx="2" fill={RED} />
      <Line d="M6 14V8.500A2.500 2.500 0 0 1 8.500 6H13M35 6h4.500A2.500 2.500 0 0 1 42 8.500V14M42 34v5.500a2.500 2.500 0 0 1-2.500 2.500H35M13 42H8.500A2.500 2.500 0 0 1 6 39.500V34" />
    </>,
  ],

  /* To PDF */
  pdf_images_to_pdf: [
    ORANGE,
    <>
      <g transform="rotate(-9 17 15)">
        <Photo x={6} y={6} w={20} h={16} kind="webp" />
      </g>
      <Page x={17} y={11} w={24} h={31} />
      <Photo x={21} y={20} w={16} h={11} />
      <Tag x={7} y={31} w={21} fill={RED}>
        PDF
      </Tag>
    </>,
  ],
  pdf_jpg_to_pdf: [ORANGE, toPdf(<Photo x={15} y={15} w={18} h={13} />)],
  pdf_png_to_pdf: [
    ORANGE,
    toPdf(
      <>
        <Photo x={15} y={15} w={18} h={13} kind="png" />
        <circle cx="24" cy="21.500" r="4" fill={VIOLET} />
      </>,
    ),
  ],
  pdf_webp_to_pdf: [
    ORANGE,
    toPdf(<Photo x={15} y={14} w={18} h={14} kind="webp" />),
  ],
  pdf_tiff_to_pdf: [
    ORANGE,
    toPdf(
      <>
        <rect x="18" y="13" width="16" height="11" rx="2" fill={YELLOW} />
        <Photo x={14} y={17} w={17} h={11} />
      </>,
    ),
  ],
  pdf_svg_to_pdf: [
    ORANGE,
    toPdf(<Photo x={15} y={14} w={18} h={14} kind="svg" />),
  ],
  pdf_text_to_pdf: [
    ORANGE,
    toPdf(
      <>
        <Word x={19} y={23} size={13}>
          T
        </Word>
        <Line d="M26 17h7M26 22h7M15 27h18" />
      </>,
    ),
  ],
  pdf_html_to_pdf: [
    ORANGE,
    toPdf(
      <Line d="m19 16-4 4.500 4 4.500M29 16l4 4.500-4 4.500M25.500 14l-3 13" />,
    ),
  ],

  /* Edit and sign */
  pdf_edit: [
    VIOLET,
    <>
      <Page x={7} y={7} w={27} h={35} f={7} />
      <Line d="M13 18h14M13 24h9M13 30h5" />
      <path
        fill={YELLOW}
        d="m22 30 14.500-14.500 5.500 5.500L27.500 35.500 20.500 37Z"
      />
      <path
        fill={PINK}
        d="m36.500 15.500 2-2a2.500 2.500 0 0 1 3.500 0l2 2a2.500 2.500 0 0 1 0 3.500l-2 2Z"
      />
    </>,
  ],
  pdf_sign: [
    VIOLET,
    <>
      <Page x={6} y={12} w={36} h={30} f={0} />
      <Line d="M11 36h26" />
      <Line
        c={BLUE}
        d="M11 31c4-9 8-13 8-8s-6 9-3 8.500 5-6 7-6 0 5 2.500 5 2.500-2 4-2 2 1.500 4 1.500"
      />
      <path fill={INK} d="m26 23 3.500-9L38 5.500l4.500 4.500L34 18.500Z" />
      <path stroke="#fff" d="m29.500 19.500 4-4" strokeWidth="1.500" />
    </>,
  ],
  pdf_fill_forms: [
    VIOLET,
    <>
      <Page x={8} y={6} w={32} h={36} f={0} />
      <rect x="13" y="12" width="8" height="8" rx="2" fill={LIME} />
      <rect x="13" y="25" width="8" height="8" rx="2" fill="#fff" />
      <Line d="m14.500 15.500 2.500 2.500 5.500-7.500M26 16h9M26 29h9M13 38h12" />
    </>,
  ],
  pdf_annotate: [
    VIOLET,
    <>
      <Page x={7} y={12} w={27} h={30} f={0} />
      <rect x="11" y="24" width="17" height="6" fill={YELLOW} stroke="none" />
      <Line d="M12 27h15M12 33h15M12 37.500h9" />
      <path
        fill={PINK}
        d="M22 5h17a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 5v-5h-5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z"
      />
      <Line d="M25 10.500h11M25 14.500h7" />
    </>,
  ],
  pdf_add_page_numbers: [
    VIOLET,
    <>
      <Page x={9} y={6} w={30} h={36} f={7} />
      <Line d="M15 13h9M15 18.500h18" />
      <circle cx="24" cy="31" r="8.500" fill={LIME} />
      <Word x={23.7} y={34.8} size={10.5}>
        12
      </Word>
    </>,
  ],
  pdf_add_watermark: [
    VIOLET,
    <>
      <Page x={7} y={22} w={34} h={20} f={0} />
      <Line d="M13 36h22" c="#d8452b" />
      <path
        fill={RED}
        d="M20.500 18c0-2-2-4-2-7a5.500 5.500 0 0 1 11 0c0 3-2 5-2 7v2.500H33a3 3 0 0 1 3 3V29H12v-5.500a3 3 0 0 1 3-3h5.500Z"
      />
      <Line d="M12 25h24" />
    </>,
  ],
  pdf_add_header_footer: [
    VIOLET,
    <>
      <Page x={9} y={6} w={30} h={36} f={0} />
      <path
        fill={ORANGE}
        d="M11.500 6h25A2.500 2.500 0 0 1 39 8.500V15H9V8.500A2.500 2.500 0 0 1 11.500 6Z"
      />
      <path
        fill={SKY}
        d="M9 33h30v6.500a2.500 2.500 0 0 1-2.500 2.500h-25A2.500 2.500 0 0 1 9 39.500Z"
      />
      <Line d="M14 10.500h8M15 21h18M15 27h12M30 37.500h4" />
    </>,
  ],
  pdf_flatten: [
    VIOLET,
    <>
      <path fill="#fff" d="m24 27 17 7.500L24 42 7 34.500Z" />
      <path fill={YELLOW} d="m24 20.500 17 7.500-17 7.500L7 28Z" />
      <path fill={RED} d="m24 14 17 7.500L24 29 7 21.500Z" />
      <Line d="M24 4v15M19.500 15l4.500 4.500 4.500-4.500" />
    </>,
  ],
  pdf_edit_metadata: [
    VIOLET,
    <>
      <Page x={7} y={6} w={25} h={33} />
      <Line d="M12 14h8M12 20h9" />
      <path
        fill={LIME}
        d="M17.500 28.500 28 18h12.500a2 2 0 0 1 2 2v12.500L32 43a2.500 2.500 0 0 1-3.500 0l-11-11a2.500 2.500 0 0 1 0-3.500Z"
      />
      <circle cx="36.500" cy="24" r="2.300" fill="#fff" />
      <Line d="m24 30 6.500 6.500M28 26.500l4.500 4.500" />
    </>,
  ],

  /* Make smaller */
  pdf_compress: [
    AQUA,
    <>
      <Page x={11} y={16} w={26} h={16} f={5} />
      <Line d="M16 22h10M16 27h16" />
      <Line d="M24 3.500V12M19.500 8l4.500 4.500L28.500 8M24 44.500V36M19.500 40l4.500-4.500 4.500 4.500" />
    </>,
  ],
  pdf_compress_to_size: [
    AQUA,
    <>
      <Page x={15} y={4} w={18} h={17} f={5} />
      <Line d="M19 11h5M19 15.500h10" />
      <path fill={SKY} d="M7 21h34l-3 5H10Z" />
      <path
        fill={ORANGE}
        d="M12 26h24l4 13.500a2.500 2.500 0 0 1-2.400 3H10.400A2.500 2.500 0 0 1 8 39.500Z"
      />
      <circle cx="24" cy="34.500" r="5.500" fill="#fff" />
      <Line d="m24 34.500 2.500-2.700" />
    </>,
  ],

  /* Protect */
  pdf_protect: [
    GREEN,
    <>
      <Page x={7} y={6} w={25} h={34} />
      <Line d="M12 14h8M12 20h9M12 26h4" />
      <path fill="none" d="M24.500 28v-4a6 6 0 0 1 12 0v4" />
      <rect x="20" y="27" width="21" height="15" rx="3.500" fill={YELLOW} />
      <Line d="M30.500 32.500v4" />
    </>,
  ],
  pdf_unlock: [
    GREEN,
    <>
      <path fill="none" d="M10 25v-9a7.500 7.500 0 0 1 15 0" />
      <rect x="6" y="24" width="24" height="18" rx="4" fill="#fff" />
      <Line d="M18 30.500v5" />
      <circle cx="35" cy="13" r="6.500" fill={YELLOW} />
      <circle cx="35" cy="12" r="1.500" fill={INK} stroke="none" />
      <Line d="M35 19.500V34M35 28h5M35 33.500h4" />
    </>,
  ],
  pdf_redact: [
    GREEN,
    <>
      <Page x={7} y={6} w={29} h={36} f={7} />
      <Line d="M13 14h9M13 32h9M13 37h14" />
      <path
        d="M13 20.500h16M13 26.500h9"
        strokeWidth="4.500"
        strokeLinecap="butt"
      />
      <path fill={RED} d="m27 27 10.500-12 6 5L33 32.500Z" />
      <path fill={INK} d="m27 27 6 5.500-6.500 2.500Z" />
    </>,
  ],

  /* Check and repair */
  pdf_inspector: [
    PINK,
    <>
      <Page x={7} y={6} w={26} h={34} />
      <Line d="M12 14h8M12 20h5M12 26h4M12 33h7" />
      <circle cx="28" cy="26" r="9" fill={SKY} />
      <path d="m35 33 7 8" strokeWidth="4.500" />
      <Line d="M28 25v5M28 21.300v.1" />
    </>,
  ],
  pdf_page_previewer: [
    PINK,
    <>
      <Page x={10} y={5} w={28} h={38} f={7} />
      <path
        fill={YELLOW}
        d="M4 26c5-7 12-10.500 20-10.500S39 19 44 26c-5 7-12 10.500-20 10.500S9 33 4 26Z"
      />
      <circle cx="24" cy="26" r="6" fill="#fff" />
      <circle cx="24" cy="26" r="2.500" fill={INK} stroke="none" />
    </>,
  ],
  pdf_repair: [
    PINK,
    <>
      <Page x={9} y={6} w={30} h={36} f={7} />
      <Line d="M31 42l-4-8 4-4-3-5M15 14h9M15 37h6" />
      <g transform="rotate(-38 23 23)">
        <rect
          x="8"
          y="17.500"
          width="30"
          height="11"
          rx="5.500"
          fill={ORANGE}
        />
        <path d="M18 17.500v11M28 17.500v11" />
        <path d="M21.500 21v.1M24.500 21v.1M21.500 25v.1M24.500 25v.1" />
      </g>
    </>,
  ],
  pdf_compare: [
    PINK,
    <>
      <Page x={5} y={8} w={17} h={31} f={5} />
      <Page x={26} y={8} w={17} h={31} f={5} />
      <rect x="8" y="23" width="11" height="5.500" fill={RED} stroke="none" />
      <rect
        x="29"
        y="23"
        width="11"
        height="5.500"
        fill={GREEN}
        stroke="none"
      />
      <Line d="M9 18h7M30 18h7M9.500 25.800h8M30.500 25.800h5M9 33.500h9M30 33.500h9" />
    </>,
  ],
};

export function PdfIcon({ id }: { id: string }) {
  return <DrawnIcon art={ART} id={id} />;
}

import Link from "next/link";
import { HubPage, hubMetadata, toolGroups } from "@/components/hub/hub-page";
import "@/components/files/files-page.css";
import { FilesStudio } from "@/components/files/files-studio";

const DESCRIPTION =
  "Drop any file to see what it really is. Look inside ZIP and TAR archives, unpack, pack, rename, check and convert CSV, Excel, Word and JSON. Files stay on your device.";

export const metadata = hubMetadata(
  "files",
  "File tools: identify, unpack, convert and check files",
  DESCRIPTION,
);

const GROUPS = toolGroups("files", [
  {
    title: "Pack and unpack",
    description: "ZIP, TAR and GZIP, with a check for unsafe archives.",
    tone: "VIOLET",
    tools: {
      archive_zip_creator: "ZIP",
      archive_zip_extractor: "ZIP↑",
      archive_zip_inspector: "ZIP?",
      targz_creator: "TGZ",
      targz_extractor: "TGZ↑",
      tar_creator: "TAR",
      tar_extractor: "TAR↑",
      gzip_compressor: "GZ",
      gzip_decompressor: "GZ↑",
      file_splitter: "½",
      file_joiner: "1+1",
    },
  },
  {
    title: "Convert",
    description: "Tables and documents, from one program to the next.",
    tone: "GREEN",
    tools: {
      csv_to_xlsx: "XLS",
      xlsx_to_csv: "CSV",
      csv_to_json: "{ }",
      json_to_csv: "a,b",
      csv_to_tsv: "TSV",
      tsv_to_csv: "→,",
      txt_to_docx: "DOC",
      docx_to_txt: "TXT",
      csv_inspector: "CSV?",
    },
  },
  {
    title: "Find out",
    description: "What a file is, and whether it is still the same file.",
    tone: "YELLOW",
    tools: {
      file_type_detector: "?",
      file_info_inspector: "i",
      file_extension_inspector: ".?",
      file_checksum: "#",
      file_checksum_verifier: "#=",
      binary_file_compare: "A=B",
      duplicate_file_finder: "×2",
      file_entropy_analyzer: "∿",
      file_size_analyzer: "MB",
      file_list_generator: "≡",
    },
  },
  {
    title: "Rename",
    description: "See every new name first, then take renamed copies.",
    tone: "PINK",
    tools: {
      bulk_file_renamer: "1 2",
      file_name_cleaner: "a?b",
      file_name_case_converter: "Aa",
      file_extension_renamer: ".md",
    },
  },
  {
    title: "Down to the bytes",
    description: "For the moments when only the raw data will do.",
    tone: "SKY",
    tools: {
      hex_editor: "HEX",
      binary_file_viewer: "01",
      file_to_hex: "→6A",
      hex_to_file: "6A→",
      file_to_base64: "→64",
      base64_to_file: "64→",
    },
  },
]);

export default function FilesHome() {
  return (
    <HubPage
      id="files"
      description={DESCRIPTION}
      index={{
        title: "The whole cabinet.",
        description:
          "Each tool on its own page, with more settings than fit up here.",
        placeholder: "Try “excel”, “checksum” or “rename”",
        noun: "file tools",
        groups: GROUPS,
      }}
      privacy={{
        title: "Opened, not uploaded.",
        facts: [
          [
            "Read in this tab",
            "Your browser reads the file into memory. No copy goes to a server.",
          ],
          [
            "Originals stay put",
            "Every result is a new file. Nothing on your disk is changed, renamed or deleted.",
          ],
          [
            "Careful with archives",
            "Locked, oversized and booby-trapped archives are refused before anything is unpacked.",
          ],
          [
            "Limits, stated plainly",
            "16 MB per file, 64 MB and 50 files together. Close the tab and they are gone.",
          ],
        ],
      }}
      faqs={[
        {
          q: "How does the page know what a file is?",
          a: "Most formats begin with a fixed pattern of bytes. A PNG starts with the same eight every time, whatever its name says. Files without such a pattern, like CSV or plain text, are recognized by their content and are a well-founded guess.",
        },
        {
          q: "What is the fingerprint?",
          a: "A picture of the file, drawn from its bytes in order. Text shows as lime, compressed data as an even mix, empty stretches as dark. Files of the same type tend to look alike. For large files it is a sample, not every byte.",
        },
        {
          q: "What is a checksum good for?",
          a: "It tells you whether two files are identical. If a website lists a SHA-256 next to a download, compare it with yours: the same value means the file arrived complete and unchanged.",
        },
        {
          q: "Is this a virus scanner?",
          a: "No. A correct type or a matching checksum does not mean a file is safe to open.",
        },
        {
          q: "Can it open 7-Zip or RAR?",
          a: "It recognizes them but cannot unpack them. ZIP, TAR and GZIP work.",
        },
      ]}
      also={
        <>
          Pictures, documents and media have their own studios:{" "}
          <Link href="/image">image</Link>, <Link href="/pdf">PDF</Link>,{" "}
          <Link href="/audio">audio</Link> and <Link href="/video">video</Link>.
        </>
      }
    >
      <FilesStudio />
    </HubPage>
  );
}

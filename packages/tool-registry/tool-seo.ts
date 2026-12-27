import type { RegisteredTool } from "./index.ts";

/**
 * Search titles and descriptions of tool pages. Names and descriptions in the
 * registry stay as they are for the page, the API and the agents; this file
 * says the same in the words people search for.
 *
 * Every claim must be true for the page: tools that only plan or estimate say
 * so, and nothing promises a result the tool cannot give.
 */

/** Room for the title in front of " | ZappyKit" within about 60 characters. */
export const TITLE_LIMIT = 49;
export const DESCRIPTION_LIMIT = 158;

type Copy = readonly [title: string, description?: string];

/** By `category/slug`. A missing description falls back to the rule below. */
const COPY: Readonly<Record<string, Copy>> = {
  // PDF
  "pdf/merge": [
    "Merge PDF Files Online — Free, No Upload",
    "Combine PDF files into one, in the order you want. Drag, rotate or remove pages first. Free, no sign-up, and your files never leave your device.",
  ],
  "pdf/split": [
    "Split PDF Online — Free, No Upload",
    "Split a PDF into single pages, page ranges or equal parts and download them as PDFs or a ZIP. Free, and your file stays on your device.",
  ],
  "pdf/compress": [
    "Compress PDF Online — Free, No Upload",
    "Make a PDF smaller for email or upload. Pick how strongly to compress it and see the new size. Free, and your file never leaves your device.",
  ],
  "pdf/compress-to-size": [
    "Compress PDF to 100KB, 200KB, 500KB or 1MB",
    "Choose a size such as 100 KB, 200 KB or 1 MB and get the PDF as close to it as possible. Free, in your browser, with no upload.",
  ],
  "pdf/organize": ["Organize PDF Pages — Reorder, Rotate, Delete"],
  "pdf/reorder-pages": ["Reorder PDF Pages Online — Free, No Upload"],
  "pdf/delete-pages": ["Delete Pages from PDF — Free, No Upload"],
  "pdf/extract-pages": ["Extract Pages from PDF — Free, No Upload"],
  "pdf/insert-pages": ["Insert Pages into PDF — Free, No Upload"],
  "pdf/duplicate-pages": ["Duplicate PDF Pages — Free, No Upload"],
  "pdf/reverse-pages": ["Reverse PDF Page Order — Free, No Upload"],
  "pdf/rotate": ["Rotate PDF Pages Online — Free, No Upload"],
  "pdf/crop": ["Crop PDF Online — Free, No Upload"],
  "pdf/resize": ["Resize PDF Pages to A4, Letter and More — Free"],
  "pdf/edit": [
    "Edit PDF Online — Add Text, Images and Shapes",
    "Add text, images, shapes and drawings to a PDF in a visual editor and download the result. Free, no sign-up, and nothing is uploaded.",
  ],
  "pdf/annotate": [
    "Annotate PDF Online — Highlight, Draw, Comment",
    "Highlight, underline, draw and add notes or text boxes to a PDF. Free, in your browser, with no upload.",
  ],
  "pdf/sign": [
    "Sign PDF Online — Draw or Type Your Signature",
    "Draw, type or add a picture of your signature and place it on a PDF with your name and date. Free, no upload. Not a certified digital signature.",
  ],
  "pdf/fill-forms": [
    "Fill PDF Forms Online — Free, No Upload",
    "Fill in text fields, checkboxes and dropdowns of a PDF form and download the finished copy. Free, and your answers stay on your device.",
  ],
  "pdf/add-watermark": ["Add Watermark to PDF — Free, No Upload"],
  "pdf/add-page-numbers": [
    "Add Page Numbers to PDF — Free, No Upload",
    "Number the pages of a PDF. Choose the position, format, font and first number. Free, in your browser, with no upload.",
  ],
  "pdf/add-header-footer": ["Add Header and Footer to PDF — Free"],
  "pdf/protect": [
    "Password Protect PDF — Free, No Upload",
    "Lock a PDF with a password and choose whether others can print, copy or edit it. AES-256 encryption, free, and nothing is uploaded.",
  ],
  "pdf/unlock": [
    "Unlock PDF — Remove a Password You Know",
    "Remove the password from a PDF when you know it, so it opens without asking. Free, in your browser. It does not crack unknown passwords.",
  ],
  "pdf/redact": [
    "Redact PDF Online — Black Out Text for Good",
    "Black out private parts of a PDF and remove the text underneath for good. You get a clean copy, free and without uploading the file.",
  ],
  "pdf/ocr": [
    "OCR PDF Online — Make a Scan Searchable, Free",
    "Turn a scanned PDF into one you can search and copy from, and get the text as well. Free, in your browser, with no upload.",
  ],
  "pdf/compare": [
    "Compare Two PDF Files Online — Free, No Upload",
    "See what changed between two PDFs, in the text and on the page, and download a report. Free, and both files stay on your device.",
  ],
  "pdf/repair": [
    "Repair a Damaged PDF — Free, No Upload",
    "Try to recover a PDF that will not open and check that the repaired copy works. Free, in your browser, with no upload.",
  ],
  "pdf/flatten": ["Flatten PDF Online — Free, No Upload"],
  "pdf/info": ["PDF Info Viewer — Pages, Fonts and Metadata"],
  "pdf/edit-metadata": ["Edit PDF Metadata — Title, Author, Keywords"],
  "pdf/extract-images": ["Extract Images from PDF — Free, No Upload"],
  "pdf/pdf-page-previewer": ["PDF Page Previewer — Free Online, No Upload"],
  "pdf/jpg-to-pdf": [
    "JPG to PDF Converter — Free, No Upload",
    "Turn one or more JPG photos into a PDF. Choose the page size, margins and quality. Free, no sign-up, and your photos stay on your device.",
  ],
  "pdf/png-to-pdf": ["PNG to PDF Converter — Free, No Upload"],
  "pdf/webp-to-pdf": ["WebP to PDF Converter — Free, No Upload"],
  "pdf/tiff-to-pdf": ["TIFF to PDF Converter — Free, No Upload"],
  "pdf/svg-to-pdf": [
    "SVG to PDF Converter — Free, No Upload",
    "Convert an SVG drawing into a PDF page that stays sharp at any size. Free, in your browser, with no upload.",
  ],
  "pdf/images-to-pdf": ["Images to PDF — Combine Photos into One PDF"],
  "pdf/text-to-pdf": ["Text to PDF Converter — Free, No Upload"],
  "pdf/html-to-pdf": [
    "HTML to PDF Converter — Free, No Upload",
    "Turn simple HTML with headings, lists, bold text and tables into a clean PDF. Free, in your browser. Styles and scripts are left out.",
  ],
  "pdf/to-word": [
    "PDF to Word Converter — Free, No Upload",
    "Turn a PDF into a Word document you can edit. Text and headings carry over; complex layouts may need tidying. Free, with no upload.",
  ],
  "pdf/to-excel": [
    "PDF to Excel Converter — Free, No Upload",
    "Pull tables out of a PDF into an Excel file you can edit. Works best with clear rows and columns. Free, with no upload.",
  ],
  "pdf/to-powerpoint": ["PDF to PowerPoint Converter — Free, No Upload"],
  "pdf/to-jpg": [
    "PDF to JPG Converter — Free, No Upload",
    "Save the pages of a PDF as JPG images at the quality you choose. Several pages arrive as a ZIP. Free, with no upload.",
  ],
  "pdf/to-png": ["PDF to PNG Converter — Free, No Upload"],
  "pdf/to-webp": ["PDF to WebP Converter — Free, No Upload"],
  "pdf/to-text": [
    "PDF to Text — Extract Text Free, No Upload",
    "Copy the text out of a PDF or save it as a TXT file. Choose the pages you need. Free, in your browser, with no upload.",
  ],

  // Image
  "image/convert": [
    "Image Converter — JPG, PNG, WebP, AVIF and More",
    "Convert images between JPG, PNG, WebP, AVIF, GIF and BMP. Also opens TIFF, ICO and SVG files. Free, in your browser, with no upload.",
  ],
  "image/compress": [
    "Compress Images Online — Free, No Upload",
    "Make JPG, PNG, WebP and other images smaller. Choose the quality and compare the file size before and after. Free, with no upload.",
  ],
  "image/compress-jpg": [
    "Compress JPG Online — Free, No Upload",
    "Make a JPG photo smaller by choosing its quality or largest size. See how much you save. Free, in your browser, with no upload.",
  ],
  "image/compress-png": [
    "Compress PNG Without Losing Quality — Free",
    "Make PNG files smaller without changing a single pixel. If no smaller file is possible, you keep the original. Free, with no upload.",
  ],
  "image/compress-webp": ["Compress WebP Online — Free, No Upload"],
  "image/compress-avif": [
    "Compress AVIF Online — Free, No Upload",
    "Make AVIF images smaller by lowering their quality or dimensions. Free, in your browser, with no upload.",
  ],
  "image/compress-gif": [
    "Compress GIF Online — Free, No Upload",
    "Make an animated GIF smaller with fewer colors, a smaller size or fewer frames. It stays animated. Free, with no upload.",
  ],
  "image/compress-to-size": [
    "Compress Image to 50KB, 100KB or 200KB — Free",
    "Choose a size such as 50 KB, 100 KB or 1 MB and get the image as close to it as possible. Free, in your browser, with no upload.",
  ],
  "image/bulk-compress": ["Bulk Image Compressor — Up to 20 Images, Free"],
  "image/optimize-for-web": ["Optimize Images for Web — Free, No Upload"],
  "image/progressive-jpeg": [
    "Progressive JPEG Converter — Free, No Upload",
    "Save an image as a progressive JPEG, which shows a full preview early while it loads. Free, in your browser, with no upload.",
  ],
  "image/resize": [
    "Resize Image Online — Free, No Upload",
    "Change the width and height of a JPG, PNG, WebP or other image, or scale it. Keep its shape or crop it to fit. Free, with no upload.",
  ],
  "image/bulk-resize": ["Bulk Image Resizer — Up to 20 Images, Free"],
  "image/resize-percentage": ["Resize Image by Percentage — Free, No Upload"],
  "image/physical-size": ["Resize Image in CM, MM or Inches — Free"],
  "image/dpi": [
    "Change Image DPI Online — Free, No Upload",
    "Set a JPG or PNG to 300 DPI or any other value for printing. The pixels stay exactly the same. Free, with no upload.",
  ],
  "image/crop": [
    "Crop Image Online — Free, No Upload",
    "Cut an image to the exact area you want and see its new size before you download it. Free, in your browser, with no upload.",
  ],
  "image/circle-crop": [
    "Circle Crop Image — Free, No Upload",
    "Crop a photo into a circle with a see-through background, ready for a profile or logo. Free, in your browser, with no upload.",
  ],
  "image/rotate": ["Rotate Image Online — Free, No Upload"],
  "image/flip": [
    "Flip Image Online — Mirror a Photo Free",
    "Mirror an image left to right or turn it upside down without losing quality. Free, in your browser, with no upload.",
  ],
  "image/aspect-ratio": ["Change Image Aspect Ratio — 16:9, 1:1, 4:5"],
  "image/add-padding": ["Add Padding to Image — Free, No Upload"],
  "image/add-border": ["Add Border to Image — Free, No Upload"],
  "image/add-text": ["Add Text to Image Online — Free, No Upload"],
  "image/rounded-corners": [
    "Round Image Corners Online — Free, No Upload",
    "Give an image rounded corners with a see-through background, for cards, avatars and product pictures. Free, with no upload.",
  ],
  "image/extend-canvas": ["Extend Image Canvas — Free, No Upload"],
  "image/brightness": ["Adjust Image Brightness Online — Free"],
  "image/contrast": ["Adjust Image Contrast Online — Free"],
  "image/saturation": ["Adjust Image Saturation Online — Free"],
  "image/exposure": ["Adjust Photo Exposure Online — Free"],
  "image/temperature": ["Adjust Photo Color Temperature — Free"],
  "image/sharpen": [
    "Sharpen Image Online — Free, No Upload",
    "Make a soft photo look crisper. Adjust the amount and radius while you watch. Free, in your browser, with no upload.",
  ],
  "image/blur": [
    "Blur Image Online — Free, No Upload",
    "Blur a whole picture softly and set how strong it is. Free, in your browser, with no upload.",
  ],
  "image/noise-reduction": [
    "Remove Noise from Photos — Free, No Upload",
    "Smooth out grain and speckles in a photo while keeping edges sharp. Set the strength yourself. Free, with no upload.",
  ],
  "image/grayscale": [
    "Convert Image to Black and White — Free",
    "Turn a color image into black and white, fully or partly. See-through areas stay as they are. Free, with no upload.",
  ],
  "image/sepia": ["Sepia Filter Online — Free, No Upload"],
  "image/invert": [
    "Invert Image Colors Online — Free, No Upload",
    "Turn a picture into its negative by inverting every color. See-through areas stay as they are. Free, with no upload.",
  ],
  "image/auto-enhance": [
    "Enhance Photo Automatically — Free, No Upload",
    "Improve the light, contrast and color of a photo in one step, based on the photo itself. Free, in your browser, with no upload.",
  ],
  "image/remove-background": [
    "Remove Image Background — Free, No Upload",
    "Cut out the subject of a photo and get a PNG with a see-through background. It runs on your device, free and without an upload.",
  ],
  "image/change-background": [
    "Change Photo Background Color — Free",
    "Replace the background of a photo with a plain color or a gradient. It runs on your device, free and without an upload.",
  ],
  "image/make-transparent": [
    "Make Image Background Transparent — Free",
    "Make one color of an image see-through, such as a white background around a logo. Adjust how much it takes. Free, with no upload.",
  ],
  "image/upscale": [
    "Upscale Image 2x, 3x or 4x — Free, No Upload",
    "Enlarge a small image two, three or four times with a neural model that runs on your device. Free, with no upload.",
  ],
  "image/remove-object": [
    "Remove Object from Photo — Free, No Upload",
    "Mark something you do not want in a photo and have the area filled in. It runs on your device, free and without an upload.",
  ],
  "image/pixelate": ["Pixelate Image Online — Free, No Upload"],
  "image/blur-face": [
    "Blur Faces in a Photo — Free, No Upload",
    "Blur or pixelate faces and other private parts of a photo before you share it. Mark the areas yourself. Free, with no upload.",
  ],
  "image/ocr": [
    "Image to Text (OCR) — Free, No Upload",
    "Copy the text out of a photo, scan or screenshot, in 12 languages. Free, in your browser, and the picture is never uploaded.",
  ],
  "image/collage": ["Photo Collage Maker — Free, No Upload"],
  "image/combine": ["Combine Images Side by Side or in a Grid"],
  "image/watermark": ["Add Watermark to Photo — Free, No Upload"],
  "image/split-grid": ["Split Image into Grid — Free, No Upload"],
  "image/instagram-grid": ["Instagram Grid Maker — Split a Photo Free"],
  "image/meme-generator": [
    "Meme Generator — Free Online, No Upload",
    "Put bold captions on the top and bottom of any picture. The text sizes itself to fit. Free, no sign-up and no upload.",
  ],
  "image/passport-photo": [
    "Passport Photo Maker — Free, No Upload",
    "Crop a photo to passport or visa size, such as 2×2 inches or 35×45 mm, and print a sheet. Free. Check your country's rules first.",
  ],
  "image/social-media-resizer": [
    "Social Media Image Resizer — Free, No Upload",
    "Resize a picture for Instagram, Facebook, YouTube, TikTok, LinkedIn, Pinterest, X or WhatsApp. Free, with no upload.",
  ],
  "image/youtube-thumbnail": [
    "YouTube Thumbnail Maker — Free, 1280×720",
    "Make a 1280×720 YouTube thumbnail from your own picture, with a headline, badge and ready layouts. Free, with no upload.",
  ],
  "image/profile-picture": ["Profile Picture Maker — Free, No Upload"],
  "image/favicon-generator": [
    "Favicon Generator — ICO, PNG and Apple Icon",
    "Make every favicon a website needs from one image: ICO, PNG, Apple touch icon, manifest and HTML code in a ZIP. Free, with no upload.",
  ],
  "image/image-to-ico": [
    "Image to ICO Converter — Free, No Upload",
    "Turn a PNG, JPG or other image into a real ICO file with several icon sizes. Free, in your browser, with no upload.",
  ],
  "image/image-to-base64": [
    "Image to Base64 Converter — Free, No Upload",
    "Turn an image into a Base64 string or data URL to paste into HTML, CSS or JSON. Free, in your browser, with no upload.",
  ],
  "image/metadata": [
    "EXIF Viewer — See Photo Metadata and GPS Free",
    "See what is hidden in a photo: camera, date, GPS location, DPI and more. Free, and the photo never leaves your device.",
  ],
  "image/remove-metadata": [
    "Remove EXIF and GPS Data from Photos — Free",
    "Strip the location, camera details and other hidden data from a photo before you share it. Free, in your browser, with no upload.",
  ],
  "image/color-palette": ["Color Palette from Image — HEX, RGB and HSL"],
  "image/compare": [
    "Compare Two Images Online — Free, No Upload",
    "Find the differences between two images. See them side by side, with changed pixels marked. Free, in your browser, with no upload.",
  ],
  "image/heic-to-jpg": [
    "Convert HEIC to JPG Online — Free, No Upload",
    "Open iPhone HEIC photos anywhere by turning them into JPG. Choose the quality. Free, and your photos never leave your device.",
  ],
  "image/heic-to-png": [
    "HEIC to PNG Converter — Free, No Upload",
    "Turn iPhone HEIC photos into PNG files without losing quality. Free, and your photos never leave your device.",
  ],
  "image/jpg-to-png": [
    "Convert JPG to PNG Online — Free, No Upload",
    "Turn a JPG photo into a PNG at the same size, the right way up and without further loss. Free, in your browser, with no upload.",
  ],
  "image/svg-to-jpg": [
    "SVG to JPG Converter — Free, No Upload",
    "Turn an SVG drawing into a JPG picture on the background color you choose. Free, in your browser, with no upload.",
  ],
  "image/svg-to-png": [
    "SVG to PNG Converter — Free, No Upload",
    "Turn an SVG drawing into a PNG with a see-through background, at any size you need. Free, in your browser, with no upload.",
  ],
  "image/tiff-to-jpg": [
    "TIFF to JPG Converter — Free, No Upload",
    "Turn a TIFF image into a JPG that opens anywhere. It converts the first page. Free, in your browser, with no upload.",
  ],
  "image/tiff-to-png": [
    "TIFF to PNG Converter — Free, No Upload",
    "Turn a TIFF image into a PNG without losing quality. Free, in your browser, with no upload.",
  ],
  "image/jpg-to-avif": [
    "JPG to AVIF Converter — Free, No Upload",
    "Turn JPG photos into AVIF, a newer format that often needs less space at the same quality. Free, with no upload.",
  ],
  "image/avif-to-jpg": [
    "AVIF to JPG Converter — Free, No Upload",
    "Turn an AVIF image into a JPG that opens in every app. Choose the quality and background. Free, with no upload.",
  ],

  // Text
  "text/word-counter": [
    "Word Counter — Count Words and Characters Free",
    "Count the words, characters and paragraphs of a text and see how long it takes to read. Free, and your text stays on your device.",
  ],
  "text/character-counter": [
    "Character Counter — Free Online",
    "Count the characters in a text, with and without spaces. Emoji count as one. Free, and your text stays on your device.",
  ],
  "text/case-converter": [
    "Case Converter — Upper, Lower, Title, Sentence",
    "Change text to upper, lower, title or sentence case, or to camelCase, snake_case and more. Free, and your text stays on your device.",
  ],
  "text/uppercase": [
    "Convert Text to Uppercase Online — Free",
    "Turn any text into CAPITAL LETTERS, including accented letters. Paste, convert and copy. Free, with no upload.",
  ],
  "text/lowercase": [
    "Convert Text to Lowercase Online — Free",
    "Turn text in capitals into small letters, including accented letters. Paste, convert and copy. Free, with no upload.",
  ],
  "text/capitalize-words": ["Capitalize the First Letter of Each Word"],
  "text/toggle-case": ["Toggle Case Converter — Swap Upper and Lower"],
  "text/alternate-case": ["Alternating Case Converter — aLtErNaTiNg Text"],
  "text/text-diff": [
    "Compare Two Texts Online — Find Differences",
    "Paste two versions of a text and see which lines were added or removed. Free, and your text stays on your device.",
  ],
  "text/similarity": [
    "Text Similarity Checker — Compare Two Texts",
    "See how alike two texts are, as a score, by their letters and words. It does not search the web for copies. Free, with no upload.",
  ],
  "text/find-replace": ["Find and Replace Text Online — Free"],
  "text/regex-replace": ["Regex Replace Online — Free"],
  "text/remove-duplicate-lines": ["Remove Duplicate Lines Online — Free"],
  "text/remove-line-breaks": ["Remove Line Breaks from Text — Free Online"],
  "text/remove-extra-spaces": ["Remove Extra Spaces from Text — Free Online"],
  "text/remove-all-whitespace": ["Remove All Spaces from Text — Free Online"],
  "text/remove-html-tags": [
    "Remove HTML Tags from Text — Free Online",
    "Paste HTML and get plain text. Scripts and styles are dropped and paragraphs keep their breaks. Free, with no upload.",
  ],
  "text/remove-accents": [
    "Remove Accents from Text — Free Online",
    "Turn é, ñ or ü into e, n or u, and if you want ß, ø and ł too. Free, and your text stays on your device.",
  ],
  "text/unicode-normalizer": ["Unicode Normalizer — NFC, NFD, NFKC, NFKD"],
  "text/reverse": [
    "Reverse Text Online — Write Backwards, Free",
    "Write any text backwards. Emoji, flags and accented letters stay whole. Free, and your text stays on your device.",
  ],
  "text/reverse-lines": ["Reverse Line Order Online — Free"],
  "text/sort-lines": ["Sort Lines Alphabetically Online — Free"],
  "text/shuffle-lines": ["Shuffle Lines Randomly — Free Online"],
  "text/repeat": ["Text Repeater — Repeat Text Many Times, Free"],
  "text/split": ["Split Text Online — by Line, Word or Comma"],
  "text/add-prefix-suffix": ["Add Text to the Start or End of Each Line"],
  "text/add-line-numbers": ["Add Line Numbers to Text — Free Online"],
  "text/extract-between": ["Extract Text Between Two Characters or Tags"],
  "text/extract-emails": ["Extract Email Addresses from Text — Free"],
  "text/extract-phones": ["Extract Phone Numbers from Text — Free"],
  "text/extract-urls": ["Extract URLs from Text — Free Online"],
  "text/extract-numbers": ["Extract Numbers from Text — Free Online"],
  "text/extract-hashtags": ["Extract Hashtags from Text — Free Online"],
  "text/extract-mentions": ["Extract @Mentions from Text — Free Online"],
  "text/keyword-frequency": ["Word Frequency Counter — Free Online"],
  "text/readability": [
    "Readability Checker — Flesch-Kincaid Score",
    "See how easy an English text is to read, with Flesch-Kincaid, Gunning Fog and other scores. Free, and your text stays private.",
  ],
  "text/text-to-speech": [
    "Text to Speech Online — Free, No Sign-Up",
    "Have your browser read a text aloud. Choose the voice, speed and pitch. Free, with no sign-up.",
  ],
  "text/to-morse": ["Text to Morse Code Translator — Free"],
  "text/from-morse": ["Morse Code to Text Translator — Free"],
  "text/to-binary": ["Text to Binary Converter — Free Online"],
  "text/from-binary": ["Binary to Text Converter — Free Online"],
  "text/to-hex": ["Text to Hex Converter — Free Online"],
  "text/from-hex": ["Hex to Text Converter — Free Online"],
  "text/to-ascii": [
    "Text to ASCII Converter — Free Online",
    "Turn each character of a text into its code number, in decimal or hexadecimal. Free, and your text stays on your device.",
  ],
  "text/from-ascii": ["ASCII to Text Converter — Free Online"],
  "text/html-to-markdown": [
    "HTML to Markdown Converter — Free Online",
    "Turn HTML into clean Markdown. Scripts, styles and unsafe links are left out. Free, and your text stays on your device.",
  ],
  "text/markdown-to-html": ["Markdown to HTML Converter — Free Online"],
  "text/markdown-preview": ["Markdown Preview Online — Free"],
  "text/slug": ["URL Slug Generator — Free Online"],

  // Files
  "files/extract-zip": [
    "Open ZIP Files Online — Extract Free, No Upload",
    "Open a ZIP file in your browser and download what is inside, one file at a time. Free, and nothing is uploaded.",
  ],
  "files/zip-creator": ["Create ZIP File Online — Free, No Upload"],
  "files/zip-inspector": ["ZIP File Viewer — See Contents, No Upload"],
  "files/tar-extract": [
    "Extract TAR Files Online — Free, No Upload",
    "Open a TAR archive in your browser and download the files inside. Free, and nothing is uploaded.",
  ],
  "files/targz-extract": [
    "Extract TAR.GZ Online — Free, No Upload",
    "Open a .tar.gz or .tgz archive in your browser and download the files inside. Free, and nothing is uploaded.",
  ],
  "files/gzip-decompress": [
    "Open GZ Files Online — Free, No Upload",
    "Unpack a .gz file in your browser and download the original. Free, and nothing is uploaded.",
  ],
  "files/detect-type": [
    "File Type Checker — Identify Any File, Free",
    "Find out what a file really is, even with a wrong or missing extension. Free, with no upload. It is not a virus scan.",
  ],
  "files/checksum": ["File Checksum Calculator — SHA-256, MD5, CRC32"],
  "files/verify-checksum": ["Verify File Checksum Online — Free, No Upload"],
  "files/compare": ["Compare Two Files Online — Free, No Upload"],
  "files/find-duplicates": [
    "Find Duplicate Files Online — Free, No Upload",
    "Choose files and see which are exact copies and how much space they waste. Free, with no upload, and nothing is deleted.",
  ],
  "files/entropy": ["File Entropy Calculator — Free, No Upload"],
  "files/xlsx-to-csv": [
    "Excel to CSV Converter — Free, No Upload",
    "Turn a sheet of an Excel file into CSV, with dates and text kept readable. Free, in your browser, with no upload.",
  ],
  "files/csv-to-xlsx": [
    "CSV to Excel Converter — Free, No Upload",
    "Turn CSV text into an Excel file. Values are kept as text and never run as formulas. Free, in your browser, with no upload.",
  ],
  "files/docx-to-txt": [
    "Word to Text Converter (DOCX to TXT) — Free",
    "Get the plain text out of a Word document, including tables. Formatting is left out. Free, in your browser, with no upload.",
  ],
  "files/txt-to-docx": ["Text to Word Converter (TXT to DOCX) — Free"],
  "files/split": ["Split a File into Parts — Free, No Upload"],
  "files/join": ["Join Split Files Online — Free, No Upload"],
  "files/bulk-rename": ["Bulk File Renamer Online — Free, No Upload"],
  "files/hex-editor": ["Hex Editor Online — Free, No Upload"],
  "files/binary-viewer": ["Binary and Hex File Viewer — Free, No Upload"],

  // Audio
  "audio/audio-trimmer": [
    "Trim Audio Online — Free, No Upload",
    "Cut an audio file to the start and end you choose and download the clip. Free, in your browser, with no upload.",
  ],
  "audio/audio-cutter": [
    "Audio Cutter Online — Free, No Upload",
    "Cut parts out of a recording, or keep only the parts you want, and join the rest. Free, in your browser, with no upload.",
  ],
  "audio/audio-merger": ["Merge Audio Files Online — Free, No Upload"],
  "audio/audio-splitter": ["Split Audio Files Online — Free, No Upload"],
  "audio/universal-audio-converter": [
    "Audio to WAV Converter — MP3, M4A, OGG, FLAC",
  ],
  "audio/audio-volume-booster": [
    "Increase Audio Volume Online — Free, No Upload",
  ],
  "audio/audio-normalizer": ["Normalize Audio Volume Online — Free"],
  "audio/audio-noise-reduction": [
    "Remove Background Noise from Audio — Free",
    "Reduce steady noise such as hum, hiss or a fan in a recording. Free, with no upload. It cannot restore speech the noise covers.",
  ],
  "audio/audio-speed-changer": ["Change Audio Speed Online — Free, No Upload"],
  "audio/audio-pitch-changer": [
    "Change Audio Pitch Online — Free, No Upload",
    "Make a recording higher or lower by up to 12 semitones while its length stays the same. Free, in your browser, with no upload.",
  ],
  "audio/audio-equalizer": [
    "Audio Equalizer Online — Free, No Upload",
    "Turn the bass, mids and treble of an audio file up or down and download the result. Free, in your browser, with no upload.",
  ],
  "audio/audio-compressor-limiter": [
    "Audio Compressor and Limiter — Free Online",
    "Even out loud and quiet parts of a recording and stop peaks that are too loud. Free, in your browser, with no upload.",
  ],
  "audio/audio-file-size-compressor": ["Reduce Audio File Size Online — Free"],
  "audio/reverse-audio": [
    "Reverse Audio Online — Free, No Upload",
    "Play any sound backwards and download the reversed file. Free, in your browser, with no upload.",
  ],
  "audio/silence-remover": [
    "Remove Silence from Audio — Free, No Upload",
    "Cut the quiet gaps out of a recording. Set how quiet and how long a gap must be. Free, in your browser, with no upload.",
  ],
  "audio/audio-tone-generator": ["Tone Generator Online — Any Frequency, Free"],
  "audio/audio-fade": [
    "Add Fade In and Fade Out to Audio — Free",
    "Let a sound start softly and end softly. Set the length of each fade to the second. Free, in your browser, with no upload.",
  ],
  "audio/audio-loop-maker": ["Loop Audio Online — Free, No Upload"],
  "audio/audio-spectrum-analyzer": [
    "Audio Spectrum Analyzer Online — Free",
    "See which frequencies a recording contains, which one is strongest and how loud it gets. Free, in your browser, with no upload.",
  ],
  "audio/audio-waveform-generator": [
    "Audio Waveform Data Generator — CSV or JSON",
  ],
  "audio/stereo-to-mono": [
    "Stereo to Mono Converter — Free, No Upload",
    "Mix the left and right side of an audio file into one mono channel. Free, in your browser, with no upload.",
  ],
  "audio/mono-to-stereo": [
    "Mono to Stereo Converter — Free, No Upload",
    "Play a one-sided mono recording on both the left and right speaker. Free, in your browser, with no upload.",
  ],

  // Video. Most of these plan or estimate; the editor lives on /video.
  "video/video-compressor": [
    "Video Compression Calculator — Estimate Size",
    "Enter a bitrate and length to see how large a compressed video will be and how much space you save. Free, in your browser.",
  ],
  "video/compress-video-to-target-size": [
    "Video Bitrate Calculator for a Target File Size",
    "Find the bitrate that brings a video to the file size you need, such as 8 or 25 MB. It says when that size is out of reach. Free.",
  ],
  "video/bulk-video-compressor": [
    "Bulk Video Compression Planner — Estimate Sizes",
  ],
  "video/video-bitrate-changer": [
    "Video Bitrate Calculator — by Resolution, FPS",
  ],
  "video/video-resolution-changer": [
    "Video Resolution Calculator — Keep the Ratio",
  ],
  "video/video-frame-rate-changer": [
    "Frame Rate Conversion Calculator — FPS, Free",
  ],
  "video/video-aspect-ratio-changer": [
    "Video Aspect Ratio Calculator — Crop and Pad",
  ],
  "video/video-trim-planner": [
    "Video Trim Planner — Exact Start and End Times",
    "Check a start and end time against the real length of a video and get exact, frame-accurate cut points. Free, with no upload.",
  ],
  "video/video-speed-planner": [
    "Video Speed Calculator — Length at 0.25x to 4x",
  ],
  "video/video-to-gif-planner": [
    "Video to GIF Planner — Frames, FPS and Delay",
  ],
  "video/video-merger-planner": [
    "Video Length Calculator — Add Up Clip Times",
    "Add up the lengths of several clips and see where each one starts in the joined video. Free, in your browser.",
  ],
  "video/video-thumbnail-generator": [
    "Video Thumbnail Time Planner — Free Online",
  ],
  "video/video-subtitle-editor": [
    "Subtitle Editor Online — Edit SRT and VTT",
    "Open SRT or WebVTT subtitles, shift or stretch the timing, see problems and save as either format. Free, with no upload.",
  ],
  "video/gif-optimizer": ["GIF Optimizer — Make a GIF Smaller, Free"],
  "video/gif-inspector": ["GIF Viewer — Frames, Size, Speed and Loop"],
  "video/media-metadata-inspector": [
    "Video and Audio Metadata Viewer — Free",
    "See the length, size, format and codecs of a video or audio file. Free, in your browser, with no upload.",
  ],

  // Converters
  "converters/length": [
    "Unit Converter — Length, Weight, Temperature",
    "Convert length, area, volume, weight, temperature and speed between metric, US and UK units. Free, with no sign-up.",
  ],
  "converters/convert": ["Convert Units by Typing — “100 cm to inches”"],
  "converters/currency": ["Currency Converter — Free Online"],
  "converters/cooking": [
    "Cooking Converter — Cups, Grams, Oven Temps",
    "Turn cups into grams, tablespoons into millilitres and oven temperatures into °C, °F or gas mark. Free, with no sign-up.",
  ],
  "converters/digital": ["Digital Storage Converter — MB, GB, TB, Binary"],
  "converters/design": ["Pixel Converter — PX to CM, Inches, PT and REM"],
  "converters/construction": ["Construction Unit Converter — Free Online"],
  "converters/engineering": ["Engineering Unit Converter — Free Online"],
  "converters/electronics": ["Electrical Unit Converter — Free Online"],
  "converters/chemistry": ["Chemistry Unit Converter — Moles, Grams, PPM"],
  "converters/aviation": ["Aviation Converter — Knots, Mach, Nautical Miles"],
  "converters/scientific": ["Scientific Unit Converter — Free Online"],
  "converters/international": [
    "Clothing, Shoe and Paper Size Converter — Free",
  ],
  "converters/multiple": ["Convert One Value to Many Units — Free Online"],
  "converters/batch": ["Batch Unit Converter — Convert a List, Free"],
  "converters/table": ["Conversion Chart Generator — Free, CSV Export"],
  "converters/registry": ["List of Units and Conversion Factors — Free"],

  // Developer
  "developer/json": [
    "JSON Tools — Format, Validate and Convert JSON",
    "Format and check JSON, search it, and convert between JSON, YAML, XML, CSV and TypeScript types. Free, and it stays on your device.",
  ],
  "developer/json-formatter": [
    "JSON Formatter and Validator — Free Online",
    "Paste JSON to format, check or minify it and see where an error is. Free, and your data stays on your device.",
  ],
  "developer/base64": [
    "Base64 Encode and Decode Online — Free",
    "Turn text or files into Base64 and back again. Free, and nothing you paste leaves your device.",
  ],
  "developer/url-encoder": [
    "URL Encode and Decode Online — Free",
    "Make text safe for a web address, or turn %20 and other codes back into text. Free, and it stays on your device.",
  ],
  "developer/sha256": [
    "SHA-256 Hash Generator — Free Online",
    "Get the SHA-256 hash of a text or file. Free, and nothing you enter leaves your device.",
  ],
  "developer/code": ["Code Formatter and Minifier — JS, CSS, HTML, SQL"],
  "developer/crypto": ["Hash, HMAC, AES and RSA Tools — Free Online"],
  "developer/encoding": ["Encode and Decode Online — Base64, URL, HTML"],
  "developer/web": ["CSS Generators — Gradient, Shadow, Flexbox"],
  "developer/api": ["API Tester and cURL Converter — Free Online"],
  "developer/database": ["SQL Generator — Build SQL from CSV or JSON"],
  "developer/debugging": ["Regex Tester and Debug Tools — Free Online"],
  "developer/devops": ["Dockerfile, YAML and .gitignore Generator"],

  // Generators
  "generators/qr-code": [
    "QR Code Generator — Free, No Sign-Up",
    "Turn a link or text into a QR code and download it. It never expires, because the content is in the code itself. Free, no sign-up.",
  ],
  "generators/codes": [
    "Barcode and QR Code Generator — Free",
    "Make barcodes, and QR codes for links, Wi-Fi, contacts, events and messages. Free, with no sign-up.",
  ],
  "generators/random": [
    "Password Generator — Strong, Random and Free",
    "Create strong passwords, passphrases, PINs, UUIDs and tokens. They are made on your device and never sent anywhere. Free.",
  ],
  "generators/uuid": [
    "UUID Generator — Random UUID v4, Free",
    "Create one or many random version 4 UUIDs and copy them. Made on your device, free and with no sign-up.",
  ],
  "generators/documents": ["Invoice, Receipt and Letter Generator — Free"],
  "generators/design": ["Color Palette, Gradient and Pattern Generator"],
  "generators/naming": ["Username, Name and Random Text Generator"],
  "generators/mock-data": ["Mock Data Generator — JSON, CSV, XML and SQL"],
  "generators/education": ["Math Worksheet and Flashcard Generator — Free"],
  "generators/everyday": ["Random Name Picker, Wheel and Team Generator"],

  // Daily
  "daily/alarm-clock": ["Online Alarm Clock — Free, With Sound"],
  "daily/countdown-timer": ["Countdown Timer Online — Free, With Sound"],
  "daily/online-stopwatch": ["Online Stopwatch With Laps — Free"],
  "daily/pomodoro-timer": ["Pomodoro Timer Online — Free, No Sign-Up"],
  "daily/world-clock": ["World Clock Online — Compare Time Zones, Free"],
  "daily/holiday-calendar": ["US Federal Holidays for Any Year — Free"],
  "daily/calendar-event-file-builder": [
    "ICS File Generator — Make a Calendar Event",
  ],
  "daily/secret-santa-assignment-tool": [
    "Secret Santa Generator — Free, No Sign-Up",
  ],
  "daily/recipe-serving-adjuster": ["Recipe Scaler — Adjust Servings, Free"],
  "daily/ingredient-substitution-reference": [
    "Ingredient Substitutes for Cooking and Baking",
  ],
  "daily/weighted-decision-matrix": [
    "Weighted Decision Matrix — Free Online Tool",
  ],
  "daily/group-expense-organizer": [
    "Split Group Expenses — Who Owes Whom, Free",
  ],
  "daily/timezone-meeting-planner": ["Time Zone Meeting Planner — Free Online"],

  // Calculators and Finance that people know by another name
  "calculators/percentage": [
    "Percentage Calculator — Free Online",
    "Work out a percentage of a number, a percentage change or the difference between two values. Free, with the formula shown.",
  ],
  "calculators/age": [
    "Age Calculator — Your Exact Age, Free",
    "Enter a date of birth to get an exact age in years, months and days, today or on any date. Free, with no sign-up.",
  ],
  "calculators/scientific": ["Scientific Calculator Online — Free"],
  "calculators/basic": ["Online Calculator — Free and Simple"],
  "finance/emi": ["EMI Calculator — Monthly Loan Payment, Free"],
  "finance/annual-to-hourly-salary": [
    "Salary to Hourly Calculator — Free Online",
  ],
  "finance/hourly-to-annual-salary": [
    "Hourly to Salary Calculator — Free Online",
  ],
  "finance/gross-to-net-salary": [
    "Take-Home Pay Calculator — Gross to Net, Free",
  ],
  "finance/compound-annual-growth-rate": [
    "CAGR Calculator — Free, With Formula",
  ],
  "finance/return-on-investment": ["ROI Calculator — Free, With Formula"],
  "finance/price-to-earnings": ["P/E Ratio Calculator — Free, With Formula"],
  "finance/earnings-per-share": ["EPS Calculator — Free, With Formula"],
  "finance/annual-recurring-revenue": [
    "ARR Calculator — Annual Recurring Revenue",
  ],
  "finance/monthly-recurring-revenue": [
    "MRR Calculator — Monthly Recurring Revenue",
  ],
  "finance/debt-to-income-ratio": [
    "Debt-to-Income Ratio Calculator (DTI) — Free",
  ],
};

const SMALL = new Set(
  "a an and as at by for from in into of on or the to vs with".split(" "),
);

/** "Law of sines calculator" as "Law of Sines Calculator". */
export function titleCase(name: string) {
  return name
    .split(" ")
    .map((word, index) =>
      index > 0 && SMALL.has(word)
        ? word
        : word.replace(/^[a-z]/, (letter) => letter.toUpperCase()),
    )
    .join(" ");
}

type Rule = { endings: readonly string[]; tails: readonly string[] };
const FORMULA: Rule = {
  endings: [" — Free, With Formula", " — Free Online", " — Free"],
  tails: [
    " Free online, with the formula and a worked example.",
    " Free, with the formula shown.",
    " Free online.",
  ],
};
const PLAIN: Rule = {
  endings: [" — Free Online, No Sign-Up", " — Free Online", " — Free"],
  tails: [
    " Free, in your browser, with no sign-up.",
    " Free, with no sign-up.",
    " Free.",
  ],
};
const LOCAL: Rule = {
  endings: [" — Free, No Upload", " — Free Online", " — Free"],
  tails: [
    " Free, in your browser, with no upload.",
    " Free, with no upload.",
    " Free.",
  ],
};
const RULES: Partial<Record<string, Rule>> = {
  calculators: FORMULA,
  finance: FORMULA,
  daily: PLAIN,
  converters: PLAIN,
  generators: PLAIN,
};

/** The longest whole sentences that fit, or whole words of the first one. */
function shorten(text: string) {
  if (text.length <= DESCRIPTION_LIMIT) return text;
  const sentences = text.match(/[^.]+\.(?=\s|$)/g) ?? [];
  let kept = "";
  for (const sentence of sentences) {
    if ((kept + sentence).length > DESCRIPTION_LIMIT) break;
    kept += sentence;
  }
  if (kept.length >= 70) return kept.trim();
  return `${text.slice(0, DESCRIPTION_LIMIT - 1).replace(/[\s,;:]+\S*$/, "")}…`;
}

/** Search title (without the site name) and description of a tool page. */
export function toolSeo(
  tool: Pick<RegisteredTool, "category" | "slug" | "name" | "description">,
) {
  const [title, description] = COPY[`${tool.category}/${tool.slug}`] ?? [];
  const rule = RULES[tool.category] ?? LOCAL;
  const name = titleCase(tool.name);
  const base = shorten(tool.description.trim());
  const ending = rule.endings.find(
    (text) => name.length + text.length <= TITLE_LIMIT,
  );
  const tail = rule.tails.find(
    (text) => base.length + text.length <= DESCRIPTION_LIMIT,
  );
  return {
    title: title ?? name + (ending ?? ""),
    description: description ?? base + (tail ?? ""),
  };
}

/** Every page with its own copy, so tests can find leftovers. */
export const TOOL_SEO_KEYS: readonly string[] = Object.keys(COPY);

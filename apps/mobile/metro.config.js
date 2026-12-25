/* eslint-disable @typescript-eslint/no-require-imports */
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
const stubbedPackages = new Set([
  "@utilora/pdf-engine",
  "@utilora/image-engine",
  "@utilora/archive-engine",
  "@utilora/data-engine",
  "@utilora/text-engine",
  "@utilora/media-engine",
  "@utilora/calculator-engine",
  "pdfjs-dist",
  "@cantoo/pdf-lib",
  "docx",
  "xlsx",
  "pptxgenjs",
  "tesseract.js",
  "utif",
  "@napi-rs/canvas",
]);
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    stubbedPackages.has(moduleName) ||
    [...stubbedPackages].some((name) => moduleName.startsWith(`${name}/`))
  ) {
    return {
      type: "sourceFile",
      filePath: path.resolve(__dirname, "stubs/empty.js"),
    };
  }
  return (originalResolveRequest ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};
module.exports = config;

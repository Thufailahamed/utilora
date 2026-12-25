declare module "qrcode/lib/browser.js" {
  const QRCode: Pick<typeof import("qrcode"), "create" | "toString">;
  export default QRCode;
}

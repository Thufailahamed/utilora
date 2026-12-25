export const FORMAT_NAMES = {
  icns: "Mac (.icns)",
  ico: "Windows (.ico)",
  png: "PNG (1024 px)",
};
export const countLabel = (n: number) =>
  `${n.toLocaleString("en")} ${n === 1 ? "folder" : "folders"}`;
export const designLabel = (n: number) =>
  `${n.toLocaleString("en")} ${n === 1 ? "design" : "designs"}`;

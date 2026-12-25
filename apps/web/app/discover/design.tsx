import { useState } from "react";
import { viewFor, type Site } from "@utilora/tool-registry/discover";
import type { Design, Typeface } from "@utilora/tool-registry/discover/design";

const screens = (n: number) =>
  n <= 1.1 ? "One screen" : "About " + Math.round(n) + " screens";
const corners = (radius: number, height: number) =>
  radius < 2
    ? "Square corners"
    : radius >= height / 2 - 2
      ? "Pill shaped"
      : radius + " px corners";
const size = (kilobytes: number) =>
  kilobytes < 1000
    ? Math.round(kilobytes / 10) * 10 + " KB"
    : (kilobytes / 1024).toFixed(1) + " MB";
const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.179;
};
function summary(site: Site, design: Design) {
  const mood = {
    Vivid: "with strong color",
    Accented: "with color accents",
    Neutral: "in mostly neutral tones",
  }[design.mood];
  const faces = [
    ...new Set(
      [design.heading?.name, design.body?.name].filter(
        (n) => n && n !== "System font",
      ),
    ),
  ];
  return (
    `${site.name} has a ${design.theme.toLowerCase()} homepage ${mood}` +
    (faces.length ? `, set in ${faces.join(" and ")}.` : ".") +
    (design.screens <= 1.1
      ? " Everything fits on one screen."
      : ` It scrolls for about ${Math.round(design.screens)} screens` +
        (design.pinned ? " under a header that stays in view." : "."))
  );
}
function Face({ role, face }: { role: string; face: Typeface }) {
  return (
    <div className="dc-face">
      <h3>{role}</h3>
      <strong>{face.name}</strong>
      <p>
        {[
          face.web ? "Web font" : "Device font",
          face.size + " px",
          "weight " + face.weight,
          face.line && "line height " + face.line,
          face.tracking &&
            "tracking " + Number((face.tracking * 100).toFixed(1)) + "%",
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
    </div>
  );
}
export function DesignTheme({ site, design }: { site: Site; design: Design }) {
  const [message, setMessage] = useState("");
  async function copy(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setMessage(hex + " copied");
    } catch {
      setMessage("Copy this color: " + hex);
    }
  }
  const { button } = design;
  const facts: [string, string | false | undefined][] = [
    ["Theme", design.theme + ", " + design.mood.toLowerCase()],
    ["Detected technology", design.tech.join(", ")],
    ["Homepage length", screens(design.screens)],
    ["Header", design.pinned && "Stays in view while scrolling"],
    [
      "Phone layout",
      design.phone ? "Fits a 390 px screen" : "Wider than a 390 px screen",
    ],
    ["Dark mode", design.dark && "Follows the device setting"],
    [
      "Motion and media",
      [design.canvas && "Canvas graphics", design.video && "Video"]
        .filter(Boolean)
        .join(", "),
    ],
    [
      "First load",
      size(design.kilobytes) + " in " + design.requests + " requests",
    ],
  ];
  return (
    <section className="dc-theme" aria-labelledby="dc-theme-title">
      <header>
        <h2 id="dc-theme-title">Design theme</h2>
        <p>{summary(site, design)}</p>
      </header>
      <div className="dc-palette" role="group" aria-label="Color palette">
        {design.colors.map(({ hex, role }) => (
          <button
            key={hex}
            style={{ background: hex, color: isLight(hex) ? "#000" : "#fff" }}
            title="Copy color"
            aria-label={`${role} ${hex}, copy color`}
            onClick={() => copy(hex)}
          >
            <span>{role}</span>
            <strong>{hex}</strong>
          </button>
        ))}
      </div>
      <p className="dc-copied" role="status">
        {message || "Select a color to copy its hex value."}
      </p>
      {(design.heading || design.body || button) && (
        <div className="dc-faces">
          {design.heading && <Face role="Headings" face={design.heading} />}
          {design.body && <Face role="Body text" face={design.body} />}
          {button && (
            <div className="dc-face">
              <h3>Main button</h3>
              <span
                className="dc-sample"
                aria-hidden="true"
                style={{
                  background: button.background,
                  color: button.color,
                  borderRadius: button.radius,
                }}
              >
                Button
              </span>
              <p>
                {button.background} with {button.color} text,{" "}
                {corners(button.radius, button.height).toLowerCase()}
              </p>
            </div>
          )}
        </div>
      )}
      <dl className="dc-facts">
        {facts.map(
          ([key, value]) =>
            value && (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}
export function Views({ site, design }: { site: Site; design: Design }) {
  const views = design.views.filter((v) => v !== "phone");
  if (!views.length) return null;
  return (
    <section className="dc-section">
      <h2>Further down the page</h2>
      <div className={"dc-views" + (views.length === 1 ? " dc-single" : "")}>
        {views.map((view, i) => (
          <img
            key={view}
            src={viewFor(site, view)}
            alt={
              site.name +
              (i ? " homepage around the middle" : " homepage, further down")
            }
            width="1200"
            height="900"
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  {
    os: "Mac",
    file: "PNG or ICNS",
    steps: [
      "Open the downloaded icon in Preview, then press ⌘A and ⌘C.",
      "Select your folder in Finder and press ⌘I.",
      "Click the small icon at the top of the Info window and press ⌘V.",
    ],
    undo: "To undo, select that small icon and press Delete.",
  },
  {
    os: "Windows",
    file: "ICO",
    steps: [
      "Keep the .ico file somewhere permanent, such as Pictures.",
      "Right-click your folder and choose Properties, then Customize.",
      "Choose Change Icon, then Browse, and pick the .ico file.",
    ],
    undo: "To undo, choose Restore Defaults in the same window.",
  },
  {
    os: "Linux",
    file: "PNG",
    steps: [
      "In GNOME Files, right-click the folder and choose Properties.",
      "Click the folder picture at the top.",
      "Pick the downloaded PNG.",
    ],
    undo: "To undo, open the same picker and choose Revert.",
  },
];

export function ApplyGuide() {
  return (
    <section aria-labelledby="fold-apply">
      <div className="fold-head">
        <h2 id="fold-apply">Put it on a folder</h2>
      </div>
      <ul className="fold-guide">
        {STEPS.map((guide) => (
          <li key={guide.os}>
            <h3>
              {guide.os} <small>{guide.file}</small>
            </h3>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p>{guide.undo}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

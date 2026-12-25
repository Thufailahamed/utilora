import { CopyButton } from "./copy-button";

export function CodeBlock({
  code,
  language = "text",
  title,
}: {
  code: string;
  language?: string;
  title?: string;
}) {
  return (
    <div className="code-block">
      <div className="code-block-head">
        <span>{title ?? language}</span>
        <CopyButton
          text={code}
          label="Copy code"
          copiedLabel="Copied"
          className="button button-secondary button-small"
        />
      </div>
      <pre tabIndex={0} aria-label={title ?? `${language} code example`}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

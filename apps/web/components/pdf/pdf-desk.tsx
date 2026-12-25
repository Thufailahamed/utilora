import type { ReactNode } from "react";
import { PdfIcon } from "./pdf-icon";

function Doc({
  tool,
  className,
  children,
}: {
  tool: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`pd-doc ${className}`}>
      <div className="pd-paper">{children}</div>
      <PdfIcon id={tool} />
    </div>
  );
}

/** Five sample documents, each caught in the middle of a job. Decorative. */
export function PdfDesk() {
  return (
    <div className="pd-desk" aria-hidden="true">
      <Doc tool="pdf_redact" className="is-letter">
        <h4>Dear Ms Okafor,</h4>
        <p>
          Thank you for your visit on 14 March. Your account <s>0000 0000 00</s>{" "}
          is now open, and the card will be sent to <s>12 Example Street</s>{" "}
          within five working days.
        </p>
        <p>
          Please call <s>555 0100</s> if anything on this page looks wrong. We
          keep a copy for our records.
        </p>
        <p>
          Kind regards,
          <br />
          <s>Name removed</s>
        </p>
      </Doc>
      <Doc tool="pdf_sign" className="is-contract">
        <h4>Agreement</h4>
        <p>
          This agreement is made between the Studio and the Client. The Studio
          will deliver the work described in Schedule A.
        </p>
        <p>
          Payment is due within thirty days of each invoice. Either side may end
          this agreement with two weeks of notice.
        </p>
        <svg viewBox="0 0 200 70" fill="none">
          <path
            className="pd-ink"
            pathLength="1"
            d="M12 50C24 22 44 2 46 14S22 58 34 56 58 30 66 30 58 54 68 53 84 32 90 32 86 54 98 52 112 14 118 14 104 54 116 53 128 34 136 34 130 54 142 52 160 38 188 34"
          />
          <path className="pd-rule" d="M8 64H192" />
        </svg>
        <small>Signed for the Client</small>
      </Doc>
      <Doc tool="pdf_merge" className="is-cover">
        <img src="/gallery/text.webp" alt="" />
        <h4>The garden report</h4>
        <small>Spring edition, 48 pages</small>
      </Doc>
      <Doc tool="pdf_compress" className="is-invoice">
        <h4>Invoice 0142</h4>
        <table>
          <tbody>
            {[
              ["Site visit", "120.00"],
              ["Planting plan", "480.00"],
              ["Seeds and soil", "96.50"],
              ["Delivery", "18.00"],
            ].map(([item, price]) => (
              <tr key={item}>
                <td>{item}</td>
                <td>{price}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>714.50</td>
            </tr>
          </tfoot>
        </table>
        <p>Due in thirty days. Thank you.</p>
      </Doc>
      <Doc tool="pdf_crop" className="is-photo-page">
        <img src="/gallery/files.webp" alt="" />
        <p>
          The hill above the village is cut twice a year. In between, the grass
          belongs to the wind.
        </p>
      </Doc>
    </div>
  );
}

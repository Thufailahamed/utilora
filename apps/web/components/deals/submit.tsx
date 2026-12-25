"use client";
import { dealsApi } from "@/lib/deals/client";
import { Gate } from "./gate";
import { OfferForm } from "./offer-form";

export function Submit() {
  return (
    <div className="dl-narrow">
      <Gate
        title="Submit an offer"
        intro="Found something good? Send the page. Leave a field empty when the page does not say; please do not guess."
      >
        <OfferForm human send={(offer) => dealsApi("/member/submit", offer)} />
        <p className="dl-muted">
          Do not send referral links, shortened links or offers you are paid to
          share. If you own the store, use the merchant portal.
        </p>
      </Gate>
    </div>
  );
}

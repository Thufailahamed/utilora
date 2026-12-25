"use client";
import { useToast } from "@/components/ui/toast";
import { dealsApi } from "@/lib/deals/client";
import { useDeals } from "./provider";

export function TargetPrice({
  product,
  currency,
}: {
  product: string;
  currency: string;
}) {
  const { withProfile } = useDeals();
  const { notify } = useToast();
  return (
    <form
      className="dl-row"
      onSubmit={(e) => {
        e.preventDefault();
        const digits =
          new Intl.NumberFormat("en", {
            style: "currency",
            currency,
          }).resolvedOptions().maximumFractionDigits ?? 2;
        const targetMinor = Math.round(
          Number(new FormData(e.currentTarget).get("price")) * 10 ** digits,
        );
        void withProfile(async () => {
          await dealsApi("/member/alerts", {
            kind: "target_price",
            target: product,
            targetMinor,
            currency,
          });
          notify("We will tell you when a store reaches that price.");
        });
      }}
    >
      <label className="dl-inline">
        <span>or at {currency}</span>
        <input
          className="input"
          name="price"
          type="number"
          min="0.01"
          step="0.01"
          required
        />
      </label>
      <button className="button button-secondary">Set target</button>
    </form>
  );
}

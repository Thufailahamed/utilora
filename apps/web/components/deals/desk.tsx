"use client";
import { DealsDesk, type Call } from "@utilora/deals-desk";
import { EmptyState } from "@/components/ui/primitives";
import { DealsError, dealsApi } from "@/lib/deals/client";
import { Gate } from "./gate";
import { useDeals } from "./provider";

const call: Call = async (path, body) => {
  try {
    return { data: await dealsApi(`/staff/${path}`, body) };
  } catch (error) {
    return { error: error instanceof DealsError ? error.code : "UNREACHABLE" };
  }
};
export function Desk() {
  const { me } = useDeals();
  return (
    <Gate
      title="Staff desk"
      intro="Check offers, answer reports and look after the catalogue."
    >
      {me?.role ? (
        <DealsDesk call={call} role={me.role} />
      ) : (
        <EmptyState
          title="This area is for staff"
          description="An administrator can give your profile a role."
        />
      )}
    </Gate>
  );
}

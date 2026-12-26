import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { Planner } from "@/components/home/planner/planner";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";
import "./planner.css";

export const metadata = {
  title: "Free 2D and 3D room planner",
  description:
    "Draw walls to scale, add doors, windows and furniture, then walk through your rooms in 3D. Export PDF, PNG or SVG. No account.",
  alternates: { canonical: "/home/planner" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Room planner" },
        ]}
      />
      <PageHeader
        title="Room planner"
        description="Draw in 2D, check it in 3D. Your plan stays in this browser."
      />
      <Planner />
      <section className="hom-notes">
        <div>
          <h2>What it is for</h2>
          <p>
            Trying layouts, checking that furniture fits, and measuring rooms
            for the <Link href="/home/calculators">calculators</Link>. Wall
            lengths on the drawing follow the centre of each wall. Room areas
            are measured between the inside faces.
          </p>
        </div>
        <div>
          <h2>What it is not</h2>
          <p>
            The planner does not check structure, fire safety or building code.
            Before you move a wall, ask an architect or structural engineer.
            Light and shadow are a preview, not a daylight study.
          </p>
        </div>
      </section>
      <AdSlot placement="tool_below_result" pageType="tool" />
    </div>
  );
}

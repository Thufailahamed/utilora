import { HomeProjects } from "@/components/home/projects";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import "../../gradients/gradients.css";
import "../../design/design.css";
import "../home.css";
import "./projects.css";

export const metadata = {
  title: "Home projects",
  description: "Mood boards, budgets, tasks and floor plans in your browser.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/home/projects" },
};
export default function Page() {
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "ZappyKit Home", href: "/home" },
          { label: "Projects" },
        ]}
      />
      <PageHeader
        title="Home projects"
        description="Ideas, plans, money and tasks together. Kept in this browser only, so download a project file as a backup."
      />
      <HomeProjects />
    </div>
  );
}

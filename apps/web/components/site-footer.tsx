import "@/components/home/footer.css";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { footerGroups } from "@/lib/navigation";
import { WeightText } from "@/components/home/weight-text";

export function SiteFooter() {
  return (
    <footer id="footer" className="site-footer">
      <div className="site-footer-inner">
        <div className="ft-top">
          <h2>What’s next on your list?</h2>
          <div>
            <p>
              A complete digital toolkit for people, developers and AI agents.
              Guest-first, privacy-conscious and local wherever the job allows.
            </p>
            <div className="ft-actions">
              <Link href="/tools">
                Find a tool <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/developers">Developer docs</Link>
            </div>
          </div>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          {footerGroups.map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link, index) => (
                  <li key={`${group.title}:${index}:${link.label}`}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="footer-bottom">
          <p>© 2026 ZappyKit. Product in active development.</p>
          <Link href="/status">Service status</Link>
          <Link href="/mobile">Mobile app status</Link>
          <p>
            Verify important results. Draft legal pages are marked for review.
          </p>
        </div>
        <div className="signature" aria-hidden="true">
          <WeightText rest={640} peak={260}>
            zappykit
          </WeightText>
        </div>
      </div>
    </footer>
  );
}

import { Link } from "react-router";
import { SUPPORT_CONTACT_EMAIL } from "@/lib/legal";

const legalLinks = [
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/exit", label: "Emergency exit" },
];

// Small, unobtrusive links to the legal pages and the emergency exit guide.
export function LegalLinks({ className = "", linkClassName = "" }: { className?: string; linkClassName?: string }) {
  return (
    <nav aria-label="Legal and emergency links" className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}>
      {legalLinks.map(link => (
        <Link
          key={link.to}
          to={link.to}
          className={`inline-flex items-center transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${linkClassName}`}
        >
          {link.label}
        </Link>
      ))}
      <a
        href={`mailto:${SUPPORT_CONTACT_EMAIL}`}
        className={`inline-flex items-center transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${linkClassName}`}
      >
        Support
      </a>
    </nav>
  );
}

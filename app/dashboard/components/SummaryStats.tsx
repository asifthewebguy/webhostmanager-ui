import Link from "next/link";

interface Summary {
  domains: number;
  ssl_certs: number;
  wordpress: number;
  email_accounts: number;
}

const CARDS = [
  { key: "domains"        as const, label: "Domains",   href: "/domains",   color: "blue"   },
  { key: "ssl_certs"      as const, label: "SSL Certs", href: "/ssl",       color: "green"  },
  { key: "wordpress"      as const, label: "WordPress", href: "/wordpress", color: "purple" },
  { key: "email_accounts" as const, label: "Email",     href: "/email",     color: "amber"  },
] as const;

export default function SummaryStats({ summary }: { summary: Summary }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {CARDS.map(card => (
        <Link
          key={card.key}
          href={card.href}
          className="rounded-xl border border-[#2a2d3e] bg-[#1e2130] p-5 hover:border-[#3a3d52] transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 mb-2">{card.label}</p>
          <p className="text-3xl font-bold text-slate-200">{summary[card.key]}</p>
        </Link>
      ))}
    </div>
  );
}

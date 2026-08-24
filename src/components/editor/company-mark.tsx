"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";

const COMPANY_DOMAINS: Record<string, string> = {
  google: "google.com",
  stripe: "stripe.com",
};

function companyDomain(company: string) {
  return COMPANY_DOMAINS[company.trim().toLocaleLowerCase()] ?? null;
}

export function CompanyMark({ company }: { company: string }) {
  const domain = companyDomain(company);
  const [failedDomain, setFailedDomain] = useState<string | null>(null);
  return (
    <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-[4px] bg-white text-n35 ring-1 ring-inset ring-n92" aria-hidden="true">
      {domain && failedDomain !== domain ? (
        // Public, keyless favicon endpoint; failure is handled by the fixed-size fallback.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://www.google.com/s2/favicons?domain_url=https://${domain}&sz=32`} alt="" width="16" height="16" loading="lazy" decoding="async" className="size-4 object-contain" onError={() => setFailedDomain(domain)} />
      ) : <Building2 className="size-3" />}
    </span>
  );
}

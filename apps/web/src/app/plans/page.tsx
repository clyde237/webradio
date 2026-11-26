"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Crown } from "lucide-react";
import { formatEurFromCents, formatXaf } from "@webradio/shared";
import { apiFetch } from "@/lib/api";

interface PlanItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceMonthlyXaf: number;
  priceYearlyXaf: number;
  priceMonthlyEurCents: number;
  priceYearlyEurCents: number;
  storageLimitMb: number;
  maxBitrateKbps: number;
  maxTeamMembers: number;
  maxConcurrentListeners: number;
}

export default function PlansPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ plans: PlanItem[] }>("/plans")
      .then((res) => setPlans(res.plans))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <section aria-labelledby="main-heading">
      <div className="section-title-accent" style={{ marginBlockEnd: "0.6rem" }}>
        <span className="section-bar" aria-hidden="true" />
        <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
          Forfaits pour créer votre chaîne eco-live
        </h1>
      </div>
      <p className="muted" style={{ maxWidth: "48rem", marginBlockEnd: "2rem" }}>
        Chaque forfait inclut la diffusion 24/7 (AutoDJ + direct), l’enregistrement des replays et la gestion d’équipe. Le paiement unifié Mobile Money &amp; Cartes bancaires via <strong>SasPay</strong> sera activé en Phase 3 ; dès aujourd’hui, testez la création de chaîne dans l’Espace Chaîne.
      </p>

      {loading ? (
        <p className="muted">Chargement des forfaits…</p>
      ) : (
        <div className="grid-cards">
          {plans.map((plan) => {
            const isPro = plan.slug === "pro";
            return (
              <article
                key={plan.id}
                className={`card ${isPro ? "plan-card-featured" : ""}`}
                style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                  <h2 style={{ margin: 0 }}>{plan.name}</h2>
                  {plan.slug !== "starter" && (
                    <span className="badge badge-premium">
                      <Crown size={13} aria-hidden="true" />
                      {isPro ? "Recommandé" : "Premium"}
                    </span>
                  )}
                </div>

                <p className="muted" style={{ margin: 0 }}>{plan.description}</p>

                <div style={{ paddingBlock: "0.5rem", borderBlock: "1px solid var(--border-subtle)" }}>
                  <div style={{ fontSize: "1.65rem", fontWeight: 700, fontFamily: "var(--font-heading)" }}>
                    {formatXaf(plan.priceMonthlyXaf)}{" "}
                    <span className="caption" style={{ fontWeight: 400 }}>/ mois</span>
                  </div>
                  <div className="caption">
                    Soit {formatEurFromCents(plan.priceMonthlyEurCents)} / mois · Annuel : {formatXaf(plan.priceYearlyXaf)}
                  </div>
                </div>

                <ul style={{ margin: "0.25rem 0", padding: 0, listStyle: "none", display: "grid", gap: "0.55rem", flex: 1 }}>
                  <li style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Check size={16} color="#F11717" aria-hidden="true" />
                    <span>{Math.round(plan.storageLimitMb / 1024)} Go de stockage replays &amp; AutoDJ</span>
                  </li>
                  <li style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Check size={16} color="#F11717" aria-hidden="true" />
                    <span>Qualité audio jusqu’à {plan.maxBitrateKbps} kbps</span>
                  </li>
                  <li style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Check size={16} color="#F11717" aria-hidden="true" />
                    <span>Jusqu’à {plan.maxTeamMembers} animateurs dans l’équipe</span>
                  </li>
                  <li style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Check size={16} color="#F11717" aria-hidden="true" />
                    <span>Jusqu’à {plan.maxConcurrentListeners} auditeurs simultanés</span>
                  </li>
                </ul>

                <Link
                  href="/studio"
                  className={`btn ${isPro ? "btn-primary" : "btn-secondary"} btn-full`}
                >
                  Tester dans l’Espace Chaîne
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

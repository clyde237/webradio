"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Play } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { usePlayer } from "@/context/player-context";
import {
  DAILY_SCHEDULE_BLOCKS,
  fetchFlagshipStation,
  FLAGSHIP_STATION_SLUG,
  type FlagshipStation,
} from "@/lib/station";

export default function EmissionsPage() {
  const { accessToken } = useAuth();
  const { playLive } = usePlayer();
  const [station, setStation] = useState<FlagshipStation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchFlagshipStation(accessToken)
      .then((res) => {
        if (active) setStation(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const streamUrl =
    station?.streamUrl ??
    `${process.env.NEXT_PUBLIC_STREAM_BASE_URL ?? "http://localhost:8000"}/radio/${FLAGSHIP_STATION_SLUG}`;

  return (
    <div>
      <section style={{ marginBlockEnd: "2.5rem" }} aria-labelledby="main-heading">
        <div className="section-title-accent" style={{ marginBlockEnd: "0.5rem" }}>
          <span className="section-bar" aria-hidden="true" />
          <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
            Émissions &amp; Grille des programmes
          </h1>
        </div>
        <p className="muted" style={{ maxInlineSize: "48rem" }}>
          Retrouvez les rendez-vous quotidiens d’eco-live, les créneaux horaires en direct et toutes les émissions disponibles en replay.
        </p>
      </section>

      <section style={{ marginBlockEnd: "3rem" }} aria-labelledby="grille-heading">
        <div className="section-header">
          <div className="section-title-accent">
            <Calendar size={20} color="#F11717" aria-hidden="true" />
            <h2 id="grille-heading" style={{ margin: 0 }}>
              Grille du jour
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              playLive({
                id: station?.id ?? "eco-live-main",
                channelName: "eco-live",
                channelSlug: station?.slug ?? FLAGSHIP_STATION_SLUG,
                streamUrl,
              })
            }
          >
            <Play size={16} fill="currentColor" aria-hidden="true" />
            Écouter le direct
          </button>
        </div>

        <div className="schedule-strip">
          {DAILY_SCHEDULE_BLOCKS.map((slot) => (
            <article
              key={slot.id}
              className={`schedule-slot ${slot.status === "now" ? "is-now" : ""}`}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <span className={`badge ${slot.status === "now" ? "badge-live" : "badge-new"}`}>
                  {slot.status === "now" && <span className="live-dot" aria-hidden="true" />}
                  {slot.statusLabel}
                </span>
                <span className="caption" style={{ fontWeight: 600 }}>{slot.timeRange}</span>
              </div>
              <h3 style={{ margin: "0.3rem 0 0" }}>{slot.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{slot.host}</p>
              <span className="caption">{slot.category}</span>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="catalogue-shows">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 id="catalogue-shows" style={{ margin: 0 }}>
              Catalogue des émissions
            </h2>
          </div>
        </div>

        {loading ? (
          <p className="muted">Chargement des émissions…</p>
        ) : !station || station.shows.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Aucune émission publiée pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {station.shows.map((show) => (
              <article key={show.id} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                <div>
                  <span className="badge badge-new">{show.category}</span>
                </div>
                <h3 style={{ margin: 0 }}>{show.title}</h3>
                <p className="muted" style={{ margin: 0, flex: 1 }}>
                  {show.description || "Émission diffusée sur eco-live."}
                </p>
                <div style={{ paddingBlockStart: "0.35rem" }}>
                  <Link href="/replays" className="btn btn-secondary btn-full">
                    Voir les replays
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

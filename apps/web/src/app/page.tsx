"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Heart, Play, Radio } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import { usePlayer } from "@/context/player-context";
import {
  DAILY_SCHEDULE_BLOCKS,
  fetchFlagshipStation,
  FLAGSHIP_STATION_SLUG,
  type FlagshipStation,
} from "@/lib/station";
import { ReplayCard, type ReplayCardItem } from "@/components/replay-card";

export default function HomePage() {
  const { user, accessToken } = useAuth();
  const { playLive } = usePlayer();
  const [station, setStation] = useState<FlagshipStation | null>(null);
  const [episodes, setEpisodes] = useState<ReplayCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchFlagshipStation(accessToken).catch(() => null),
      apiFetch<{ episodes: ReplayCardItem[] }>("/episodes"),
    ])
      .then(([stationData, epRes]) => {
        if (!active) return;
        setStation(stationData);
        setEpisodes(epRes.episodes);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erreur de chargement.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const currentSlot = DAILY_SCHEDULE_BLOCKS[0];
  const fallbackStreamUrl =
    station?.streamUrl ??
    `${process.env.NEXT_PUBLIC_STREAM_BASE_URL ?? "http://localhost:8000"}/radio/${FLAGSHIP_STATION_SLUG}`;

  async function handleFollowToggle() {
    if (!station || !accessToken) return;
    try {
      const res = await apiFetch<{ followed: boolean }>(
        `/channels/${station.slug}/follow`,
        { method: "POST", accessToken }
      );
      setStation((prev) =>
        prev
          ? {
              ...prev,
              isFollowed: res.followed,
              followersCount: prev.followersCount + (res.followed ? 1 : -1),
            }
          : null
      );
    } catch {
      // ignore
    }
  }

  return (
    <div>
      {/* 1. Single-Radio Live Hero Spread (inspired by FIP / KEXP / Radio Nova) */}
      <section className="hero-banner" aria-labelledby="main-heading">
        <svg
          className="hero-wave-bg"
          viewBox="0 0 1200 400"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,260 C240,180 420,340 720,220 C940,130 1080,260 1200,190 L1200,400 L0,400 Z"
            fill="#FFFFFF"
          />
        </svg>

        <div style={{ position: "relative", zIndex: 2 }}>
          <div style={{ marginBlockEnd: "0.75rem" }}>
            <span
              className="badge"
              style={{ background: "rgb(255 255 255 / 0.18)", color: "#FFFFFF" }}
            >
              <span className="live-dot" aria-hidden="true" />
              À L’ANTENNE MAINTENANT · 24/7
            </span>
          </div>
          <h1 id="main-heading" tabIndex={-1}>
            La webradio qui vous connecte
          </h1>
          <p>
            Écoutez eco-live en direct à tout moment, explorez la grille des émissions et retrouvez chaque replay en qualité Standard ou Éco.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-hero-white"
              onClick={() =>
                playLive({
                  id: station?.id ?? "eco-live-main",
                  channelName: "eco-live",
                  channelSlug: station?.slug ?? FLAGSHIP_STATION_SLUG,
                  streamUrl: fallbackStreamUrl,
                })
              }
            >
              <Play size={18} fill="currentColor" aria-hidden="true" />
              Écouter en direct
            </button>
            <Link href="/direct" className="btn btn-hero-outline">
              <Radio size={18} aria-hidden="true" />
              Ouvrir le studio live
            </Link>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-onair-card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <span className="badge badge-live">
                <span className="live-dot" aria-hidden="true" />
                EN DIRECT
              </span>
              <span className="caption" style={{ fontWeight: 600 }}>
                128 kbps MP3
              </span>
            </div>

            <h2>{currentSlot.title}</h2>
            <p>{currentSlot.host}</p>

            <div className="schedule-progress-track" aria-hidden="true">
              <div
                className="schedule-progress-fill"
                style={{ inlineSize: `${currentSlot.progressPct ?? 50}%` }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap", paddingBlockStart: "0.25rem" }}>
              <span className="caption">{currentSlot.timeRange}</span>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {user && station && (
                  <button
                    type="button"
                    className="btn btn-subtle"
                    style={{ minBlockSize: 40, padding: "0.35rem 0.75rem", fontSize: "0.875rem" }}
                    aria-pressed={station.isFollowed}
                    onClick={handleFollowToggle}
                  >
                    <Heart
                      size={15}
                      fill={station.isFollowed ? "#F11717" : "none"}
                      color="#F11717"
                      aria-hidden="true"
                    />
                    {station.isFollowed ? "Suivie" : "Suivre"}
                  </button>
                )}
                <Link
                  href="/emissions"
                  className="btn btn-ghost"
                  style={{ minBlockSize: 40, padding: "0.35rem 0.65rem", fontSize: "0.875rem" }}
                >
                  Grille du jour
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="alert-banner" role="alert" style={{ marginBlockEnd: "1.5rem" }}>
          {error}
        </div>
      )}

      {/* 2. Now / Next Schedule Strip */}
      <section style={{ marginBlockEnd: "3rem" }} aria-labelledby="schedule-heading">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 id="schedule-heading" style={{ margin: 0 }}>
              À l’antenne &amp; À suivre aujourd’hui
            </h2>
          </div>
          <Link href="/emissions" className="btn btn-ghost" style={{ minBlockSize: 40, padding: "0.35rem 0.75rem" }}>
            Toute la grille des émissions
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="schedule-strip">
          {DAILY_SCHEDULE_BLOCKS.map((slot) => (
            <article
              key={slot.id}
              className={`schedule-slot ${slot.status === "now" ? "is-now" : ""}`}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <span className={`badge ${slot.status === "now" ? "badge-live" : "badge-new"}`}>
                  {slot.status === "now" && <span className="live-dot" aria-hidden="true" />}
                  {slot.statusLabel}
                </span>
                <span className="caption" style={{ fontWeight: 600 }}>
                  {slot.timeRange}
                </span>
              </div>
              <h3 style={{ margin: "0.25rem 0 0" }}>{slot.title}</h3>
              <p className="muted" style={{ margin: 0, fontSize: "0.95rem" }}>
                {slot.host}
              </p>
              {slot.progressPct !== undefined && (
                <div className="schedule-progress-track" aria-hidden="true">
                  <div
                    className="schedule-progress-fill"
                    style={{ inlineSize: `${slot.progressPct}%` }}
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* 3. Recent Replays */}
      <section style={{ marginBlockEnd: "3rem" }} aria-labelledby="replays-heading">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 id="replays-heading" style={{ margin: 0 }}>
              Derniers replays
            </h2>
          </div>
          <Link href="/replays" className="btn btn-ghost" style={{ minBlockSize: 40, padding: "0.35rem 0.75rem" }}>
            Voir tous les replays
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <p className="muted">Chargement des replays…</p>
        ) : episodes.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Aucun replay publié pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {episodes.slice(0, 3).map((ep, idx) => (
              <ReplayCard key={ep.id} episode={ep} isNew={idx === 0} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Flagship Shows */}
      {station && station.shows.length > 0 && (
        <section style={{ marginBlockEnd: "3rem" }} aria-labelledby="shows-heading">
          <div className="section-header">
            <div className="section-title-accent">
              <span className="section-bar" aria-hidden="true" />
              <h2 id="shows-heading" style={{ margin: 0 }}>
                Nos émissions phares
              </h2>
            </div>
            <Link href="/emissions" className="btn btn-ghost" style={{ minBlockSize: 40, padding: "0.35rem 0.75rem" }}>
              Explorer les émissions
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid-cards">
            {station.shows.map((s) => (
              <article key={s.id} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <div>
                  <span className="badge badge-new">{s.category}</span>
                </div>
                <h3 style={{ margin: 0 }}>{s.title}</h3>
                <p className="muted" style={{ margin: 0, flex: 1 }}>
                  {s.description}
                </p>
                <div style={{ paddingBlockStart: "0.35rem" }}>
                  <Link href="/replays" className="btn btn-secondary">
                    Écouter les épisodes
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 5. Listener Community Strip */}
      <section className="promo-band" aria-label="Compte auditeur eco-live">
        <div>
          <span className="badge badge-new" style={{ marginBlockEnd: "0.5rem" }}>
            Espace auditeur gratuit
          </span>
          <h2 style={{ margin: "0 0 0.4rem" }}>
            Écoutez sans limites avec votre compte eco-live
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            Reprenez vos replays exactement où vous les avez laissés, suivez vos émissions favorites et installez eco-live sur votre écran d’accueil.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          {user ? (
            <Link href="/replays" className="btn btn-primary">
              Parcourir les replays
            </Link>
          ) : (
            <Link href="/register" className="btn btn-primary">
              Créer mon compte gratuit
            </Link>
          )}
          <Link href="/a-propos" className="btn btn-secondary">
            Découvrir eco-live
          </Link>
        </div>
      </section>
    </div>
  );
}

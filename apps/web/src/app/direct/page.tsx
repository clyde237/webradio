"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Play, Radio, Share2 } from "lucide-react";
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

export default function DirectPage() {
  const { user, accessToken } = useAuth();
  const { playLive, track, isPlaying } = usePlayer();
  const [station, setStation] = useState<FlagshipStation | null>(null);
  const [recentEpisodes, setRecentEpisodes] = useState<ReplayCardItem[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchFlagshipStation(accessToken).catch(() => null),
      apiFetch<{ episodes: ReplayCardItem[] }>("/episodes").catch(() => ({ episodes: [] })),
    ]).then(([st, epRes]) => {
      if (!active) return;
      setStation(st);
      setRecentEpisodes(epRes.episodes.slice(0, 3));
    });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const streamUrl =
    station?.streamUrl ??
    `${process.env.NEXT_PUBLIC_STREAM_BASE_URL ?? "http://localhost:8000"}/radio/${FLAGSHIP_STATION_SLUG}`;
  const isLivePlaying = track?.kind === "live" && isPlaying;
  const currentSlot = DAILY_SCHEDULE_BLOCKS[0];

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

  function handleShare() {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }

  return (
    <div>
      <section className="hero-banner" aria-labelledby="main-heading">
        <div style={{ position: "relative", zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", marginBlockEnd: "0.75rem" }}>
            <span className="badge" style={{ background: "#FFFFFF", color: "var(--red-live-ink)" }}>
              <span className="live-dot" aria-hidden="true" />
              DIRECT LIVE · 24/7
            </span>
            <span className="badge" style={{ background: "rgb(255 255 255 / 0.16)", color: "#FFFFFF" }}>
              128 kbps MP3
            </span>
            {station && (
              <span className="badge" style={{ background: "rgb(255 255 255 / 0.16)", color: "#FFFFFF" }}>
                {station.followersCount} abonné{station.followersCount > 1 ? "s" : ""}
              </span>
            )}
          </div>

          <h1 id="main-heading" tabIndex={-1}>
            eco-live en direct
          </h1>
          <p>
            Programme en cours : <strong>{currentSlot.title}</strong> — {currentSlot.host}.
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
                  streamUrl,
                })
              }
            >
              <Play size={18} fill="currentColor" aria-hidden="true" />
              {isLivePlaying ? "Flux en cours de lecture" : "Lancer le direct"}
            </button>

            {user && station && (
              <button
                type="button"
                className="btn btn-hero-outline"
                aria-pressed={station.isFollowed}
                onClick={handleFollowToggle}
              >
                <Heart size={18} fill={station.isFollowed ? "#FFFFFF" : "none"} aria-hidden="true" />
                {station.isFollowed ? "Suivie" : "Suivre la radio"}
              </button>
            )}

            <button
              type="button"
              className="btn btn-hero-outline"
              onClick={handleShare}
            >
              <Share2 size={18} aria-hidden="true" />
              {copied ? "Lien copié !" : "Partager"}
            </button>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <img
            src="/brand/eco-live-mark-white.svg"
            alt=""
            className="hero-watermark"
            width={160}
            height={160}
          />
        </div>
      </section>

      <section style={{ marginBlockEnd: "3rem" }} aria-labelledby="today-lineup">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 id="today-lineup" style={{ margin: 0 }}>
              Conducteur de la journée
            </h2>
          </div>
          <Link href="/emissions" className="btn btn-ghost" style={{ minBlockSize: 40, padding: "0.35rem 0.75rem" }}>
            Toutes les émissions
          </Link>
        </div>

        <div className="schedule-strip">
          {DAILY_SCHEDULE_BLOCKS.map((slot) => (
            <article
              key={slot.id}
              className={`schedule-slot ${slot.status === "now" ? "is-now" : ""}`}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className={`badge ${slot.status === "now" ? "badge-live" : "badge-new"}`}>
                  {slot.statusLabel}
                </span>
                <span className="caption" style={{ fontWeight: 600 }}>{slot.timeRange}</span>
              </div>
              <h3 style={{ margin: "0.25rem 0 0" }}>{slot.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{slot.host}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="recent-on-air">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 id="recent-on-air" style={{ margin: 0 }}>
              Dernières émissions passées à l’antenne
            </h2>
          </div>
          <Link href="/replays" className="btn btn-ghost" style={{ minBlockSize: 40, padding: "0.35rem 0.75rem" }}>
            Tout le catalogue
          </Link>
        </div>

        <div className="grid-cards">
          {recentEpisodes.map((ep, idx) => (
            <ReplayCard key={ep.id} episode={ep} isNew={idx === 0} />
          ))}
        </div>
      </section>
    </div>
  );
}

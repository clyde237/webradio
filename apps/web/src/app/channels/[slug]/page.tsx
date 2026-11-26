"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Headphones, Heart, Play, Radio, Share2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import { usePlayer } from "@/context/player-context";

interface ChannelDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  streamUrl: string;
  isLiveNow: boolean;
  isFollowed: boolean;
  followersCount: number;
  shows: Array<{ id: string; title: string; description: string; category: string }>;
  episodes: Array<{
    id: string;
    title: string;
    description: string;
    durationSec: number;
    publishedAt: string;
  }>;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return "Replay";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ChannelPage() {
  const params = useParams<{ slug: string }>();
  const { accessToken, user } = useAuth();
  const { playLive, playEpisode } = usePlayer();
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!params.slug) return;
    let active = true;
    apiFetch<{ channel: ChannelDetail }>(`/channels/${params.slug}`, {
      accessToken,
    })
      .then((res) => {
        if (active) setChannel(res.channel);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Chaîne introuvable.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug, accessToken]);

  async function handleFollowToggle() {
    if (!channel || !accessToken) return;
    try {
      const res = await apiFetch<{ followed: boolean }>(
        `/channels/${channel.slug}/follow`,
        { method: "POST", accessToken }
      );
      setChannel((prev) =>
        prev
          ? {
              ...prev,
              isFollowed: res.followed,
              followersCount: prev.followersCount + (res.followed ? 1 : -1),
            }
          : null
      );
    } catch {
      // keep previous state
    }
  }

  function handleShare() {
    if (typeof window === "undefined" || !channel) return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }

  if (loading) {
    return (
      <section>
        <h1 id="main-heading" tabIndex={-1}>Chargement de la chaîne…</h1>
      </section>
    );
  }

  if (error || !channel) {
    return (
      <section>
        <h1 id="main-heading" tabIndex={-1}>Chaîne introuvable</h1>
        <p className="alert-banner" role="alert">{error ?? "Chaîne indisponible."}</p>
      </section>
    );
  }

  return (
    <div>
      <section className="hero-banner" style={{ marginBlockEnd: "2.25rem" }}>
        <div style={{ position: "relative", zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginBlockEnd: "0.65rem", flexWrap: "wrap" }}>
            {channel.isLiveNow ? (
              <span className="badge" style={{ background: "#FFFFFF", color: "var(--red-live-ink)" }}>
                <span className="live-dot" aria-hidden="true" />
                LIVE
              </span>
            ) : (
              <span className="badge" style={{ background: "rgb(255 255 255 / 0.2)", color: "#FFFFFF" }}>
                <Radio size={13} aria-hidden="true" />
                AutoDJ
              </span>
            )}
            <span className="badge" style={{ background: "rgb(255 255 255 / 0.16)", color: "#FFFFFF" }}>
              {channel.category}
            </span>
            <span className="badge" style={{ background: "rgb(255 255 255 / 0.16)", color: "#FFFFFF" }}>
              {channel.followersCount} abonné{channel.followersCount > 1 ? "s" : ""}
            </span>
          </div>

          <h1 id="main-heading" tabIndex={-1} style={{ marginBlockEnd: "0.5rem" }}>
            {channel.name}
          </h1>
          <p>{channel.description || "Webradio active sur eco-live."}</p>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-hero-white"
              onClick={() =>
                playLive({
                  id: channel.id,
                  channelName: channel.name,
                  channelSlug: channel.slug,
                  streamUrl: channel.streamUrl,
                })
              }
            >
              <Play size={18} fill="currentColor" aria-hidden="true" />
              Écouter le direct
            </button>

            {user && (
              <button
                type="button"
                className="btn btn-hero-outline"
                aria-pressed={channel.isFollowed}
                onClick={handleFollowToggle}
              >
                <Heart size={18} fill={channel.isFollowed ? "#FFFFFF" : "none"} aria-hidden="true" />
                {channel.isFollowed ? "Suivi" : "Suivre"}
              </button>
            )}

            <button
              type="button"
              className="btn btn-hero-outline"
              onClick={handleShare}
            >
              <Share2 size={18} aria-hidden="true" />
              {copied ? "Lien copié" : "Partager"}
            </button>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <img
            src="/brand/eco-live-mark-white.svg"
            alt=""
            className="hero-watermark"
            width={150}
            height={150}
          />
        </div>
      </section>

      <section style={{ marginBlockEnd: "2.5rem" }}>
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>Émissions de la chaîne</h2>
          </div>
        </div>
        {channel.shows.length === 0 ? (
          <p className="muted">Aucune émission enregistrée.</p>
        ) : (
          <div className="grid-cards">
            {channel.shows.map((s) => (
              <article key={s.id} className="card">
                <span className="badge badge-new" style={{ marginBlockEnd: "0.5rem" }}>
                  {s.category}
                </span>
                <h3 style={{ margin: "0 0 0.35rem" }}>{s.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{s.description}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>Replays disponibles</h2>
          </div>
        </div>
        {channel.episodes.length === 0 ? (
          <p className="muted">Aucun replay publié pour cette chaîne.</p>
        ) : (
          <div className="grid-cards">
            {channel.episodes.map((ep) => (
              <article key={ep.id} className="media-card">
                <div className="media-card-cover replay-cover">
                  <div className="media-card-wave" aria-hidden="true">
                    <Headphones size={80} color="#FFFFFF" />
                  </div>
                  <div className="media-card-cover-top">
                    <span className="badge badge-replay">
                      <Play size={12} fill="#F11717" color="#F11717" aria-hidden="true" />
                      Replay
                    </span>
                  </div>
                  <div className="media-card-cover-bottom">
                    <span className="badge badge-duration">
                      {formatDuration(ep.durationSec)}
                    </span>
                  </div>
                </div>

                <div className="media-card-body">
                  <h3 style={{ margin: 0 }}>{ep.title}</h3>
                  <p className="muted" style={{ margin: 0 }}>
                    {ep.description || "Replay disponible."}
                  </p>
                  <div className="media-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: "1 1 9rem" }}
                      onClick={() =>
                        playEpisode({
                          id: ep.id,
                          title: ep.title,
                          channelName: channel.name,
                          channelSlug: channel.slug,
                          quality: "128k",
                        })
                      }
                    >
                      <Play size={16} fill="currentColor" aria-hidden="true" />
                      Écouter le replay
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        playEpisode({
                          id: ep.id,
                          title: ep.title,
                          channelName: channel.name,
                          channelSlug: channel.slug,
                          quality: "64k",
                        })
                      }
                    >
                      Éco 64k
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

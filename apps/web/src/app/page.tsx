"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Headphones, Heart, Play, Radio, Search, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import { usePlayer } from "@/context/player-context";

interface PublicChannel {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  streamUrl: string;
  isLiveNow: boolean;
  isFollowed: boolean;
}

interface RecentEpisode {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  channelSlug: string;
  channelName: string;
  showTitle: string | null;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return "Replay";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function HomePage() {
  const { user, accessToken } = useAuth();
  const { playLive, playEpisode } = usePlayer();
  const [channels, setChannels] = useState<PublicChannel[]>([]);
  const [episodes, setEpisodes] = useState<RecentEpisode[]>([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ channels: PublicChannel[] }>("/channels", { accessToken }),
      apiFetch<{ episodes: RecentEpisode[] }>("/episodes"),
    ])
      .then(([chRes, epRes]) => {
        if (!active) return;
        setChannels(chRes.channels);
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

  const categories = useMemo(() => {
    const unique = new Set(channels.map((c) => c.category).filter(Boolean));
    return Array.from(unique);
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((c) => {
      const matchCat =
        selectedCategory === "all" || c.category === selectedCategory;
      const matchText =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [channels, query, selectedCategory]);

  const filteredEpisodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return episodes;
    return episodes.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.channelName.toLowerCase().includes(q) ||
        (e.showTitle ?? "").toLowerCase().includes(q)
    );
  }, [episodes, query]);

  const featuredLive = channels.find((c) => c.isLiveNow) ?? channels[0];

  async function toggleFollow(slug: string) {
    if (!accessToken) return;
    try {
      const res = await apiFetch<{ followed: boolean }>(
        `/channels/${slug}/follow`,
        { method: "POST", accessToken }
      );
      setChannels((prev) =>
        prev.map((c) => (c.slug === slug ? { ...c, isFollowed: res.followed } : c))
      );
    } catch {
      // ignore
    }
  }

  return (
    <div>
      {/* Hero Banner inspired by Charte Page 5 */}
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
            <span className="badge" style={{ background: "rgb(255 255 255 / 0.18)", color: "#FFFFFF" }}>
              <span className="live-dot" aria-hidden="true" />
              Plateforme webradio multi-chaînes
            </span>
          </div>
          <h1 id="main-heading" tabIndex={-1}>
            La webradio qui vous connecte
          </h1>
          <p>
            Écoutez les émissions en direct, échangez avec vos chaînes favorites et retrouvez chaque replay à tout moment.
          </p>
          <div className="hero-actions">
            {featuredLive ? (
              <button
                type="button"
                className="btn btn-hero-white"
                onClick={() =>
                  playLive({
                    id: featuredLive.id,
                    channelName: featuredLive.name,
                    channelSlug: featuredLive.slug,
                    streamUrl: featuredLive.streamUrl,
                  })
                }
              >
                <Play size={18} fill="currentColor" aria-hidden="true" />
                Écouter en direct
              </button>
            ) : (
              <Link href="/channels/demo-fm" className="btn btn-hero-white">
                <Play size={18} fill="currentColor" aria-hidden="true" />
                Écouter en direct
              </Link>
            )}
            <Link href="/plans" className="btn btn-hero-outline">
              <Sparkles size={18} aria-hidden="true" />
              Lancer ma chaîne
            </Link>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <img
            src="/brand/eco-live-mark-white.svg"
            alt=""
            className="hero-watermark"
            width={180}
            height={180}
          />
        </div>
      </section>

      {/* Search & Filter Toolbar (Charte Page 4) */}
      <search>
        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="search-toolbar"
        >
          <div className="field">
            <label htmlFor="discover-search">Rechercher une radio ou une émission</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Search
                size={18}
                aria-hidden="true"
                style={{
                  position: "absolute",
                  insetInlineStart: "0.9rem",
                  color: "var(--gray-neutral)",
                  pointerEvents: "none",
                }}
              />
              <input
                id="discover-search"
                name="q"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                placeholder="Rechercher une radio, une émission…"
                style={{ inlineSize: "100%", paddingInlineStart: "2.5rem" }}
              />
            </div>
          </div>

          <div className="field" style={{ flex: "0 1 16rem" }}>
            <label htmlFor="category-filter">Catégorie</label>
            <select
              id="category-filter"
              name="category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">Toutes les radios</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </form>
      </search>

      {error && (
        <div className="alert-banner" role="alert" style={{ marginBlockEnd: "1.5rem" }}>
          {error}
        </div>
      )}

      {/* Live Channels */}
      <section id="radios" style={{ marginBlockEnd: "3rem" }}>
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>Chaînes en diffusion</h2>
          </div>
          <span className="caption">
            {filteredChannels.length} chaîne{filteredChannels.length > 1 ? "s" : ""} disponible{filteredChannels.length > 1 ? "s" : ""}
          </span>
        </div>

        {loading ? (
          <p className="muted">Chargement des chaînes…</p>
        ) : filteredChannels.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Aucune chaîne ne correspond à votre recherche.
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {filteredChannels.map((ch) => (
              <article key={ch.id} className="media-card">
                <div className="media-card-cover">
                  <div className="media-card-wave" aria-hidden="true">
                    <img
                      src="/brand/eco-live-mark-white.svg"
                      alt=""
                      width={96}
                      height={96}
                    />
                  </div>
                  <div className="media-card-cover-top">
                    {ch.isLiveNow ? (
                      <span className="badge badge-live">
                        <span className="live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : (
                      <span className="badge badge-replay">
                        <Radio size={13} aria-hidden="true" />
                        AutoDJ
                      </span>
                    )}

                    {user && (
                      <button
                        type="button"
                        className="icon-fav-btn"
                        aria-pressed={ch.isFollowed}
                        aria-label={
                          ch.isFollowed
                            ? `Ne plus suivre ${ch.name}`
                            : `Suivre ${ch.name}`
                        }
                        onClick={() => toggleFollow(ch.slug)}
                      >
                        <Heart
                          size={18}
                          fill={ch.isFollowed ? "#FFFFFF" : "none"}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  <div className="media-card-cover-bottom">
                    <span className="badge badge-duration">{ch.category}</span>
                  </div>
                </div>

                <div className="media-card-body">
                  <h3 style={{ margin: 0 }}>
                    <Link
                      href={`/channels/${ch.slug}`}
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      {ch.name}
                    </Link>
                  </h3>
                  <p className="muted" style={{ margin: 0 }}>
                    {ch.description || "L'actualité et la musique en direct."}
                  </p>
                  <div className="media-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      onClick={() =>
                        playLive({
                          id: ch.id,
                          channelName: ch.name,
                          channelSlug: ch.slug,
                          streamUrl: ch.streamUrl,
                        })
                      }
                    >
                      <Play size={16} fill="currentColor" aria-hidden="true" />
                      Écouter le direct
                    </button>
                    <Link
                      href={`/channels/${ch.slug}`}
                      className="btn btn-secondary btn-full"
                    >
                      Voir la chaîne et ses replays
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Recent Replays */}
      <section id="replays">
        <div className="section-header">
          <div className="section-title-accent">
            <span className="section-bar" aria-hidden="true" />
            <h2 style={{ margin: 0 }}>Émissions &amp; Replays récents</h2>
          </div>
          <span className="caption">
            Qualité Standard (128 kbps) ou Éco (64 kbps)
          </span>
        </div>

        {loading ? (
          <p className="muted">Chargement des émissions…</p>
        ) : filteredEpisodes.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Aucun replay publié pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid-cards">
            {filteredEpisodes.map((ep, idx) => (
              <article key={ep.id} className="media-card">
                <div className="media-card-cover replay-cover">
                  <div className="media-card-wave" aria-hidden="true">
                    <Headphones size={84} color="#FFFFFF" />
                  </div>
                  <div className="media-card-cover-top">
                    <span className="badge badge-replay">
                      <Play size={12} fill="#F11717" color="#F11717" aria-hidden="true" />
                      Replay
                    </span>
                    {idx === 0 && <span className="badge badge-new">Nouveau</span>}
                  </div>
                  <div className="media-card-cover-bottom">
                    <span className="badge badge-duration">
                      {formatDuration(ep.durationSec)}
                    </span>
                  </div>
                </div>

                <div className="media-card-body">
                  <div className="caption" style={{ fontWeight: 600 }}>
                    {ep.channelName}
                    {ep.showTitle ? ` · ${ep.showTitle}` : ""}
                  </div>
                  <h3 style={{ margin: 0 }}>{ep.title}</h3>
                  <p className="muted" style={{ margin: 0 }}>
                    {ep.description || "Émission disponible à la réécoute."}
                  </p>
                  <div className="media-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: "1 1 10rem" }}
                      onClick={() =>
                        playEpisode({
                          id: ep.id,
                          title: ep.title,
                          channelName: ep.channelName,
                          channelSlug: ep.channelSlug,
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
                          channelName: ep.channelName,
                          channelSlug: ep.channelSlug,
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

      {/* Creator CTA Band */}
      <section className="promo-band" aria-label="Créer votre chaîne webradio">
        <div>
          <span className="badge badge-new" style={{ marginBlockEnd: "0.5rem" }}>
            Pour les créateurs &amp; radios
          </span>
          <h2 style={{ margin: "0 0 0.4rem" }}>Lancez votre propre chaîne sur eco-live</h2>
          <p className="muted" style={{ margin: 0 }}>
            AutoDJ 24/7, prise d’antenne en direct, replays automatiques et forfaits payables par Mobile Money ou carte via SasPay.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link href="/plans" className="btn btn-primary">
            Découvrir les forfaits
          </Link>
          <Link href="/studio" className="btn btn-secondary">
            Ouvrir l’Espace Chaîne
          </Link>
        </div>
      </section>
    </div>
  );
}

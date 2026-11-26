"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { ReplayCard, type ReplayCardItem } from "@/components/replay-card";

export default function ReplaysPage() {
  const [episodes, setEpisodes] = useState<ReplayCardItem[]>([]);
  const [query, setQuery] = useState("");
  const [selectedShow, setSelectedShow] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ episodes: ReplayCardItem[] }>("/episodes")
      .then((res) => {
        if (active) setEpisodes(res.episodes);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Erreur de chargement.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showNames = useMemo(() => {
    const names = new Set(
      episodes.map((e) => e.showTitle).filter((v): v is string => Boolean(v))
    );
    return Array.from(names);
  }, [episodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return episodes.filter((ep) => {
      const matchShow =
        selectedShow === "all" || ep.showTitle === selectedShow;
      const matchQuery =
        !q ||
        ep.title.toLowerCase().includes(q) ||
        ep.description.toLowerCase().includes(q) ||
        (ep.showTitle ?? "").toLowerCase().includes(q);
      return matchShow && matchQuery;
    });
  }, [episodes, query, selectedShow]);

  return (
    <div>
      <section style={{ marginBlockEnd: "1.75rem" }} aria-labelledby="main-heading">
        <div className="section-title-accent" style={{ marginBlockEnd: "0.5rem" }}>
          <span className="section-bar" aria-hidden="true" />
          <h1 id="main-heading" tabIndex={-1} style={{ margin: 0 }}>
            Archives &amp; Replays
          </h1>
        </div>
        <p className="muted" style={{ maxInlineSize: "48rem" }}>
          Réécoutez les émissions déjà passées à l’antenne en qualité Standard (128 kbps) ou Éco (64 kbps) pour économiser votre forfait mobile.
        </p>
      </section>

      <search>
        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="search-toolbar"
        >
          <div className="field">
            <label htmlFor="replay-search">Rechercher une émission passée</label>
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
                id="replay-search"
                name="q"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                placeholder="Titre, thème, émission…"
                style={{ inlineSize: "100%", paddingInlineStart: "2.5rem" }}
              />
            </div>
          </div>

          <div className="field" style={{ flex: "0 1 18rem" }}>
            <label htmlFor="show-filter">Filtrer par émission</label>
            <select
              id="show-filter"
              name="show"
              value={selectedShow}
              onChange={(e) => setSelectedShow(e.target.value)}
            >
              <option value="all">Toutes les émissions</option>
              {showNames.map((name) => (
                <option key={name} value={name}>
                  {name}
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

      {loading ? (
        <p className="muted">Chargement des replays…</p>
      ) : filtered.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Aucun replay ne correspond à votre recherche.
          </p>
        </div>
      ) : (
        <div className="grid-cards">
          {filtered.map((ep, idx) => (
            <ReplayCard key={ep.id} episode={ep} isNew={idx === 0} />
          ))}
        </div>
      )}
    </div>
  );
}

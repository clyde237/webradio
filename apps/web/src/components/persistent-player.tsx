"use client";

import Link from "next/link";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { usePlayer } from "@/context/player-context";

function formatSec(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function PersistentPlayer() {
  const {
    track,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    error,
    togglePlayPause,
    seekTo,
    skipBy,
    setVolume,
    toggleMute,
  } = usePlayer();

  if (!track && !error) {
    return null;
  }

  const progressPct =
    duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;
  const volumePct = Math.round((muted ? 0 : volume) * 100);

  return (
    <aside className="player-bar" aria-label="Lecteur audio eco-live">
      <div className="player-inner">
        <div className="player-meta">
          <div className="player-thumb" aria-hidden="true">
            <img
              src="/brand/eco-live-mark-white.svg"
              alt=""
              width={32}
              height={32}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            {track ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <strong
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxInlineSize: "16rem",
                    }}
                  >
                    {track.title}
                  </strong>
                  {track.kind === "live" ? (
                    <span className="badge badge-live">
                      <span className="live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                  ) : (
                    <span className="badge badge-new">
                      Replay{track.quality ? ` · ${track.quality}` : ""}
                    </span>
                  )}
                </div>
                <div className="caption">
                  <Link
                    href={track.kind === "live" ? "/direct" : "/replays"}
                    style={{ color: "inherit", textDecoration: "none" }}
                  >
                    {track.channelName}
                  </Link>
                </div>
              </>
            ) : null}

            {error && (
              <p role="status" style={{ margin: "0.2rem 0 0", color: "var(--red-live-ink)", fontSize: "0.85rem" }}>
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="player-controls">
          {track?.kind === "episode" && (
            <button
              type="button"
              className="player-skip-btn"
              onClick={() => skipBy(-15)}
              aria-label="Reculer de 15 secondes"
            >
              -15s
            </button>
          )}

          {track && (
            <button
              type="button"
              className="player-play-btn"
              onClick={togglePlayPause}
              aria-label={isPlaying ? "Mettre en pause" : "Lire"}
            >
              {isPlaying ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" style={{ marginInlineStart: 2 }} />}
            </button>
          )}

          {track?.kind === "episode" && (
            <button
              type="button"
              className="player-skip-btn"
              onClick={() => skipBy(30)}
              aria-label="Avancer de 30 secondes"
            >
              +30s
            </button>
          )}

          {track?.kind === "episode" && duration > 0 ? (
            <div className="player-timeline">
              <span className="caption" style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatSec(currentTime)}
              </span>
              <label htmlFor="player-seek" className="visually-hidden">
                Progression de la lecture
              </label>
              <input
                id="player-seek"
                type="range"
                className="player-range"
                min={0}
                max={duration}
                value={Math.min(currentTime, duration)}
                style={{ "--progress": `${progressPct}%` } as React.CSSProperties}
                onChange={(e) => seekTo(Number(e.target.value))}
              />
              <span className="caption" style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatSec(duration)}
              </span>
            </div>
          ) : track?.kind === "live" ? (
            <div className="player-timeline">
              <div
                style={{
                  flex: 1,
                  blockSize: 5,
                  borderRadius: 99,
                  background: "var(--rose-soft)",
                  overflow: "hidden",
                }}
                aria-hidden="true"
              >
                <div
                  style={{
                    inlineSize: isPlaying ? "100%" : "25%",
                    blockSize: "100%",
                    background: "var(--red-live)",
                    transition: "inline-size 300ms ease",
                  }}
                />
              </div>
              <span className="caption" style={{ fontWeight: 600, color: "var(--red-live-ink)" }}>
                Flux continu
              </span>
            </div>
          ) : null}
        </div>

        <div className="player-volume">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minBlockSize: 44, padding: "0.4rem" }}
            onClick={toggleMute}
            aria-label={muted ? "Réactiver le son" : "Couper le son"}
            aria-pressed={muted}
          >
            {muted || volume === 0 ? (
              <VolumeX size={18} aria-hidden="true" />
            ) : (
              <Volume2 size={18} aria-hidden="true" />
            )}
          </button>
          <label htmlFor="player-volume-range" className="visually-hidden">
            Volume audio
          </label>
          <input
            id="player-volume-range"
            type="range"
            className="player-range"
            min={0}
            max={100}
            value={volumePct}
            style={{ inlineSize: "5.5rem", "--progress": `${volumePct}%` } as React.CSSProperties}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
          />
        </div>
      </div>
    </aside>
  );
}

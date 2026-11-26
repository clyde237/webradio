"use client";

import { Headphones, Play } from "lucide-react";
import { usePlayer } from "@/context/player-context";
import { formatDuration } from "@/lib/station";

export interface ReplayCardItem {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  channelName: string;
  channelSlug: string;
  showTitle?: string | null;
}

export function ReplayCard({
  episode,
  isNew = false,
}: {
  episode: ReplayCardItem;
  isNew?: boolean;
}) {
  const { playEpisode } = usePlayer();

  return (
    <article className="media-card">
      <div className="media-card-cover replay-cover">
        <div className="media-card-wave" aria-hidden="true">
          <Headphones size={80} color="#FFFFFF" />
        </div>
        <div className="media-card-cover-top">
          <span className="badge badge-replay">
            <Play size={12} fill="#F11717" color="#F11717" aria-hidden="true" />
            Replay
          </span>
          {isNew && <span className="badge badge-new">Nouveau</span>}
        </div>
        <div className="media-card-cover-bottom">
          <span className="badge badge-duration">
            {formatDuration(episode.durationSec)}
          </span>
        </div>
      </div>

      <div className="media-card-body">
        {episode.showTitle && (
          <div className="caption" style={{ fontWeight: 600 }}>
            {episode.showTitle}
          </div>
        )}
        <h3 style={{ margin: 0 }}>{episode.title}</h3>
        <p className="muted" style={{ margin: 0 }}>
          {episode.description || "Émission disponible à la réécoute."}
        </p>
        <div className="media-card-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: "1 1 9.5rem" }}
            onClick={() =>
              playEpisode({
                id: episode.id,
                title: episode.title,
                channelName: "eco-live",
                channelSlug: episode.channelSlug,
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
                id: episode.id,
                title: episode.title,
                channelName: "eco-live",
                channelSlug: episode.channelSlug,
                quality: "64k",
              })
            }
          >
            Éco 64k
          </button>
        </div>
      </div>
    </article>
  );
}

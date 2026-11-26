"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "./auth-context";

export type TrackKind = "live" | "episode";

export interface PlayableTrack {
  kind: TrackKind;
  id: string;
  title: string;
  channelName: string;
  channelSlug: string;
  streamUrl: string;
  durationSec?: number;
  quality?: "64k" | "128k";
}

interface PlayerContextValue {
  track: PlayableTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  error: string | null;
  playLive: (opts: {
    id: string;
    channelName: string;
    channelSlug: string;
    streamUrl: string;
  }) => Promise<void>;
  playEpisode: (opts: {
    id: string;
    title: string;
    channelName: string;
    channelSlug: string;
    quality?: "64k" | "128k";
  }) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (sec: number) => void;
  skipBy: (deltaSec: number) => void;
  setVolume: (nextVol: number) => void;
  toggleMute: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { accessToken } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = useState<PlayableTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = 0.85;
    audioRef.current = audio;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onTimeUpdate = () => setCurrentTime(Math.floor(audio.currentTime || 0));
    const onLoadedMeta = () =>
      setDuration(Number.isFinite(audio.duration) ? Math.floor(audio.duration) : 0);
    const onError = () => {
      setIsPlaying(false);
      setError("Impossible de lire ce flux audio pour le moment.");
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMeta);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.src = "";
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMeta);
      audio.removeEventListener("error", onError);
    };
  }, []);

  useEffect(() => {
    if (!track || typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.channelName,
      album: track.kind === "live" ? "eco-live Direct" : "eco-live Replay",
    });

    navigator.mediaSession.setActionHandler("play", () => {
      audioRef.current?.play().catch(() => {});
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      audioRef.current?.pause();
    });
  }, [track]);

  useEffect(() => {
    if (!track || track.kind !== "episode" || !isPlaying || !accessToken) {
      return;
    }
    const interval = setInterval(() => {
      const pos = Math.floor(audioRef.current?.currentTime ?? 0);
      if (pos > 0) {
        apiFetch(`/episodes/${track.id}/progress`, {
          method: "PUT",
          accessToken,
          body: JSON.stringify({ positionSec: pos, completed: false }),
        }).catch(() => {});
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [track, isPlaying, accessToken]);

  const playLive = useCallback(
    async (opts: {
      id: string;
      channelName: string;
      channelSlug: string;
      streamUrl: string;
    }) => {
      const audio = audioRef.current;
      if (!audio) return;
      setError(null);
      setCurrentTime(0);
      setDuration(0);
      const nextTrack: PlayableTrack = {
        kind: "live",
        id: opts.id,
        title: opts.channelName,
        channelName: "Émission en direct",
        channelSlug: opts.channelSlug,
        streamUrl: opts.streamUrl,
      };
      setTrack(nextTrack);
      audio.src = opts.streamUrl;
      try {
        await audio.play();
      } catch {
        setError("Flux direct indisponible (vérifiez Icecast/Liquidsoap).");
      }
    },
    []
  );

  const playEpisode = useCallback(
    async (opts: {
      id: string;
      title: string;
      channelName: string;
      channelSlug: string;
      quality?: "64k" | "128k";
    }) => {
      const audio = audioRef.current;
      if (!audio) return;
      setError(null);
      const quality = opts.quality ?? "128k";
      try {
        const res = await apiFetch<{ url: string; durationSec: number }>(
          `/episodes/${opts.id}/stream-url?quality=${quality}`
        );
        const nextTrack: PlayableTrack = {
          kind: "episode",
          id: opts.id,
          title: opts.title,
          channelName: opts.channelName,
          channelSlug: opts.channelSlug,
          streamUrl: res.url,
          durationSec: res.durationSec,
          quality,
        };
        setTrack(nextTrack);
        setCurrentTime(0);
        setDuration(res.durationSec);
        audio.src = res.url;
        await audio.play();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger cet épisode."
        );
      }
    },
    []
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [track]);

  const seekTo = useCallback(
    (sec: number) => {
      const audio = audioRef.current;
      if (!audio || track?.kind !== "episode") return;
      const clamped = Math.max(0, Math.min(sec, duration || sec));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [track, duration]
  );

  const skipBy = useCallback(
    (deltaSec: number) => {
      const audio = audioRef.current;
      if (!audio || track?.kind !== "episode") return;
      const next = Math.max(
        0,
        Math.min((audio.currentTime || 0) + deltaSec, duration || 0)
      );
      audio.currentTime = next;
      setCurrentTime(Math.floor(next));
    },
    [track, duration]
  );

  const setVolume = useCallback((nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        track,
        isPlaying,
        currentTime,
        duration,
        volume,
        muted,
        error,
        playLive,
        playEpisode,
        togglePlayPause,
        seekTo,
        skipBy,
        setVolume,
        toggleMute,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

import { apiFetch } from "@/lib/api";

export const FLAGSHIP_STATION_SLUG = "demo-fm";

export interface StationShow {
  id: string;
  title: string;
  description: string;
  category: string;
}

export interface StationEpisode {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  publishedAt: string;
  showId?: string | null;
}

export interface FlagshipStation {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  streamUrl: string;
  isLiveNow: boolean;
  isFollowed: boolean;
  followersCount: number;
  shows: StationShow[];
  episodes: StationEpisode[];
}

export interface ScheduleHighlight {
  id: string;
  timeRange: string;
  status: "now" | "next" | "later";
  statusLabel: string;
  title: string;
  host: string;
  category: string;
  progressPct?: number;
}

export const DAILY_SCHEDULE_BLOCKS: ScheduleHighlight[] = [
  {
    id: "slot-now",
    timeRange: "14:00 – 18:00",
    status: "now",
    statusLabel: "En ce moment",
    title: "Matinale Tech & Innovation",
    host: "Avec Marc & l'équipe studio",
    category: "Culture & Tech",
    progressPct: 62,
  },
  {
    id: "slot-next",
    timeRange: "18:00 – 20:00",
    status: "next",
    statusLabel: "À suivre",
    title: "Le Débat eco-live",
    host: "Échanges en direct avec les auditeurs",
    category: "Société & Débat",
  },
  {
    id: "slot-evening",
    timeRange: "20:00 – 00:00",
    status: "later",
    statusLabel: "Ce soir",
    title: "Sessions Afro-Jazz",
    host: "Sélection musicale continue",
    category: "Musique",
  },
];

export async function fetchFlagshipStation(
  accessToken?: string | null
): Promise<FlagshipStation> {
  const res = await apiFetch<{ channel: FlagshipStation }>(
    `/channels/${FLAGSHIP_STATION_SLUG}`,
    { accessToken }
  );
  return res.channel;
}

export function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return "Replay";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

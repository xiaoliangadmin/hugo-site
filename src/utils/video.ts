import { getCollection, type CollectionEntry } from "astro:content";
import { SERIES_LIST, SERIES_META, type SeriesName } from "../config/site";

export type VideoEntry = CollectionEntry<"videos">;

export async function getPublishedVideos(): Promise<VideoEntry[]> {
  const entries = await getCollection("videos", ({ data }) => !data.draft);
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getIssueNumberMap(videos: VideoEntry[]): Map<string, string> {
  const ordered = [...videos].sort(
    (a, b) => a.data.date.getTime() - b.data.date.getTime()
  );
  const map = new Map<string, string>();
  ordered.forEach((v, idx) => {
    map.set(v.id, String(idx + 1).padStart(2, "0"));
  });
  return map;
}

export function estimateReadingMinutes(body?: string): number {
  if (!body) return 3;
  const cleaned = body
    .replace(/```[\s\S]*?```/g, (m) => m.slice(0, 120))
    .replace(/[#>*_`~[\]()|-]/g, " ")
    .replace(/\s+/g, "");
  const minutes = Math.round(cleaned.length / 420);
  return Math.max(3, minutes);
}

export function getVideoThumbnail(video: VideoEntry): string | null {
  if (video.data.cover) return video.data.cover;
  if (video.data.youtubeId) {
    return `https://i.ytimg.com/vi/${video.data.youtubeId}/maxresdefault.jpg`;
  }
  return null;
}

export function getYouTubeMaxResThumb(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`;
}

export function getYouTubeFallbackThumb(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function getYouTubeWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getActiveSeries(
  videos: VideoEntry[]
): Array<{ name: SeriesName; count: number; description: string }> {
  const counts = new Map<SeriesName, number>();
  for (const v of videos) {
    counts.set(v.data.series, (counts.get(v.data.series) ?? 0) + 1);
  }
  return SERIES_LIST.filter((name) => (counts.get(name) ?? 0) > 0)
    .sort((a, b) => SERIES_META[a].order - SERIES_META[b].order)
    .map((name) => ({
      name,
      count: counts.get(name) ?? 0,
      description: SERIES_META[name].description,
    }));
}

export function getSeriesEpisodes(
  videos: VideoEntry[],
  series: SeriesName
): VideoEntry[] {
  return videos
    .filter((v) => v.data.series === series)
    .sort((a, b) => {
      const oa = a.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      const ob = b.data.seriesOrder ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.data.date.getTime() - b.data.date.getTime();
    });
}

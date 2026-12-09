/** News feed: types, hooks and helpers shared by the web and mobile apps. */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NewsArticleInput } from '@kiwanja/core';
import { api, getClientConfig } from './api';

export interface NewsSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  category: string;
  coverImageUrl: string | null;
  isStory: boolean;
  storyLabel: string | null;
  featured: boolean;
  clubIds: string[];
  /** Set when the story was imported from another website, e.g. "Uganda Premier League". */
  sourceName: string | null;
  sourceUrl: string | null;
  /** Highlights and interviews: an .mp4 link or a YouTube page. */
  videoUrl?: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  publishedAt: string | null;
  updatedAt: string;
  readingMinutes: number;
  author: string | null;
}
export interface NewsArticle extends NewsSummary {
  body: string;
  more?: NewsSummary[];
}
export interface NewsFeed {
  featured: NewsSummary | null;
  items: NewsSummary[];
  nextBefore: string | null;
  categories: string[];
}

/** Uploaded pictures are served by the API, so the mobile app needs the server address in front. */
export const newsImageUrl = (url: string | null | undefined) => (!url ? null : url.startsWith('/') ? `${getClientConfig().baseUrl}${url}` : url);

/** "Just now", "5 min ago", "3 hrs ago", "2 days ago", then the date. */
export function timeAgo(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return '';
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr${s < 7200 ? '' : 's'} ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} day${s < 2 * 86400 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Articles published in the last two days carry a "New" badge, as in the Premier League app. */
export const isNewArticle = (iso: string | null | undefined, now = Date.now()) => !!iso && now - new Date(iso).getTime() < 2 * 86400_000;

/** Short caption under a story circle. */
export const storyCaption = (a: Pick<NewsSummary, 'storyLabel' | 'title'>) => a.storyLabel || (a.title.length > 28 ? `${a.title.slice(0, 26)}…` : a.title);

export const useNewsStories = () => useQuery({ queryKey: ['news', 'stories'], queryFn: () => api<NewsSummary[]>('/news/stories'), staleTime: 60_000 });

/** Website name for a credit line, e.g. "upl.co.ug". */
export const sourceSite = (url: string | null | undefined) => {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
};

export const useNewsFeed = (category?: string, limit = 20, club?: string) =>
  useInfiniteQuery({
    queryKey: ['news', 'feed', category ?? 'all', limit, club ?? null],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams({ limit: String(limit) });
      if (category) q.set('category', category);
      if (club) q.set('club', club);
      if (pageParam) q.set('before', pageParam);
      return api<NewsFeed>(`/news?${q}`);
    },
    getNextPageParam: (last) => last.nextBefore,
    staleTime: 60_000,
  });

/** Articles with a video (highlights, interviews), newest first. */
export const useVideoFeed = (limit = 12) =>
  useQuery({ queryKey: ['news', 'videos', limit], queryFn: () => api<NewsFeed>(`/news?video=1&limit=${limit}`), staleTime: 60_000 });

export const useNewsArticle = (slug: string | undefined) => useQuery({ queryKey: ['news', 'article', slug], queryFn: () => api<NewsArticle>(`/news/${slug}`), enabled: !!slug });

// ---------- Data Ops ----------

export type NewsWrite = Partial<NewsArticleInput> & { title: string; publish?: boolean };

export const useOpsNews = () => useQuery({ queryKey: ['ops', 'news'], queryFn: () => api<NewsSummary[]>('/ops/news') });
export const useOpsNewsArticle = (id: string | undefined) => useQuery({ queryKey: ['ops', 'news', id], queryFn: () => api<NewsArticle>(`/ops/news/${id}`), enabled: !!id });

export interface NewsImportResult {
  source: string;
  ok: boolean;
  via?: 'api' | 'rss';
  found: number;
  imported: number;
  error?: string;
}
export interface NewsImportSettings {
  enabled: boolean;
  autoPublish: boolean;
  sources: { upl: boolean; fufa: boolean };
  lastRun: { at: string; results: NewsImportResult[] } | null;
  dismissedCount: number;
  available: { key: 'upl' | 'fufa'; name: string; site: string }[];
}
export const useNewsImport = () => useQuery({ queryKey: ['ops', 'news', 'import'], queryFn: () => api<NewsImportSettings>('/ops/news/import') });

export function useNewsAdmin() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['ops', 'news'] });
    qc.invalidateQueries({ queryKey: ['news'] });
  };
  return {
    save: useMutation({
      mutationFn: ({ id, ...body }: NewsWrite & { id?: string }) => (id ? api<NewsArticle>(`/ops/news/${id}`, { method: 'PUT', body }) : api<NewsArticle>('/ops/news', { body })),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => api(`/ops/news/${id}`, { method: 'DELETE' }), onSuccess: refresh }),
    generate: useMutation({
      mutationFn: (b: { kind: 'TEAM_OF_THE_WEEK' | 'PLAYER_OF_THE_WEEK'; gameweek?: number }) => api<NewsArticle>('/ops/news/generate', { body: b }),
      onSuccess: refresh,
    }),
    saveImport: useMutation({
      mutationFn: (b: Pick<NewsImportSettings, 'enabled' | 'autoPublish' | 'sources'>) => api<NewsImportSettings>('/ops/news/import', { method: 'PUT', body: b }),
      onSuccess: (data) => qc.setQueryData(['ops', 'news', 'import'], data),
    }),
    runImport: useMutation({ mutationFn: () => api<{ results: NewsImportResult[] }>('/ops/news/import/run', { body: {} }), onSuccess: refresh }),
    upload: useMutation({ mutationFn: (dataUrl: string) => api<{ id: string; url: string; bytes: number }>('/ops/news/images', { body: { dataUrl } }) }),
  };
}

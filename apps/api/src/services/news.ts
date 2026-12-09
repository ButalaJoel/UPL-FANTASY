import { readingMinutes, slugify } from '@kiwanja/core';
import type { NewsArticle, Prisma } from '@prisma/client';
import { prisma } from '../db.js';

export const authorSelect = { select: { displayName: true } } as const;

/** Card-sized view of an article: everything except the body. */
export function toSummary(a: NewsArticle & { author?: { displayName: string } | null }) {
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    category: a.category,
    coverImageUrl: a.coverImageUrl,
    isStory: a.isStory,
    storyLabel: a.storyLabel,
    featured: a.featured,
    clubIds: a.clubIds,
    sourceName: a.sourceName,
    sourceUrl: a.sourceUrl,
    videoUrl: a.videoUrl,
    status: a.status,
    publishedAt: a.publishedAt,
    updatedAt: a.updatedAt,
    readingMinutes: readingMinutes(a.body),
    author: a.author?.displayName ?? null,
  };
}

/** A slug that no other article uses: "title", then "title-2", "title-3"... */
export async function uniqueSlug(title: string, exceptId?: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const base = slugify(title);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await tx.newsArticle.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptId) return slug;
  }
}


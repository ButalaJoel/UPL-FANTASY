/** Alerts for followed clubs: choosing which ones to get, and opening what they point at. */
import type { ClubAlertType } from '@kiwanja/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from './auth';
import type { Me } from './types';

export function useClubAlerts() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const on = user?.clubAlertTypes ?? [];
  const save = useMutation({
    mutationFn: (clubAlertTypes: ClubAlertType[]) => api<{ user: Me }>('/auth/me', { method: 'PATCH', body: { clubAlertTypes } }),
    // Flip the switch at once; put it back if the server says no.
    onMutate: (clubAlertTypes) => {
      const before = qc.getQueryData<Me | null>(['me']);
      if (before) qc.setQueryData(['me'], { ...before, clubAlertTypes });
      return { before };
    },
    onError: (_e, _v, ctx) => ctx?.before && qc.setQueryData(['me'], ctx.before),
    onSuccess: (r) => qc.setQueryData(['me'], r.user),
  });
  return { on, error: save.error, toggle: (k: ClubAlertType) => save.mutate(on.includes(k) ? on.filter((x) => x !== k) : [...on, k]) };
}

/** Notification links are web addresses; a few screens have another path in the phone app. */
export function mobilePath(link: string | null | undefined): string | null {
  if (!link?.startsWith('/')) return null;
  const [, section, id] = link.split('/');
  if (section === 'my-team') return '/fantasy?view=team';
  if (section === 'clubs' && id) return `/club/${id}`;
  if (section === 'players' && id) return `/player/${id}`;
  if (section === 'leagues' && id) return `/league/${id}`;
  if (section === 'cups' && id) return `/cup/${id}`;
  if (section === 'teams' && id) return `/team/${id}`;
  return link;
}

import type { Tag } from './types';

/** The tag to preselect for an expense on `date`: active, dated, and the one that started last. */
export function defaultTagId(tags: Tag[], date: string): string {
  let best: Tag | null = null;
  for (const t of tags) {
    if (t.archived_at || !t.start_on || !t.end_on) continue;
    if (date < t.start_on || date > t.end_on) continue;
    if (!best || t.start_on > best.start_on!) best = t;
  }
  return best?.id ?? '';
}

/** Active tags, plus the one in use even if archived so a select can show it. */
export function selectableTags(tags: Tag[], currentId: string): Tag[] {
  return tags.filter((t) => !t.archived_at || t.id === currentId);
}

export function tagDatesText(tag: Tag): string {
  if (!tag.start_on || !tag.end_on) return '';
  return `${tag.start_on.replace(/-/g, '/')} – ${tag.end_on.replace(/-/g, '/')}`;
}

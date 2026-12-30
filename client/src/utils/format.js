export function formatDate(isoString, includeYear = true) {
  if (!isoString) return 'TBD';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function formatDateRange(startIso, endIso) {
  if (!startIso) return 'TBD';
  if (!endIso) return formatDate(startIso);
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'TBD';
  const sameMonth = start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  if (sameMonth) {
    const month = start.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    return `${month} ${start.getUTCDate()}–${end.getUTCDate()}, ${end.getUTCFullYear()}`;
  }
  return `${formatDate(startIso, false)} – ${formatDate(endIso, true)}`;
}

export function isDeadlinePassed(deadlineIso) {
  if (!deadlineIso) return false;
  const ms = new Date(deadlineIso).getTime();
  return !Number.isNaN(ms) && ms < Date.now();
}

export function daysUntil(isoString) {
  if (!isoString) return null;
  const diff = new Date(isoString).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getInitials(name) {
  if (!name) return 'EX';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

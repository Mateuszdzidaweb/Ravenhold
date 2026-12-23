// Text for the front pages.
import { CLASSES } from '../../../shared/skills.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export const escapeHtml = text => String(text ?? '').replace(/[&<>"]/g, character => ESCAPES[character]);

export const formatNumber = value => (value || 0).toLocaleString('en-GB');

export const getClassName = cls => escapeHtml(CLASSES[cls]?.name || cls);

// '2h 05m', '12m', '<1m' or '0m'.
export function formatHours(time) {
  const seconds = Math.round(time || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes) return `${minutes}m`;
  return seconds ? '<1m' : '0m';
}

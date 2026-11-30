export function toStringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function toTrimmedString(value: unknown): string {
  return toStringOrEmpty(value).trim();
}

export function normalizeEmail(value: unknown): string {
  return toTrimmedString(value).toLowerCase();
}

export function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

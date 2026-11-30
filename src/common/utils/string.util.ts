export function toStringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function toTrimmedString(value: unknown): string {
  return toStringOrEmpty(value).trim();
}

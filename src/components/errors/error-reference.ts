export function errorReference(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "unknown");
  let hash = 0;
  for (let index = 0; index < message.length; index += 1) {
    hash = (hash << 5) - hash + message.charCodeAt(index);
    hash |= 0;
  }
  return `GAV-${Math.abs(hash).toString(36).toUpperCase().padStart(6, "0").slice(0, 6)}`;
}

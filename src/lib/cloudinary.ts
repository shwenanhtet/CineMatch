export function isCloudinaryUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "res.cloudinary.com" || parsed.hostname.endsWith(".res.cloudinary.com")
    );
  } catch {
    return false;
  }
}

/**
 * Adds automatic format/quality and bounded width delivery transforms to canonical
 * Cloudinary upload URLs without altering URLs that already declare transforms.
 */
export function optimizePosterUrl(src?: string | null, width = 600): string | undefined {
  if (!src) return undefined;
  if (!isCloudinaryUrl(src)) return src;
  const marker = "/image/upload/";
  const idx = src.indexOf(marker);
  if (idx === -1) return src;

  const prefix = src.slice(0, idx + marker.length);
  const rest = src.slice(idx + marker.length);
  const firstSegment = rest.split("/")[0] ?? "";

  if (firstSegment.includes(",") || /^(?:f|q|w|h|c|dpr|e|g|b|bo|r|ar)_/.test(firstSegment)) {
    return src;
  }
  return `${prefix}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}

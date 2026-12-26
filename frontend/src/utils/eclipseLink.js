export const buildShareLink = (eclipseId) =>
  `${window.location.origin}/add/${encodeURIComponent(eclipseId)}`;

export const extractEclipseId = (rawValue) => {
  if (typeof rawValue !== "string") return "";
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  try {
    const url = new URL(trimmed);
    const addMatch = url.pathname.match(/\/add\/([^/]+)/i);
    if (addMatch?.[1]) return decodeURIComponent(addMatch[1]).trim();
    const paramId = url.searchParams.get("add") || url.searchParams.get("id");
    if (paramId) return paramId.trim();
  } catch {
    return trimmed.replace(/^@/, "");
  }

  return trimmed.replace(/^@/, "");
};
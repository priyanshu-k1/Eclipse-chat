const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseKey) {
    throw new Error("SUPABASE_SECRET_KEY is not defined in environment variables");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const BUCKET = "Eclipse-chat";
const SIGNED_URL_TTL = 24 * 60 * 60;
const REUSE_MS = 12 * 60 * 60 * 1000;
const MAX_CACHED_URLS = 5000;
const urlCache = new Map();

const isOwnPath = (storagePath, eclipseId) => {
    const prefix = `messages/${eclipseId}/`;
    if (!eclipseId || typeof storagePath !== "string" || !storagePath.startsWith(prefix)) {
        return false;
    }
    const name = storagePath.slice(prefix.length);
    return name !== "" && name !== "." && name !== ".." && !/[\/\\]/.test(name);
};

const getSignedUrl = async (storagePath, downloadName) => {
    const key = JSON.stringify([storagePath, downloadName || null]);
    const cached = urlCache.get(key);
    if (cached && cached.reuseUntil > Date.now()) return cached.url;

    const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(storagePath, SIGNED_URL_TTL, downloadName ? { download: downloadName } : undefined);

    if (error) {
        console.error("Signed URL error:", error.message);
        return null;
    }

    if (urlCache.size >= MAX_CACHED_URLS) urlCache.clear();
    urlCache.set(key, { url: data.signedUrl, reuseUntil: Date.now() + REUSE_MS });
    return data.signedUrl;
};

const signFileMetadata = async (fileMetadata, senderEclipseId, { download = false } = {}) => {
    if (!fileMetadata) return null;

    const { storagePath, fileUrl, ...safe } = JSON.parse(JSON.stringify(fileMetadata));
    if (!isOwnPath(storagePath, senderEclipseId)) return null;

    return { ...safe, fileUrl: await getSignedUrl(storagePath, download ? safe.fileName : null) };
};

module.exports = { supabase, BUCKET, isOwnPath, signFileMetadata };
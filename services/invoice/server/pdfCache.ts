import { createHash } from "node:crypto";

const MAX_ENTRIES = 8;
const MAX_BYTES = 16 * 1024 * 1024;

export type CachedPdfEntry = {
    key: string;
    pdf: Uint8Array;
    previewPages: string[];
    byteLength: number;
};

let entries: CachedPdfEntry[] = [];
let totalBytes = 0;

export function pdfCacheKey(body: unknown, locale: string): string {
    return createHash("sha256")
        .update(locale)
        .update("\u0000")
        .update(JSON.stringify(body))
        .digest("hex");
}

export function getCachedPdf(key: string): CachedPdfEntry | null {
    const index = entries.findIndex((entry) => entry.key === key);
    if (index === -1) return null;

    const [entry] = entries.splice(index, 1);
    entries.push(entry);
    return entry;
}

export function setCachedPdf(
    key: string,
    pdf: Uint8Array,
    previewPages: string[]
): void {
    const previewBytes = previewPages.reduce(
        (sum, page) => sum + Buffer.byteLength(page, "utf8"),
        0
    );
    const byteLength = pdf.byteLength + previewBytes;
    if (byteLength > MAX_BYTES) return;

    entries = entries.filter((entry) => {
        if (entry.key !== key) return true;
        totalBytes -= entry.byteLength;
        return false;
    });

    entries.push({ key, pdf, previewPages, byteLength });
    totalBytes += byteLength;

    while (entries.length > MAX_ENTRIES || totalBytes > MAX_BYTES) {
        const evicted = entries.shift();
        if (!evicted) break;
        totalBytes -= evicted.byteLength;
    }
}

export function clearPdfCache(): void {
    entries = [];
    totalBytes = 0;
}

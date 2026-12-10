/** Plaintext storage in Dopame's per-app durable partition; SSR-safe, no WebCrypto. */
export async function readSecure<T>(key: string): Promise<T | null> {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(key);
        return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
        return null;
    }
}

export async function writeSecure(
    key: string,
    value: unknown
): Promise<boolean> {
    if (typeof window === "undefined") return false;
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}

export async function removeSecure(key: string): Promise<void> {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.removeItem(key);
    } catch {
        // Ignore storage errors
    }
}

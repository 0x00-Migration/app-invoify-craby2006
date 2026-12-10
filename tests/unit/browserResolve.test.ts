import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { resolveChromiumBinDir } from "../../services/invoice/server/browser";

describe("resolveChromiumBinDir", () => {
    test("resolves a real @sparticuz/chromium/bin directory containing chromium.br", () => {
        const binDir = resolveChromiumBinDir();
        expect(existsSync(join(binDir, "chromium.br"))).toBe(true);
    });

    test("resolves without relying on process.cwd() or valid process.argv[1]", () => {
        const originalArgv1 = process.argv[1];
        process.argv[1] = "relative-nonexistent-entry.js";
        try {
            const binDir = resolveChromiumBinDir();
            expect(existsSync(join(binDir, "chromium.br"))).toBe(true);
        } finally {
            process.argv[1] = originalArgv1;
        }
    });
});

import {
    createReadStream,
    createWriteStream,
    existsSync,
    mkdirSync,
    writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { createBrotliDecompress } from "node:zlib";
import type { Browser } from "puppeteer-core";
import { extract as tarExtract } from "tar-fs";
import { ensureElfInterpreter } from "./elfInterp";

const CHROMIUM_VERSION = "138.0.2";
const IDLE_CLOSE_MS = 90_000;
const KILL_TIMEOUT_MS = 1_500;

const LAUNCH_ARGS = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--renderer-process-limit=1",
    "--no-zygote",
    "--disable-web-security",
    "--font-render-hinting=none",
    "--disk-cache-size=33554432",
    "--no-default-browser-check",
    "--no-pings",
    "--disable-print-preview",
    "--no-proxy-server",
];

let browserPromise: Promise<Browser> | null = null;
let extractionPromise: Promise<{ execPath: string; ldLibraryPath: string }> | null =
    null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let activeBrowser: Browser | null = null;

declare const __non_webpack_require__: NodeRequire | undefined;

export function resolveChromiumBinDir(): string {
    const chromiumPkg = ["@sparticuz", "chromium", "package.json"].join("/");
    const binSubpath = ["node_modules", "@sparticuz", "chromium", "bin"];
    const candidates: string[] = [];

    if (typeof __non_webpack_require__ === "function") {
        try {
            const pkgJson = __non_webpack_require__.resolve(chromiumPkg);
            candidates.push(join(dirname(pkgJson), "bin"));
        } catch {
            // Fallback below
        }
    }

    const entryScript = process.argv[1];
    if (entryScript && isAbsolute(entryScript)) {
        try {
            const pkgJson = createRequire(entryScript).resolve(chromiumPkg);
            candidates.push(join(dirname(pkgJson), "bin"));
        } catch {
            // Fallback below
        }
        const entryDir = dirname(entryScript);
        candidates.push(
            join(entryDir, ...binSubpath),
            join(entryDir, "..", ...binSubpath)
        );
    }

    if (typeof __dirname === "string" && isAbsolute(__dirname)) {
        try {
            const pkgJson = createRequire(join(__dirname, "package.json")).resolve(
                chromiumPkg
            );
            candidates.push(join(dirname(pkgJson), "bin"));
        } catch {
            // Fallback below
        }
        candidates.push(
            join(__dirname, "../../../", ...binSubpath),
            join(__dirname, "../../../../", ...binSubpath),
            join(__dirname, "../../../../../", ...binSubpath)
        );
    }

    for (const dir of candidates) {
        if (existsSync(join(dir, "chromium.br"))) {
            return dir;
        }
    }

    throw new Error(
        `Unable to locate @sparticuz/chromium/bin (checked: ${candidates.join(", ")})`
    );
}

function inflateBrotliFile(
    src: string,
    dest: string,
    isTar: boolean
): Promise<string> {
    return new Promise((resolve, reject) => {
        const source = createReadStream(src, { highWaterMark: 2 ** 22 });
        const decompressor = createBrotliDecompress({ chunkSize: 2 ** 21 });
        let target: NodeJS.WritableStream;

        if (isTar) {
            mkdirSync(dest, { recursive: true });
            target = tarExtract(dest);
            target.once("finish", () => resolve(dest));
        } else {
            mkdirSync(dirname(dest), { recursive: true });
            target = createWriteStream(dest, { mode: 0o700 });
            target.once("close", () => resolve(dest));
        }

        source.once("error", reject);
        decompressor.once("error", reject);
        target.once("error", reject);
        source.pipe(decompressor).pipe(target);
    });
}

async function ensureChromiumExtracted(): Promise<{
    execPath: string;
    ldLibraryPath: string;
}> {
    const appData = process.env.ACDE_APP_DATA || tmpdir();
    const cacheDir = join(appData, ".cache", "chromium", CHROMIUM_VERSION);
    const execPath = join(cacheDir, "chromium");
    const al2023Dir = join(cacheDir, "al2023");
    const readyFlag = join(cacheDir, ".ready");
    const ldLibraryPath = `${join(al2023Dir, "lib")}:${cacheDir}:/run/current-system/sw/share/nix-ld/lib`;

    if (existsSync(readyFlag) && existsSync(execPath)) {
        ensureElfInterpreter(execPath);
        return { execPath, ldLibraryPath };
    }

    if (!extractionPromise) {
        extractionPromise = (async () => {
            const binDir = resolveChromiumBinDir();
            await Promise.all([
                inflateBrotliFile(join(binDir, "chromium.br"), execPath, false),
                inflateBrotliFile(join(binDir, "al2023.tar.br"), al2023Dir, true),
                inflateBrotliFile(join(binDir, "swiftshader.tar.br"), cacheDir, true),
            ]);
            ensureElfInterpreter(execPath);
            writeFileSync(readyFlag, `${CHROMIUM_VERSION}\n`, "utf8");
            return { execPath, ldLibraryPath };
        })().catch((error) => {
            extractionPromise = null;
            throw error;
        });
    }

    return extractionPromise;
}

export function resetBrowserIdleTimer(): void {
    if (idleTimer) {
        clearTimeout(idleTimer);
    }
    idleTimer = setTimeout(() => {
        idleTimer = null;
        void closeBrowser();
    }, IDLE_CLOSE_MS);
    idleTimer.unref?.();
}

function registerShutdownHooks(): void {
    const hookKey = Symbol.for("invoify.chromium.shutdown.hooks");
    const g = globalThis as Record<symbol, boolean | undefined>;
    if (g[hookKey]) return;
    g[hookKey] = true;

    const shutdown = () => {
        void closeBrowser();
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
    process.once("beforeExit", shutdown);
}

async function launchBrowser(): Promise<Browser> {
    registerShutdownHooks();
    const { execPath, ldLibraryPath } = await ensureChromiumExtracted();
    const puppeteer = (await import("puppeteer-core")).default;

    const appData = process.env.ACDE_APP_DATA || tmpdir();
    const env: NodeJS.ProcessEnv = {
        ...process.env,
        LD_LIBRARY_PATH: ldLibraryPath,
        XDG_CACHE_HOME: join(appData, ".cache"),
        XDG_CONFIG_HOME: join(appData, ".config"),
    };
    delete env.FONTCONFIG_PATH;
    delete env.HTTP_PROXY;
    delete env.http_proxy;
    delete env.HTTPS_PROXY;
    delete env.https_proxy;
    delete env.ALL_PROXY;
    delete env.all_proxy;
    delete env.NODE_USE_ENV_PROXY;

    const browser = await puppeteer.launch({
        executablePath: execPath,
        headless: "shell",
        pipe: false,
        handleSIGINT: false,
        handleSIGTERM: false,
        handleSIGHUP: false,
        args: LAUNCH_ARGS,
        env,
    });

    activeBrowser = browser;
    resetBrowserIdleTimer();
    return browser;
}

function isAlive(browser: Browser): boolean {
    if (typeof browser.connected === "boolean") return browser.connected;
    if (typeof browser.isConnected === "function") return browser.isConnected();
    return false;
}

/** Returns the shared bundled Chromium browser, launching on demand. */
export async function getBrowser(): Promise<Browser> {
    if (browserPromise) {
        try {
            const existing = await browserPromise;
            if (isAlive(existing)) {
                resetBrowserIdleTimer();
                return existing;
            }
        } catch {
            // Previous launch failed — retry below.
        }
        browserPromise = null;
    }

    browserPromise = launchBrowser().catch((error) => {
        browserPromise = null;
        activeBrowser = null;
        throw error;
    });

    const browser = await browserPromise;
    browser.once("disconnected", () => {
        if (activeBrowser === browser) {
            activeBrowser = null;
        }
        browserPromise = null;
    });

    return browser;
}

/** Closes the shared browser cleanly, with SIGKILL fallback after 1,500 ms. */
export async function closeBrowser(): Promise<void> {
    if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
    }

    const pending = browserPromise;
    const current = activeBrowser;
    browserPromise = null;
    activeBrowser = null;

    if (!pending && !current) return;

    const browser = current ?? (await pending?.catch(() => null));
    if (!browser) return;

    const pid = browser.process()?.pid;
    let killTimer: ReturnType<typeof setTimeout> | null = null;
    try {
        const closePromise = browser.close();
        if (pid) {
            killTimer = setTimeout(() => {
                try {
                    process.kill(pid, "SIGKILL");
                } catch {
                    // Process already exited
                }
            }, KILL_TIMEOUT_MS);
            killTimer.unref?.();
        }
        await closePromise;
    } catch {
        if (pid) {
            try {
                process.kill(pid, "SIGKILL");
            } catch {
                // Already gone
            }
        }
    } finally {
        if (killTimer) clearTimeout(killTimer);
    }
}

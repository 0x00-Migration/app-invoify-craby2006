/** Repeated exports never overwrite an existing download. */
export async function download(
    blob: Blob,
    extension: string,
    number = "invoice"
): Promise<string> {
    if (typeof window === "undefined") {
        throw new Error("download() can only run in the browser");
    }
    const mod = ["acde", "fs"].join(":");
    const { fs } = (await import(/* webpackIgnore: true */ mod)) as {
        fs: {
            writeFile: (
                root: string,
                path: string,
                data: Uint8Array,
                opts?: { create?: string }
            ) => Promise<void>;
        };
    };
    const safe =
        number.replace(/[^\p{L}\p{N}_-]/gu, "_").slice(0, 60) || "invoice";
    const name = `${safe}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`;
    await fs.writeFile("downloads", name, new Uint8Array(await blob.arrayBuffer()), {
        create: "new",
    });
    return name;
}

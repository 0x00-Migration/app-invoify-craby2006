import { findInvoice, listInvoices, persistInvoice } from "./invoices";
import { download } from "./files";
import { GENERATE_PDF_API } from "@/lib/variables";

type ActionCall = {
    signal?: AbortSignal;
    progress?: (info: { message?: string; percent?: number }) => void;
};

type ActionModule = {
    actions: {
        handle: (
            name: string,
            handler: (
                args: Record<string, unknown>,
                call: ActionCall
            ) => Promise<unknown>
        ) => () => void;
    };
};

function resolveUiLocale(): string {
    if (typeof window === "undefined") return "en";
    const stored = window.localStorage.getItem("invoify:locale");
    if (stored) return stored;
    const htmlLang = document.documentElement?.lang;
    return htmlLang || "en";
}

export async function registerActions(): Promise<() => void> {
    if (typeof window === "undefined") {
        return () => {};
    }

    const mod = ["acde", "actions"].join(":");
    const { actions } = (await import(/* webpackIgnore: true */ mod)) as ActionModule;

    const handlers: Record<
        string,
        (args: Record<string, unknown>, call: ActionCall) => Promise<unknown>
    > = {
        list_invoices: async () => ({
            invoices: listInvoices().map((i) => ({
                invoiceId: i.details.invoiceNumber,
                sender: i.sender.name,
                total: i.details.totalAmount,
                currency: i.details.currency,
            })),
        }),

        save_invoice: async (args) => {
            const saved = persistInvoice(args.invoice, args.overwrite === true);
            return {
                invoiceId: saved.details.invoiceNumber,
                total: saved.details.totalAmount,
                currency: saved.details.currency,
            };
        },

        load_invoice: async (args) => {
            const invoice = findInvoice(args.invoiceId);
            window.dispatchEvent(
                new CustomEvent("invoify:load", { detail: invoice })
            );
            return {
                invoiceId: invoice.details.invoiceNumber,
                invoice,
            };
        },

        export_invoice_pdf: async (args, call) => {
            const invoice = findInvoice(args.invoiceId);
            if (call?.signal?.aborted) {
                throw new Error("Cancelled");
            }

            call?.progress?.({
                message: `Rendering PDF for ${invoice.details.invoiceNumber}`,
                percent: 25,
            });

            const locale = resolveUiLocale();
            const response = await fetch(
                `${GENERATE_PDF_API}?locale=${encodeURIComponent(locale)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(invoice),
                    signal: call?.signal,
                }
            );

            if (!response.ok) {
                throw new Error(
                    `PDF generation failed with status ${response.status}`
                );
            }

            const blob = await response.blob();
            const header = new TextDecoder().decode(
                new Uint8Array(await blob.slice(0, 5).arrayBuffer())
            );
            if (!header.startsWith("%PDF-")) {
                throw new Error("Generated output is not a valid PDF document");
            }

            if (call?.signal?.aborted) {
                throw new Error("Cancelled");
            }

            call?.progress?.({
                message: "Saving PDF to Downloads",
                percent: 85,
            });

            const path = await download(
                blob,
                "pdf",
                invoice.details.invoiceNumber
            );
            return { root: "downloads", path };
        },

        export_invoice_json: async (args) => {
            const invoice = findInvoice(args.invoiceId);
            const path = await download(
                new Blob([JSON.stringify(invoice, null, 2)], {
                    type: "application/json",
                }),
                "json",
                invoice.details.invoiceNumber
            );
            return { root: "downloads", path };
        },
    };

    const unsubscribers = Object.entries(handlers).map(([name, handler]) =>
        actions.handle(name, async (args, call) => {
            try {
                return { ok: true, output: await handler(args ?? {}, call ?? {}) };
            } catch (error) {
                return {
                    error: {
                        code: "invoice_error",
                        message: (error as Error).message,
                    },
                };
            }
        })
    );

    return () => {
        for (const unsub of unsubscribers) {
            try {
                unsub?.();
            } catch {
                // Ignore cleanup errors
            }
        }
    };
}

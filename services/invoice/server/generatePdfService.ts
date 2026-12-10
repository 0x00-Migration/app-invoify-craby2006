import React from "react";
import { NextRequest, NextResponse } from "next/server";

// Next Intl
import { getMessages } from "@/i18n/messages";

// Invoice document labels
import { buildInvoiceLabels } from "@/app/components/templates/invoice-pdf/invoiceLabels";

// Helpers
import { formatPriceToString, getInvoiceTemplate } from "@/lib/helpers";
import { normalizeInvoice } from "@/src/platform/amounts";

// Variables
import { DEFAULT_LOCALE, LOCALES } from "@/lib/variables";

// Validation
import { InvoiceSchema } from "@/lib/schemas";
import { parseJsonBody } from "@/lib/server/validateRequest";

// Generated stylesheet
import { PDF_TAILWIND_CSS } from "@/lib/pdfStyles.generated";

// Browser
import { PDF_VIEWPORT, withPdfPage } from "./pdfPage";
import { getCachedPdf, pdfCacheKey, setCachedPdf } from "./pdfCache";

// Types
import { InvoiceType } from "@/types";

const MAX_PREVIEW_PAGES = 10;

function resolveLocale(requested: string | null): string {
    if (requested && LOCALES.some((locale) => locale.code === requested)) {
        return requested;
    }
    return DEFAULT_LOCALE;
}

export async function generatePdfService(req: NextRequest) {
    const parsed = await parseJsonBody(req, InvoiceSchema);
    if (!parsed.ok) return parsed.response;

    const body = normalizeInvoice(parsed.data as InvoiceType);
    if (body.details.totalAmountInWords) {
        body.details.totalAmountInWords = formatPriceToString(
            body.details.totalAmount,
            body.details.currency
        );
    }

    const locale = resolveLocale(req.nextUrl.searchParams.get("locale"));
    const cacheKey = pdfCacheKey(body, locale);
    const cached = getCachedPdf(cacheKey);
    if (cached) {
        return pdfResponse(cached.pdf, cacheKey, true);
    }

    try {
        const ReactDOMServer = (await import("react-dom/server")).default;
        const templateId = body.details.pdfTemplate;
        const InvoiceTemplate = await getInvoiceTemplate(templateId);

        if (!InvoiceTemplate) {
            return NextResponse.json(
                { error: "Unknown invoice template" },
                { status: 400 }
            );
        }

        const messages = await getMessages(locale);
        const htmlTemplate = ReactDOMServer.renderToStaticMarkup(
            React.createElement(InvoiceTemplate, {
                ...body,
                labels: buildInvoiceLabels(messages),
                locale,
            })
        );

        const { pdf, previewPages } = await withPdfPage(async (page) => {
            await page.setViewport(PDF_VIEWPORT);
            await page.emulateMediaType("print");

            await page.setContent(htmlTemplate, {
                waitUntil: "domcontentloaded",
                timeout: 30000,
            });

            await page.addStyleTag({ content: PDF_TAILWIND_CSS });

            await page
                .evaluate(async () => {
                    await document.fonts.ready;
                    const imgs = Array.from(document.querySelectorAll("img"));
                    await Promise.all(
                        imgs.map((img) =>
                            img.complete
                                ? img.decode().catch(() => undefined)
                                : new Promise<void>((resolve) => {
                                      img.addEventListener("load", () => resolve(), {
                                          once: true,
                                      });
                                      img.addEventListener("error", () => resolve(), {
                                          once: true,
                                      });
                                  })
                        )
                    );
                })
                .catch(() => undefined);

            const pdfBytes = await page.pdf({
                format: "a4",
                printBackground: true,
                margin: { top: "0", right: "0", bottom: "0", left: "0" },
            });

            const scrollHeight = await page.evaluate(
                () => document.documentElement.scrollHeight
            );
            const pageCount = Math.min(
                MAX_PREVIEW_PAGES,
                Math.max(1, Math.ceil(scrollHeight / PDF_VIEWPORT.height))
            );

            const pages: string[] = [];
            for (let i = 0; i < pageCount; i++) {
                const y = i * PDF_VIEWPORT.height;
                const remaining = Math.max(1, scrollHeight - y);
                const height = Math.min(PDF_VIEWPORT.height, remaining);
                const b64 = await page.screenshot({
                    type: "png",
                    encoding: "base64",
                    clip: {
                        x: 0,
                        y,
                        width: PDF_VIEWPORT.width,
                        height,
                    },
                });
                pages.push(`data:image/png;base64,${b64}`);
            }

            return { pdf: pdfBytes, previewPages: pages };
        });

        setCachedPdf(cacheKey, pdf, previewPages);
        return pdfResponse(pdf, cacheKey, false);
    } catch (error) {
        console.error("PDF Generation Error:", error);
        return NextResponse.json(
            { error: "Failed to generate PDF" },
            { status: 500 }
        );
    }
}

function pdfResponse(pdf: Uint8Array, cacheKey: string, cacheHit: boolean) {
    return new NextResponse(Buffer.from(pdf), {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": "inline; filename=invoice.pdf",
            "Content-Length": String(pdf.byteLength),
            "Cache-Control": "no-store",
            "X-Pdf-Preview-Key": cacheKey,
            "X-Pdf-Cache": cacheHit ? "hit" : "miss",
        },
        status: 200,
    });
}

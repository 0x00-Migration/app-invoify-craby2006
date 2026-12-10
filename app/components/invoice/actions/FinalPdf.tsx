"use client";

// Components
import { BaseButton, Subheading } from "@/app/components";

// Contexts
import { useInvoiceContext } from "@/contexts/InvoiceContext";
import { useTranslationContext } from "@/contexts/TranslationContext";

// Icons
import {
    BookmarkIcon,
    DownloadCloudIcon,
    Eye,
    FileText,
    MoveLeft,
    Printer,
} from "lucide-react";

export default function FinalPdf() {
    const {
        pdfUrl,
        pdfImages,
        removeFinalPdf,
        previewPdfInTab,
        downloadPdf,
        printPdf,
        saveInvoice,
    } = useInvoiceContext();

    const { _t } = useTranslationContext();

    return (
        <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <Subheading>{_t("actions.finalPdf")}:</Subheading>
                <BaseButton variant="ghost" size="sm" onClick={removeFinalPdf}>
                    <MoveLeft className="h-4 w-4" />
                    {_t("actions.backToLivePreview")}
                </BaseButton>
            </div>

            {/* Buttons */}
            <div className="my-1 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <BaseButton
                    tooltipLabel={_t("actions.downloadTooltip")}
                    onClick={downloadPdf}
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                >
                    <DownloadCloudIcon className="h-4 w-4" />
                    {_t("actions.download")}
                </BaseButton>

                <BaseButton
                    tooltipLabel={_t("actions.saveTooltip")}
                    onClick={saveInvoice}
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                >
                    <BookmarkIcon className="h-4 w-4" />
                    {_t("actions.save")}
                </BaseButton>

                <BaseButton
                    tooltipLabel={_t("actions.previewInTabTooltip")}
                    onClick={previewPdfInTab}
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                >
                    <Eye className="h-4 w-4" />
                    {_t("actions.previewInTab")}
                </BaseButton>

                <BaseButton
                    tooltipLabel={_t("actions.printTooltip")}
                    onClick={printPdf}
                    size="sm"
                    variant="outline"
                    className="w-full sm:w-auto"
                >
                    <Printer className="h-4 w-4" />
                    {_t("actions.print")}
                </BaseButton>
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
                PDF ready. Download saves a new file in Downloads.
            </p>

            <div className="mt-3 space-y-4">
                {pdfImages.length > 0 ? (
                    pdfImages.map((src, index) => (
                        <img
                            key={index}
                            src={src}
                            alt={`Generated PDF page ${index + 1}`}
                            className="w-full rounded-xl border border-border bg-white shadow-sm"
                        />
                    ))
                ) : pdfUrl ? (
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
                        <FileText className="h-8 w-8 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                            {_t("actions.pdfReady")}
                        </p>
                        <BaseButton onClick={previewPdfInTab}>
                            <Eye className="h-4 w-4" />
                            {_t("actions.openPdf")}
                        </BaseButton>
                    </div>
                ) : null}
            </div>
        </>
    );
}

// Variables
import { EXPORT_INVOICE_API } from "@/lib/variables";
import { download } from "@/src/platform/files";

// Types
import { ExportTypes, InvoiceType } from "@/types";

export const exportInvoice = async (
    exportAs: ExportTypes,
    formValues: InvoiceType
): Promise<string> => {
    const response = await fetch(`${EXPORT_INVOICE_API}?format=${exportAs}`, {
        method: "POST",
        body: JSON.stringify(formValues),
        headers: {
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) {
        throw new Error(`Export failed with status ${response.status}`);
    }

    const blob = await response.blob();
    return download(
        blob,
        exportAs.toLowerCase(),
        formValues.details?.invoiceNumber || "invoice"
    );
};

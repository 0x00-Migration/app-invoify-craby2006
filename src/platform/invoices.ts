import { formatPriceToString } from "@/lib/helpers";
import { InvoiceSchema } from "@/lib/schemas";
import { normalizeInvoice } from "./amounts";
import type { InvoiceType } from "@/types";

function withDerivedDefaults(value: unknown): unknown {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return value;
    }
    const raw = value as Record<string, unknown>;
    if (!raw.details || typeof raw.details !== "object" || Array.isArray(raw.details)) {
        return value;
    }
    const details: Record<string, unknown> = { ...(raw.details as Record<string, unknown>) };
    if (details.subTotal === undefined) details.subTotal = 0;
    if (details.totalAmount === undefined) details.totalAmount = 0;
    if (details.totalAmountInWords === undefined) details.totalAmountInWords = "";
    if (Array.isArray(details.items)) {
        details.items = details.items.map((item) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) {
                return item;
            }
            const itemRecord = item as Record<string, unknown>;
            return itemRecord.total === undefined ? { ...itemRecord, total: 0 } : item;
        });
    }
    return { ...raw, details };
}

export function validateInvoice(value: unknown): InvoiceType {
    if (JSON.stringify(value).length > 4_000_000) {
        throw new Error("Invoice exceeds 4 MB limit");
    }
    const parsed = normalizeInvoice(InvoiceSchema.parse(withDerivedDefaults(value)));
    if (
        parsed.details.totalAmount < 0 ||
        parsed.details.totalAmount > 1_000_000_000
    ) {
        throw new Error(
            "Invoice total must be between 0 and 1,000,000,000"
        );
    }
    if (parsed.details.totalAmountInWords) {
        parsed.details.totalAmountInWords = formatPriceToString(
            parsed.details.totalAmount,
            parsed.details.currency
        );
    }
    return parsed;
}

export function listInvoices(): InvoiceType[] {
    if (typeof window === "undefined") return [];
    const parsed = JSON.parse(
        window.localStorage.getItem("savedInvoices") || "[]"
    );
    if (!Array.isArray(parsed)) {
        throw new Error(
            "Saved invoice data is invalid; original storage was preserved"
        );
    }
    return parsed.map(validateInvoice);
}

export function findInvoice(id: unknown): InvoiceType {
    if (typeof id !== "string" || !id.trim() || id.length > 100) {
        throw new Error(
            "invoiceId must be a non-empty string of at most 100 characters"
        );
    }
    const invoice = listInvoices().find(
        (i) => i.details.invoiceNumber === id
    );
    if (!invoice) throw new Error("Invoice not found");
    return invoice;
}

export function mirrorInvoicesToServer(invoices: InvoiceType[]): void {
    if (typeof window === "undefined") return;
    void fetch("/api/storage/invoices", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoices }),
    }).catch(() => undefined);
}

export function persistInvoice(
    value: unknown,
    overwrite = true
): InvoiceType {
    const invoice = validateInvoice(value);
    const all = listInvoices();
    const index = all.findIndex(
        (i) => i.details.invoiceNumber === invoice.details.invoiceNumber
    );
    if (index >= 0 && !overwrite) {
        throw new Error(
            "Invoice already exists; set overwrite=true explicitly to replace it"
        );
    }
    if (index < 0) all.push(invoice);
    else all[index] = invoice;
    window.localStorage.setItem("savedInvoices", JSON.stringify(all));
    mirrorInvoicesToServer(all);
    window.dispatchEvent(new Event("invoify:saved"));
    return invoice;
}

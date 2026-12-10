import { expect, test } from "bun:test";
import { resolveSelectedDate } from "../../lib/dateSelection";
import { InvoiceSchema } from "../../lib/schemas";
import fixture from "../fixtures/invoice.json";

test("resolveSelectedDate preserves selectedDay when day is undefined (re-selecting already selected date)", () => {
    const existing = new Date("2026-12-25T00:00:00.000Z");
    expect(resolveSelectedDate(undefined, existing)).toBe(existing);
});

test("resolveSelectedDate returns the new day when a different date is selected", () => {
    const existing = new Date("2026-12-25T00:00:00.000Z");
    const nextDay = new Date("2026-12-26T00:00:00.000Z");
    expect(resolveSelectedDate(nextDay, existing)).toBe(nextDay);
    expect(resolveSelectedDate(nextDay, nextDay)).toBe(nextDay);
});

test("Date object and saved ISO/display date strings pass InvoiceSchema.safeParse", () => {
    const selectedDate = resolveSelectedDate(
        undefined,
        new Date("2026-12-25T00:00:00.000Z")
    );
    const withDate = structuredClone(fixture) as Record<string, any>;
    withDate.details.invoiceDate = selectedDate;
    expect(InvoiceSchema.safeParse(withDate).success).toBe(true);

    const withIsoString = structuredClone(fixture) as Record<string, any>;
    withIsoString.details.invoiceDate = "2026-12-25T00:00:00.000Z";
    expect(InvoiceSchema.safeParse(withIsoString).success).toBe(true);

    const withDisplayString = structuredClone(fixture) as Record<string, any>;
    withDisplayString.details.invoiceDate = "December 25, 2026";
    expect(InvoiceSchema.safeParse(withDisplayString).success).toBe(true);
});

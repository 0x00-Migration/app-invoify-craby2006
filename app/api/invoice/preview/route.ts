export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { getCachedPdf } from "@/services/invoice/server/pdfCache";

export async function GET(req: NextRequest) {
    const key = req.nextUrl.searchParams.get("key");
    if (!key) {
        return NextResponse.json(
            { error: "Missing preview key" },
            { status: 400 }
        );
    }

    const entry = getCachedPdf(key);
    if (!entry) {
        return NextResponse.json(
            { error: "Preview not found or expired" },
            { status: 404 }
        );
    }

    return NextResponse.json(
        { pages: entry.previewPages },
        { headers: { "Cache-Control": "no-store" } }
    );
}

export const runtime = "nodejs";

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

function getStoragePath(): string {
    const baseDir = process.env.ACDE_APP_DATA || tmpdir();
    return join(baseDir, "saved-invoices.json");
}

export async function GET() {
    try {
        const filePath = getStoragePath();
        if (!existsSync(filePath)) {
            return NextResponse.json(
                { invoices: null },
                { headers: { "Cache-Control": "no-store" } }
            );
        }
        const raw = readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw);
        return NextResponse.json(
            { invoices: Array.isArray(parsed) ? parsed : [] },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        console.error("Failed to read saved-invoices.json:", error);
        return NextResponse.json(
            { error: "Failed to read saved invoices" },
            { status: 500 }
        );
    }
}

export async function PUT(req: NextRequest) {
    try {
        const body = await req.json();
        const invoices = body?.invoices;
        if (!Array.isArray(invoices)) {
            return NextResponse.json(
                { error: "invoices must be an array" },
                { status: 400 }
            );
        }
        const filePath = getStoragePath();
        mkdirSync(dirname(filePath), { recursive: true });
        const tmpPath = `${filePath}.tmp`;
        writeFileSync(tmpPath, JSON.stringify(invoices, null, 2), "utf8");
        renameSync(tmpPath, filePath);
        return NextResponse.json(
            { ok: true, count: invoices.length },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        console.error("Failed to write saved-invoices.json:", error);
        return NextResponse.json(
            { error: "Failed to persist saved invoices" },
            { status: 500 }
        );
    }
}

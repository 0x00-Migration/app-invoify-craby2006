import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
    ensureElfInterpreter,
    readElf64Interpreter,
} from "../../services/invoice/server/elfInterp";

function createSyntheticElf64(initialInterp: string): Buffer {
    // Layout:
    // 0x0000 - 0x0040: ELF64 header (64 bytes)
    // 0x0040 - 0x00F0: 3 Phdrs (3 * 56 = 168 bytes): PT_INTERP, PT_LOAD #0, PT_LOAD #1
    // 0x0100 - 0x0100 + interpLen: initial PT_INTERP string
    // 0x0100..0x1000: zero padding inside page 0 (LOAD #0 ends at 0x0100 + interpLen)
    // 0x1000 - 0x1100: LOAD #1 (at vaddr 0x1000, offset 0x1000)
    const interpBuf = Buffer.from(`${initialInterp}\0`, "utf8");
    const totalSize = 0x1100;
    const buf = Buffer.alloc(totalSize, 0);

    // ELF64 Header
    buf[0] = 0x7f;
    buf[1] = 0x45; // 'E'
    buf[2] = 0x4c; // 'L'
    buf[3] = 0x46; // 'F'
    buf[4] = 2; // ELFCLASS64
    buf[5] = 1; // ELFDATA2LSB
    buf[6] = 1; // EV_CURRENT
    buf.writeUInt16LE(2, 16); // ET_EXEC
    buf.writeUInt16LE(62, 18); // EM_X86_64
    buf.writeUInt32LE(1, 20); // EV_CURRENT
    buf.writeBigUInt64LE(64n, 32); // e_phoff
    buf.writeUInt16LE(64, 52); // e_ehsize
    buf.writeUInt16LE(56, 54); // e_phentsize
    buf.writeUInt16LE(3, 56); // e_phnum

    const interpOffset = 0x100;
    interpBuf.copy(buf, interpOffset);
    const load0Filesz = BigInt(interpOffset + interpBuf.length);

    // Phdr 0: PT_INTERP (type = 3, flags = PF_R = 4)
    let off = 64;
    buf.writeUInt32LE(3, off);
    buf.writeUInt32LE(4, off + 4);
    buf.writeBigUInt64LE(BigInt(interpOffset), off + 8);
    buf.writeBigUInt64LE(BigInt(interpOffset), off + 16);
    buf.writeBigUInt64LE(BigInt(interpOffset), off + 24);
    buf.writeBigUInt64LE(BigInt(interpBuf.length), off + 32);
    buf.writeBigUInt64LE(BigInt(interpBuf.length), off + 40);
    buf.writeBigUInt64LE(1n, off + 48);

    // Phdr 1: PT_LOAD #0 (type = 1, flags = PF_R = 4)
    off += 56;
    buf.writeUInt32LE(1, off);
    buf.writeUInt32LE(4, off + 4);
    buf.writeBigUInt64LE(0n, off + 8);
    buf.writeBigUInt64LE(0n, off + 16);
    buf.writeBigUInt64LE(0n, off + 24);
    buf.writeBigUInt64LE(load0Filesz, off + 32);
    buf.writeBigUInt64LE(load0Filesz, off + 40);
    buf.writeBigUInt64LE(0x1000n, off + 48);

    // Phdr 2: PT_LOAD #1 (type = 1, flags = PF_R | PF_X = 5)
    off += 56;
    buf.writeUInt32LE(1, off);
    buf.writeUInt32LE(5, off + 4);
    buf.writeBigUInt64LE(0x1000n, off + 8);
    buf.writeBigUInt64LE(0x1000n, off + 16);
    buf.writeBigUInt64LE(0x1000n, off + 24);
    buf.writeBigUInt64LE(0x100n, off + 32);
    buf.writeBigUInt64LE(0x100n, off + 40);
    buf.writeBigUInt64LE(0x1000n, off + 48);

    return buf;
}

describe("elfInterp", () => {
    test("supports in-place replacement, PT_LOAD tail relocation, and idempotency", () => {
        const dir = mkdtempSync(join(tmpdir(), "elfinterp-test-"));
        const binPath = join(dir, "mock-chromium");
        try {
            const orig = "/lib64/ld-linux-x86-64.so.2";
            writeFileSync(binPath, createSyntheticElf64(orig));
            expect(readElf64Interpreter(binPath)).toBe(orig);

            // 1. In-place replacement (shorter path)
            const shorter = "/lib/ld.so";
            const res1 = ensureElfInterpreter(binPath, shorter);
            expect(res1).toEqual({
                patched: true,
                mode: "in-place",
                interpreter: shorter,
            });
            expect(readElf64Interpreter(binPath)).toBe(shorter);

            // 2. Idempotency when already matching
            const res2 = ensureElfInterpreter(binPath, shorter);
            expect(res2).toEqual({
                patched: false,
                mode: "unchanged",
                interpreter: shorter,
            });

            // 3. Relocated into PT_LOAD #0 tail padding (much longer NixOS path)
            const nixInterp =
                "/nix/store/r3hvhzl5fxhrgn0rfy5g7rda17702pj4-glibc-2.44-57/lib/ld-linux-x86-64.so.2";
            const res3 = ensureElfInterpreter(binPath, nixInterp);
            expect(res3).toEqual({
                patched: true,
                mode: "relocated",
                interpreter: nixInterp,
            });
            expect(readElf64Interpreter(binPath)).toBe(nixInterp);

            // Verify PT_LOAD #0 and PT_INTERP headers were updated consistently
            const raw = readFileSync(binPath);
            const interpOff = raw.readBigUInt64LE(64 + 8);
            const interpVaddr = raw.readBigUInt64LE(64 + 16);
            const interpFilesz = raw.readBigUInt64LE(64 + 32);
            const load0Filesz = raw.readBigUInt64LE(64 + 56 + 32);
            const load0Memsz = raw.readBigUInt64LE(64 + 56 + 40);
            expect(interpOff).toBe(interpVaddr);
            expect(interpFilesz).toBe(BigInt(nixInterp.length + 1));
            expect(load0Filesz).toBe(load0Memsz);
            expect(load0Filesz).toBe(interpOff + interpFilesz);

            // 4. Re-relocate to a slightly longer path reusing the tail slot
            const nixInterp2 =
                "/nix/store/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-glibc-2.45-999999/lib/ld-linux-x86-64.so.2";
            const res4 = ensureElfInterpreter(binPath, nixInterp2);
            expect(res4).toEqual({
                patched: true,
                mode: "relocated",
                interpreter: nixInterp2,
            });
            expect(readElf64Interpreter(binPath)).toBe(nixInterp2);

            // 5. Idempotency after relocation
            const res5 = ensureElfInterpreter(binPath, nixInterp2);
            expect(res5).toEqual({
                patched: false,
                mode: "unchanged",
                interpreter: nixInterp2,
            });
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});

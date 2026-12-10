import {
    closeSync,
    existsSync,
    fstatSync,
    openSync,
    readFileSync,
    readSync,
    writeSync,
    fsyncSync,
} from "node:fs";

const ELF_MAGIC_0 = 0x7f;
const ELF_MAGIC_1 = 0x45; // 'E'
const ELF_MAGIC_2 = 0x4c; // 'L'
const ELF_MAGIC_3 = 0x46; // 'F'
const ELFCLASS64 = 2;
const ELFDATA2LSB = 1;

const PT_LOAD = 1;
const PT_INTERP = 3;
const PF_R = 4;

interface Phdr64 {
    index: number;
    fileOffset: number;
    p_type: number;
    p_flags: number;
    p_offset: bigint;
    p_vaddr: bigint;
    p_paddr: bigint;
    p_filesz: bigint;
    p_memsz: bigint;
    p_align: bigint;
}

function alignUp(value: bigint, align: bigint): bigint {
    return (value + (align - 1n)) & ~(align - 1n);
}

function parseElf64Phdrs(fd: number): {
    e_phoff: bigint;
    e_phentsize: number;
    e_phnum: number;
    phdrs: Phdr64[];
} {
    const ehdr = Buffer.alloc(64);
    const bytesRead = readSync(fd, ehdr, 0, 64, 0);
    if (bytesRead < 64) {
        throw new Error("File too small to be a valid ELF64 binary");
    }
    if (
        ehdr[0] !== ELF_MAGIC_0 ||
        ehdr[1] !== ELF_MAGIC_1 ||
        ehdr[2] !== ELF_MAGIC_2 ||
        ehdr[3] !== ELF_MAGIC_3
    ) {
        throw new Error("Invalid ELF magic bytes");
    }
    if (ehdr[4] !== ELFCLASS64 || ehdr[5] !== ELFDATA2LSB) {
        throw new Error(
            `Unsupported ELF format (class=${ehdr[4]}, data=${ehdr[5]})`
        );
    }

    const e_phoff = ehdr.readBigUInt64LE(32);
    const e_phentsize = ehdr.readUInt16LE(54);
    const e_phnum = ehdr.readUInt16LE(56);

    if (e_phentsize < 56 || e_phnum === 0) {
        throw new Error(
            `Invalid ELF64 program header table (phentsize=${e_phentsize}, phnum=${e_phnum})`
        );
    }

    const tableSize = e_phentsize * e_phnum;
    const tableBuf = Buffer.alloc(tableSize);
    const tableRead = readSync(fd, tableBuf, 0, tableSize, Number(e_phoff));
    if (tableRead < tableSize) {
        throw new Error("Truncated ELF64 program header table");
    }

    const phdrs: Phdr64[] = [];
    for (let i = 0; i < e_phnum; i++) {
        const off = i * e_phentsize;
        phdrs.push({
            index: i,
            fileOffset: Number(e_phoff) + off,
            p_type: tableBuf.readUInt32LE(off),
            p_flags: tableBuf.readUInt32LE(off + 4),
            p_offset: tableBuf.readBigUInt64LE(off + 8),
            p_vaddr: tableBuf.readBigUInt64LE(off + 16),
            p_paddr: tableBuf.readBigUInt64LE(off + 24),
            p_filesz: tableBuf.readBigUInt64LE(off + 32),
            p_memsz: tableBuf.readBigUInt64LE(off + 40),
            p_align: tableBuf.readBigUInt64LE(off + 48),
        });
    }

    return { e_phoff, e_phentsize, e_phnum, phdrs };
}

function writePhdr64(fd: number, phdr: Phdr64): void {
    const buf = Buffer.alloc(56);
    buf.writeUInt32LE(phdr.p_type, 0);
    buf.writeUInt32LE(phdr.p_flags, 4);
    buf.writeBigUInt64LE(phdr.p_offset, 8);
    buf.writeBigUInt64LE(phdr.p_vaddr, 16);
    buf.writeBigUInt64LE(phdr.p_paddr, 24);
    buf.writeBigUInt64LE(phdr.p_filesz, 32);
    buf.writeBigUInt64LE(phdr.p_memsz, 40);
    buf.writeBigUInt64LE(phdr.p_align, 48);
    writeSync(fd, buf, 0, 56, phdr.fileOffset);
}

/** Reads the PT_INTERP string from an ELF64 binary, or null if absent. */
export function readElf64Interpreter(execPath: string): string | null {
    const fd = openSync(execPath, "r");
    try {
        const { phdrs } = parseElf64Phdrs(fd);
        const interp = phdrs.find((p) => p.p_type === PT_INTERP);
        if (!interp || interp.p_filesz === 0n) return null;

        const len = Number(interp.p_filesz);
        const buf = Buffer.alloc(len);
        readSync(fd, buf, 0, len, Number(interp.p_offset));
        const nul = buf.indexOf(0);
        return (nul >= 0 ? buf.subarray(0, nul) : buf).toString("utf8");
    } finally {
        closeSync(fd);
    }
}

/**
 * Dynamically resolves the active glibc ld-linux-x86-64.so.2 path inside the
 * current runtime (e.g., NixOS / Dopame OS bwrap sandbox) without hardcoding
 * /nix/store hashes.
 */
export function resolveRuntimeLdLinux(): string {
    try {
        const maps = readFileSync("/proc/self/maps", "utf8");
        const matches = maps.match(/[^\s]*ld-linux-x86-64\.so\.2$/gm);
        if (matches) {
            for (const candidate of matches) {
                if (existsSync(candidate)) {
                    return candidate;
                }
            }
        }
    } catch {
        // /proc/self/maps unavailable (e.g. non-Linux host)
    }

    try {
        const selfInterp = readElf64Interpreter(process.execPath);
        if (selfInterp && existsSync(selfInterp)) {
            return selfInterp;
        }
    } catch {
        // process.execPath is not ELF64
    }

    return "/lib64/ld-linux-x86-64.so.2";
}

export interface EnsureElfInterpResult {
    patched: boolean;
    mode: "unchanged" | "in-place" | "relocated";
    interpreter: string;
}

/**
 * Ensures an ELF64 executable's PT_INTERP points to a valid dynamic linker.
 * If the current PT_INTERP does not exist, patches it in-place or relocates
 * it into an all-zero tail gap of a readable PT_LOAD segment.
 */
export function ensureElfInterpreter(
    execPath: string,
    targetInterp?: string
): EnsureElfInterpResult {
    let currentInterp: string | null = null;
    {
        const fd = openSync(execPath, "r");
        try {
            const { phdrs } = parseElf64Phdrs(fd);
            const interp = phdrs.find((p) => p.p_type === PT_INTERP);
            if (!interp || interp.p_filesz === 0n) {
                return { patched: false, mode: "unchanged", interpreter: "" };
            }
            const len = Number(interp.p_filesz);
            const buf = Buffer.alloc(len);
            readSync(fd, buf, 0, len, Number(interp.p_offset));
            const nul = buf.indexOf(0);
            currentInterp = (nul >= 0 ? buf.subarray(0, nul) : buf).toString(
                "utf8"
            );
        } finally {
            closeSync(fd);
        }
    }

    if (targetInterp === undefined) {
        if (currentInterp && existsSync(currentInterp)) {
            return {
                patched: false,
                mode: "unchanged",
                interpreter: currentInterp,
            };
        }
    } else if (currentInterp === targetInterp) {
        return {
            patched: false,
            mode: "unchanged",
            interpreter: currentInterp,
        };
    }

    const desired = targetInterp ?? resolveRuntimeLdLinux();
    if (!desired || desired === currentInterp) {
        return {
            patched: false,
            mode: "unchanged",
            interpreter: currentInterp ?? "",
        };
    }

    const desiredBuf = Buffer.from(`${desired}\0`, "utf8");
    const desiredLen = BigInt(desiredBuf.length);

    const fd = openSync(execPath, "r+");
    try {
        const fileSize = BigInt(fstatSync(fd).size);
        const { phdrs } = parseElf64Phdrs(fd);
        const interp = phdrs.find((p) => p.p_type === PT_INTERP);
        if (!interp) {
            return { patched: false, mode: "unchanged", interpreter: "" };
        }

        // Case 1: fits in existing PT_INTERP slot
        if (desiredLen <= interp.p_filesz) {
            const padded = Buffer.alloc(Number(interp.p_filesz), 0);
            desiredBuf.copy(padded, 0);
            writeSync(fd, padded, 0, padded.length, Number(interp.p_offset));
            interp.p_filesz = desiredLen;
            interp.p_memsz = desiredLen;
            writePhdr64(fd, interp);
            fsyncSync(fd);
            return {
                patched: true,
                mode: "in-place",
                interpreter: desired,
            };
        }

        // Case 2: relocate into a readable PT_LOAD tail padding gap (or reuse existing tail slot)
        const loads = phdrs
            .filter((p) => p.p_type === PT_LOAD)
            .sort((a, b) => (a.p_offset < b.p_offset ? -1 : a.p_offset > b.p_offset ? 1 : 0));

        for (let i = 0; i < loads.length; i++) {
            const load = loads[i];
            if ((load.p_flags & PF_R) === 0) continue;
            if (load.p_filesz !== load.p_memsz) continue;

            const nextLoad = loads[i + 1];
            const loadEnd = load.p_offset + load.p_filesz;

            // Check if PT_INTERP is already at the very tail of this PT_LOAD
            const isTailSlot =
                interp.p_offset >= load.p_offset &&
                interp.p_offset + interp.p_filesz === loadEnd;

            const slotStart = isTailSlot
                ? interp.p_offset
                : alignUp(loadEnd, 16n);
            const slotEnd = slotStart + desiredLen;

            if (slotEnd > fileSize) continue;
            if (nextLoad) {
                if (slotEnd > nextLoad.p_offset) continue;
                const newLoadEndVaddr = load.p_vaddr + (slotEnd - load.p_offset);
                if (newLoadEndVaddr > nextLoad.p_vaddr) continue;
            }

            // Verify any newly claimed bytes beyond current loadEnd are all 0x00
            const checkStart = isTailSlot ? loadEnd : slotStart;
            const checkLen = Number(slotEnd - checkStart);
            if (checkLen > 0) {
                const gapBuf = Buffer.alloc(checkLen);
                readSync(fd, gapBuf, 0, checkLen, Number(checkStart));
                if (!gapBuf.every((b) => b === 0)) {
                    continue;
                }
            }

            const newVaddr = load.p_vaddr + (slotStart - load.p_offset);
            const newLoadFilesz = slotEnd - load.p_offset;

            writeSync(fd, desiredBuf, 0, desiredBuf.length, Number(slotStart));

            load.p_filesz = newLoadFilesz;
            load.p_memsz = newLoadFilesz;
            writePhdr64(fd, load);

            interp.p_offset = slotStart;
            interp.p_vaddr = newVaddr;
            interp.p_paddr = newVaddr;
            interp.p_filesz = desiredLen;
            interp.p_memsz = desiredLen;
            writePhdr64(fd, interp);

            fsyncSync(fd);
            return {
                patched: true,
                mode: "relocated",
                interpreter: desired,
            };
        }

        throw new Error(
            `No suitable PT_LOAD tail padding gap found in ${execPath} for PT_INTERP (${desiredBuf.length} bytes)`
        );
    } finally {
        closeSync(fd);
    }
}

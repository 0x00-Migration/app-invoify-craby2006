import {fs} from 'acde:fs';
/** Repeated exports never overwrite an existing download. */
export async function download(blob: Blob, extension: string, number = 'invoice') {
  const safe = number.replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 60) || 'invoice';
  const name = `${safe}-${Date.now()}-${crypto.randomUUID().slice(0,8)}.${extension}`;
  await fs.writeFile('downloads', name, new Uint8Array(await blob.arrayBuffer()), {create:'new'});
  return name;
}

/** Čita ZIP u pregledniku, bez dodatnih biblioteka. */
export async function otpakuj(f: Blob): Promise<File[]> {
  const b = new DataView(await f.arrayBuffer()), t = new TextDecoder(), out: File[] = [];
  let k = b.byteLength - 22;
  while (k >= 0 && b.getUint32(k, true) !== 0x06054b50) k--;
  if (k < 0) throw new Error('Datoteka nije ispravan ZIP.');
  let p = b.getUint32(k + 16, true);
  for (let i = b.getUint16(k + 10, true); i > 0; i--) {
    const nacin = b.getUint16(p + 10, true), vel = b.getUint32(p + 20, true), nl = b.getUint16(p + 28, true), loc = b.getUint32(p + 42, true);
    const naziv = t.decode(new Uint8Array(b.buffer, p + 46, nl)).split('/').pop()!, poc = loc + 30 + b.getUint16(loc + 26, true) + b.getUint16(loc + 28, true), d = new Blob([new Uint8Array(b.buffer, poc, vel)]);
    if (naziv && !naziv.startsWith('.')) out.push(new File([nacin === 8 ? await new Response(d.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : d], naziv, { type: /\.jpe?g$/i.test(naziv) ? 'image/jpeg' : '' }));
    p += 46 + nl + b.getUint16(p + 30, true) + b.getUint16(p + 32, true);
  }
  return out;
}

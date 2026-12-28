// CIDv1, raw codec, sha2-256: the same address IPFS gives a small single-block file.
const A = 'abcdefghijklmnopqrstuvwxyz234567'
export async function cidOf(data: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource))
  const b = new Uint8Array([0x01, 0x55, 0x12, 0x20, ...h])
  let out = 'b', bits = 0, v = 0
  for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += A[(v >>> (bits - 5)) & 31]; bits -= 5 } v &= (1 << bits) - 1 }
  if (bits) out += A[(v << (5 - bits)) & 31]
  return out
}
export const isOurCid = (s: string) => /^bafkrei[a-z2-7]{52}$/.test(s)

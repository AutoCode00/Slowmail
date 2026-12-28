/* ------------------------------------------------------------------
   The one place to change after you deploy.
   Paste your SlowPost mainnet address here (or set VITE_CONTRACT).
------------------------------------------------------------------- */
export const CONTRACT: string = import.meta.env.VITE_CONTRACT ?? ''
/** Your Cloudflare Worker, no trailing slash. */
export const WORKER: string = (import.meta.env.VITE_WORKER ?? '').replace(/\/$/, '')

const testnet = import.meta.env.VITE_NETWORK === 'testnet'
export const CHAIN = testnet
  ? { id: 968, name: 'BOT Chain Testnet', rpc: 'https://rpc.bohr.life', scan: 'https://scan.bohr.life' }
  : { id: 677, name: 'BOT Chain', rpc: 'https://rpc.botchain.ai', scan: 'https://scan.botchain.ai' }
export const RPC: string = import.meta.env.VITE_RPC ?? CHAIN.rpc

export const LIVE = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT) && !!WORKER
export const HAS_CONTRACT = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT)
export const LINKS = {
  bot: 'https://botchain.ai', docs: 'https://dev-docs.botchain.ai/docs/intro', faucet: 'https://faucet.botchain.ai/basic',
  telegram: 'https://t.me/BOTChainNetwork', metamask: 'https://metamask.io/download/',
  contract: `${CHAIN.scan}/address/${CONTRACT}`,
}
export const DAY = 86_400_000
/** Index = the contract's stamp number. */
export const STAMPS = [
  { id: 0, name: 'Swift', days: 1, ink: '#D8456B', note: 'One day. For news.' },
  { id: 1, name: 'Bicycle', days: 3, ink: '#2F7FB5', note: 'Three days. For most letters.' },
  { id: 2, name: 'Snail', days: 7, ink: '#5F8A3A', note: 'Seven days. For the long ones.' },
] as const
export const PAPERS = ['Plain', 'Lined', 'Blueprint', 'Pressed flower', 'Night sky', 'Graph'] as const
export const FREE_LINK_AFTER = 3

// Optional: deploys SlowPost without Remix.
//   PRIVATE_KEY=... npm run deploy -- testnet     then     -- mainnet
// The key is read from the environment once and never written anywhere.
import fs from 'node:fs'
import { ContractFactory, formatEther, JsonRpcProvider, Wallet } from 'ethers'
const nets = {
  testnet: { id: 968n, rpc: 'https://rpc.bohr.life', scan: 'https://scan.bohr.life' },
  mainnet: { id: 677n, rpc: 'https://rpc.botchain.ai', scan: 'https://scan.botchain.ai' },
}
const net = nets[process.argv[2]]
const stop = m => { console.error(m); process.exit(1) }
if (!net) stop('Say which network: npm run deploy -- testnet  (or mainnet)')
if (!process.env.PRIVATE_KEY) stop('Set PRIVATE_KEY for this one command. Never save it in a file here.')
const rpc = new JsonRpcProvider(process.env.RPC ?? net.rpc)
const { chainId } = await rpc.getNetwork()
if (chainId !== net.id) stop(`That RPC answers as chain ${chainId}, not ${net.id}.`)
const me = new Wallet(process.env.PRIVATE_KEY, rpc)
const { abi, bytecode } = JSON.parse(fs.readFileSync(new URL('../contracts/build/SlowPost.json', import.meta.url)))
const f = new ContractFactory(abi, bytecode, me)
const gas = await rpc.estimateGas({ ...(await f.getDeployTransaction()), from: me.address })
const cost = gas * ((await rpc.getFeeData()).gasPrice ?? 0n), has = await rpc.getBalance(me.address)
console.log(`From ${me.address}\nCosts about ${formatEther(cost)} BOT. You have ${formatEther(has)}.`)
if (has < cost) stop('Not enough BOT for gas.')
const c = await f.deploy()
await c.waitForDeployment()
const at = await c.getAddress()
console.log(`SlowPost is at ${at}\n${net.scan}/address/${at}\nPaste the address into src/config.ts.`)

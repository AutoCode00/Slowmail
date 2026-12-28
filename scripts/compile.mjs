// Compiles SlowPost.sol exactly as Remix should: 0.8.28, optimizer 200, evmVersion paris.
import solc from 'solc'; import fs from 'node:fs'
const source = fs.readFileSync(new URL('../contracts/SlowPost.sol', import.meta.url), 'utf8')
const out = JSON.parse(solc.compile(JSON.stringify({
  language: 'Solidity', sources: { 'SlowPost.sol': { content: source } },
  settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } },
})))
for (const e of out.errors ?? []) console.log(e.formattedMessage)
if ((out.errors ?? []).some(e => e.severity === 'error')) process.exit(1)
const c = out.contracts['SlowPost.sol'].SlowPost
fs.mkdirSync('src/lib', { recursive: true }); fs.mkdirSync('contracts/build', { recursive: true })
fs.writeFileSync('contracts/build/SlowPost.json', JSON.stringify({ abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }, null, 1))
fs.writeFileSync('src/lib/abi.json', JSON.stringify(c.abi))
console.log('SlowPost', c.evm.deployedBytecode.object.length / 2, 'bytes')

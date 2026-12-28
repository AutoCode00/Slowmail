// Two people, two wallets, the real contract and the real Worker code, on a local chain.  npm run e2e
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), { execSync, spawn } = require('child_process')
const ganache = require('ganache'), { ethers } = require('ethers')
const DIR = process.env.SHOTS, ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); console.log('ok  ' + m) }
;(async () => {
  const chain = ganache.server({ logging: { quiet: true }, chain: { chainId: 677, networkId: 677, hardfork: 'merge' }, wallet: { totalAccounts: 6, seed: 'slow' } })
  await chain.listen(8545)
  const pv = new ethers.JsonRpcProvider('http://127.0.0.1:8545', 677, { staticNetwork: true, cacheTimeout: -1 }), acc = await pv.send('eth_accounts', [])
  const b = JSON.parse(fs.readFileSync('contracts/build/SlowPost.json')), c = await new ethers.ContractFactory(b.abi, b.bytecode, await pv.getSigner(acc[0])).deploy(); await c.waitForDeployment()
  const at = await c.getAddress()
  execSync('npx esbuild worker/index.ts --bundle --format=cjs --platform=node --outfile=node_modules/.tmp/worker.cjs --log-level=error && npx vite build --outDir node_modules/.tmp/site --logLevel error', { stdio: 'inherit', env: { ...process.env, VITE_CONTRACT: at, VITE_WORKER: 'http://localhost:8787', VITE_RPC: 'http://127.0.0.1:8545' } })
  const kv = new Map(), W = require(process.cwd() + '/node_modules/.tmp/worker.cjs').default
  const env = { STORE: { get: async k => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v), list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) }, ALLOWED_ORIGINS: 'http://localhost:4174', CURATOR: acc[0] }
  const ws = http.createServer(async (q, s) => { let d = ''; for await (const x of q) d += x; const r = await W.fetch(new Request('http://localhost:8787' + q.url, { method: q.method, headers: q.headers.origin ? { Origin: q.headers.origin } : {}, body: q.method === 'POST' ? d : undefined }), env); s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(await r.text()) }).listen(8787)
  const site = http.createServer((q, s) => { const u = q.url.split('?')[0], f = 'node_modules/.tmp/site' + u, x = fs.existsSync(f) && fs.statSync(f).isFile() ? f : 'node_modules/.tmp/site/404.html'; s.setHeader('content-type', { js: 'text/javascript', css: 'text/css', wasm: 'application/wasm', svg: 'image/svg+xml', html: 'text/html' }[x.split('.').pop()] ?? 'application/octet-stream'); s.end(fs.readFileSync(x)) }).listen(4174)
  const br = await chromium.launch()
  const person = async (a, { wobbly = false, network = '0x2a5' } = {}) => {
    const x = await br.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true }), p = await x.newPage(); p.setDefaultTimeout(9000)
    p.on('pageerror', e => console.log('PAGE ERROR', e.message))
    await x.addInitScript(({ a, wobbly, network }) => {
      const real = Date.now, D = Date; const off = () => +(localStorage.getItem('e2e-skip') || 0)
      window.Date = class extends D { constructor(...v) { v.length ? super(...v) : super(real() + off()) } static now() { return real() + off() } }
      let id = 0, net = network; const on = {}; window.__reject = false
      window.ethereum = { isMetaMask: true, on: (e, f) => (on[e] ??= []).push(f), removeListener() {}, request: async ({ method, params }) => {
        if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [a]
        if (method === 'eth_chainId') return net
        if (method === 'wallet_switchEthereumChain') { if (params[0].chainId !== '0x2a5') throw new Error('bad chain'); if (!window.__added) throw { code: 4902 }; net = '0x2a5'; return null }
        if (method === 'wallet_addEthereumChain') { window.__added = params[0]; net = '0x2a5'; return null }
        if ((method === 'eth_sendTransaction' || method === 'personal_sign') && window.__reject) throw { code: 4001, message: 'User rejected' }
        if (method === 'personal_sign' && wobbly) return '0x' + [...crypto.getRandomValues(new Uint8Array(65))].map(x => x.toString(16).padStart(2, '0')).join('')
        const r = await (await fetch('http://127.0.0.1:8545', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: method === 'personal_sign' ? 'eth_sign' : method, params: method === 'personal_sign' ? [params[1], params[0]] : method === 'eth_sendTransaction' ? [{ ...params[0], gas: '0x1e8480' }] : params }) })).json()
        if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.result } }
    }, { a, wobbly, network })
    return p
  }
  const U = 'http://localhost:4174', shot = async (p, n) => DIR && p.screenshot({ path: `${DIR}/e-${n}.png` })
  const card = async (p, nick, ask) => {
    await p.fill('.q input', nick); await p.click('text=Continue')
    await p.locator('.q input').nth(0).fill('rain'); await p.locator('.q input').nth(1).fill('maps'); await p.locator('.q input').nth(2).fill('bread'); await p.click('text=Continue')
    await p.click('.chips >> text=English'); await p.click('text=Continue')
    await p.fill('.q textarea', 'my site foo.com'); await p.waitForSelector('text=leave out links'); ok(await p.locator('button:has-text("Continue")').isDisabled(), `${nick}: a link can't go on a postcard`)
    await p.fill('.q textarea', ask); await p.click('text=Continue'); await p.selectOption('select', 'Iberia'); await p.click('text=Continue')
    ok(await p.locator('button:has-text("Pin it to the rack")').isDisabled(), `${nick}: must tick 18 or older`)
    await p.check('.tick input'); await p.click('button:has-text("Pin it to the rack")')
  }
  try {
    const A = await person(acc[1], { network: '0x1' }), B = await person(acc[2], { wobbly: true })
    const onboardA = async () => {
      await A.goto(U + '/rack'); await A.waitForSelector('text=Pin the first card'); await shot(A, 'empty'); ok(true, 'an empty rack asks for the first card, without a wallet')
      await A.goto(U + '/app'); await A.click('text=Connect MetaMask'); await A.waitForSelector('text=Make my letter key')
      ok(await A.evaluate(() => window.__added?.chainId === '0x2a5'), 'BOT Chain (677) is added and switched to')
      await A.click('text=Make my letter key'); await A.waitForSelector('text=What should they call you?'); ok(true, 'a steady wallet gets its key by signing'); await card(A, 'Ada', 'the clock that runs backwards')
      await A.waitForSelector('text=Yours is the first card up.'); ok(true, 'Ada is on the rack')
    }
    const onboardB = async () => {
      await B.goto(U + '/app'); await B.click('text=Connect MetaMask'); await B.click('text=Make my letter key'); await B.waitForSelector('text=signs differently each time')
      const [dl] = await Promise.all([B.waitForEvent('download'), B.click('text=Save recovery file')]); await dl.saveAs('node_modules/.tmp/recovery.json'); await B.click('text=I have the file'); ok(true, 'a wobbly wallet must save the recovery file first')
      await card(B, 'Ben', 'the seven umbrellas')
    }
    await onboardA(); await onboardB()
    await B.waitForSelector('h3:has-text("Ada")'); await B.click('text=Ask to write'); await B.fill('dialog textarea', 'mail me: ben@example.com'); await B.click('text=Send my request'); await B.waitForSelector('text=This line is public'); ok(true, 'no contact details in the public line')
    await B.fill('dialog textarea', 'My clock runs forwards. Shall we compare?'); await B.click('text=Send my request'); await B.waitForSelector('text=Asked. No rush.')
    await A.goto(U + '/app'); await A.waitForSelector('text=My clock runs forwards'); await A.click('text=Yes, write to me'); await A.waitForSelector('.pals >> text=Ben'); ok(await c.isPenPal(acc[1], acc[2]), 'both agreed: pen pals on-chain')
    await A.click('.pals >> text=Write'); await A.fill('.write textarea', 'See http://x.io'); await A.waitForSelector('text=Save that for letter four'); ok(true, 'links wait for letter four')
    const text = 'Dear Ben,\n\nThe clock lost another hour today. I let it.\n\nAda'
    await A.fill('.write textarea', text); await A.click('.paper-pick button:nth-child(2)'); await A.click('text=Swift'); await A.waitForTimeout(500); await A.click('text=Fold it'); await A.waitForSelector('text=Sealed, for Ben only.')
    await A.evaluate(() => { window.__reject = true }); await A.click('button:has-text("Post it")'); await A.waitForSelector('text=You cancelled in your wallet'); ok((await A.evaluate(() => Object.entries(localStorage).filter(([k]) => k.includes('draft')).map(x => x[1]).join())).includes('another hour'), 'cancelled in the wallet: the draft is kept')
    await A.evaluate(() => { window.__reject = false }); await A.click('text=Post it again'); await A.waitForSelector('.view .map'); await A.waitForTimeout(800); await shot(A, 'posted')
    const l = await c.letters(0); ok(Number(l.arrivesAt - l.sentAt) === 86400, 'posted on-chain with a one-day stamp')
    ok(![...kv.values()].join().includes('another hour') && kv.has('letter:' + l.cid), 'the server only holds the sealed letter')
    await B.goto(U + '/l/0'); await B.waitForSelector('text=Ada wrote to you.'); ok(!(await B.textContent('body')).includes('another hour'), 'Ben can’t read it before arrival day')
    await B.evaluate(() => localStorage.setItem('e2e-skip', 86400000 + 60000)); await B.reload(); await B.waitForSelector('.flap-stage .btn:enabled'); await shot(B, 'arrived'); await B.click('.flap-stage .btn')
    await B.waitForSelector('.letter .body'); ok((await B.textContent('.letter .body')) === text, 'on arrival day it opens, word for word'); await B.waitForTimeout(900); await shot(B, 'open')
    // Curator needs a key to receive reports
    const nacl = require('tweetnacl'), k = nacl.box.keyPair(); await (await c.pin(k.publicKey, 'x')).wait()
    await B.click('text=Report this letter'); await B.click('text=Send it to the curator'); await B.waitForSelector('text=The curator can open this one letter'); ok([...kv.keys()].some(k => k === 'report:0'), 'Ben can report that one letter')
    // New device: the wobbly wallet needs its file
    const B2 = await person(acc[2], { wobbly: true }); await B2.goto(U + '/app'); await B2.click('text=Connect MetaMask'); await B2.waitForSelector('text=Bring your recovery file'); await shot(B2, 'missing')
    await B2.click('text=Sign to bring it back'); await B2.waitForSelector('text=made a different key'); await B2.setInputFiles('input[type=file]', 'node_modules/.tmp/recovery.json'); await B2.waitForSelector('text=Pen pals'); ok(true, 'the recovery file brings the key back on a new device')
    // New device: the steady wallet just signs
    const A2 = await person(acc[1]); await A2.goto(U + '/app'); await A2.click('text=Connect MetaMask'); await A2.click('text=Sign to bring it back'); await A2.waitForSelector('.pals >> text=Ben'); await A2.goto(U + '/l/0'); await A2.waitForSelector('.letter .body'); ok(true, 'a steady wallet signs, and old letters open')
    await B.click('.after >> text=Block'); await shot(B, 'block'); await B.click('dialog >> button:has-text("Block Ada")'); await B.waitForSelector('text=You won’t hear from Ada again'); await B.waitForTimeout(900); await shot(B, 'blocked'); ok(!(await c.isPenPal(acc[1], acc[2])) && await c.blocked(acc[2], acc[1]), 'a block ends it at once')
    await B.goto(U + '/'); await B.waitForSelector('.foot-live:has-text("1 letters posted")', { state: 'attached' }); ok((await B.getAttribute('.foot a.btn.ink', 'href')) === 'https://scan.botchain.ai/address/' + at, 'footer links to the contract and reads it live')
    ok(!(await B.locator('.foot a').evaluateAll(x => x.map(a => a.href).join())).match(/github|x\.com|twitter/), 'no GitHub or X links in the footer')
    console.log('\nAll good.')
  } catch (e) { console.log(e.message); for (const [i, x] of br.contexts().entries()) for (const p of x.pages()) if (DIR) await p.screenshot({ path: `${DIR}/fail${i}.png` }); process.exitCode = 1 }
  await br.close(); ws.close(); site.close(); await chain.close(); process.exit()
})()

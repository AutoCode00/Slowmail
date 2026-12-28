import { beforeEach, describe, expect, it } from 'vitest'
import ganache from 'ganache'
import { BrowserProvider, Contract, ContractFactory, Interface } from 'ethers'
import build from '../contracts/build/SlowPost.json'

const DAY = 86400
let provider: any, eth: BrowserProvider, c: any[], a: string[]
const iface = new Interface(build.abi)
const pk = '0x' + '11'.repeat(32), cid = 'bafkreiabc'

// Runs a tx and returns the custom error name when it reverts.
async function fails(p: () => Promise<any>) {
  try { await (await p()).wait() } catch (e: any) {
    const data = e.data ?? e.info?.error?.data?.result ?? e.info?.error?.data ?? e.error?.data
    const hex = typeof data === 'string' ? data : data?.result
    return e.revert?.name ?? (hex ? iface.parseError(hex)?.name : e.message)
  }
  return 'did not fail'
}
const tx = async (p: Promise<any>) => (await p).wait()
const warp = async (s: number) => { await provider.request({ method: 'evm_increaseTime', params: [s] }); await provider.request({ method: 'evm_mine', params: [] }) }

beforeEach(async () => {
  provider = ganache.provider({ logging: { quiet: true }, chain: { hardfork: 'merge' }, wallet: { totalAccounts: 9 } } as any)
  eth = new BrowserProvider(provider, undefined, { cacheTimeout: -1 } as any)
  a = await provider.request({ method: 'eth_accounts', params: [] })
  const signers = await Promise.all(a.map(x => eth.getSigner(x)))
  const d = await new ContractFactory(build.abi, build.bytecode, signers[0]).deploy()
  await d.waitForDeployment()
  const at = await d.getAddress()
  c = signers.map(s => new Contract(at, build.abi, s))
  for (let i = 0; i < 8; i++) await tx(c[i].pin(pk, cid + i))
})
const befriend = async (x: number, y: number) => { await tx(c[x].ask(a[y], 'hello')); await tx(c[y].accept(a[x])) }

describe('SlowPost', () => {
  it('takes two yeses before a letter can be posted', async () => {
    expect(await fails(() => c[1].post(a[2], cid, 0))).toBe('NotPenPals')
    await tx(c[1].ask(a[2], 'I like boats'))
    expect(await fails(() => c[1].post(a[2], cid, 0))).toBe('NotPenPals')
    expect(await fails(() => c[1].accept(a[2]))).toBe('NothingToAccept')
    expect(await fails(() => c[3].accept(a[1]))).toBe('NothingToAccept')
    const [p] = await c[2].peopleOf(a[2])
    expect([p.who.toLowerCase(), p.state, p.line]).toEqual([a[1], 2n, 'I like boats'])
    expect((await c[1].peopleOf(a[1]))[0].state).toBe(1n)
    await tx(c[2].accept(a[1]))
    expect(await c[0].isPenPal(a[1], a[2])).toBe(true)
    expect(await c[0].isPenPal(a[2], a[1])).toBe(true)
    expect(await c[0].openAsks(a[1])).toBe(0n)
    await tx(c[2].post(a[1], cid, 0))
  })

  it('stamps take 1, 3 and 7 days', async () => {
    await befriend(1, 2)
    for (const [stamp, days] of [[0, 1], [1, 3], [2, 7]]) {
      await tx(c[1].post(a[2], cid, stamp))
      const l = await c[0].letters(stamp)
      expect(Number(l.arrivesAt - l.sentAt)).toBe(days * DAY)
    }
    expect(await fails(() => c[1].post(a[2], cid, 3))).toBe('BadLetter')
    expect(await fails(() => c[1].post(a[2], '', 0))).toBe('BadLetter')
    expect([...(await c[0].stats())]).toEqual([3n, 3n, 1n, 8n])
    await warp(DAY + 5); expect((await c[0].stats()).onTheWay).toBe(2n)
    await warp(3 * DAY); expect((await c[0].stats()).onTheWay).toBe(1n)
    await warp(4 * DAY); expect((await c[0].stats()).onTheWay).toBe(0n)
    expect(await c[0].lettersOf(a[2])).toEqual([0n, 1n, 2n])
    expect((await c[0].getLetters([2, 0])).length).toBe(2)
  })

  it('allows five open asks, frees them on withdraw and after 14 days', async () => {
    for (let i = 2; i < 7; i++) await tx(c[1].ask(a[i], 'hi'))
    expect(await fails(() => c[1].ask(a[7], 'hi'))).toBe('TooManyAsks')
    expect(await fails(() => c[1].ask(a[2], 'hi'))).toBe('AlreadyAsked')
    await tx(c[1].withdraw(a[2]))
    await tx(c[1].ask(a[7], 'hi'))
    await warp(14 * DAY + 1)
    expect(await fails(() => c[7].accept(a[1]))).toBe('NothingToAccept')
    expect((await c[1].peopleOf(a[1])).every((p: any) => p.state === 0n)).toBe(true)
    await tx(c[1].ask(a[7], 'again'))
    expect(await c[1].openAsks(a[1])).toBe(1n)
  })

  it('treats two asks as a yes, but not when the first has faded', async () => {
    await tx(c[1].ask(a[2], 'hi')); await tx(c[2].ask(a[1], 'hi you'))
    expect(await c[0].isPenPal(a[1], a[2])).toBe(true)
    expect(await fails(() => c[1].ask(a[2], 'hi'))).toBe('AlreadyPenPals')
    await tx(c[3].ask(a[4], 'hi')); await warp(15 * DAY); await tx(c[4].ask(a[3], 'late hi'))
    expect(await c[0].isPenPal(a[3], a[4])).toBe(false)
    expect([await c[0].openAsks(a[3]), await c[0].openAsks(a[4])]).toEqual([0n, 1n])
    await tx(c[3].accept(a[4]))
    expect(await c[0].isPenPal(a[3], a[4])).toBe(true)
  })

  it('blocks at once, both ways, with no event', async () => {
    await befriend(1, 2)
    const r = await tx(c[2].blockUser(a[1]))
    expect(r.logs.length).toBe(0)
    expect(await fails(() => c[1].post(a[2], cid, 0))).toBe('NotPenPals')
    expect(await fails(() => c[2].post(a[1], cid, 0))).toBe('NotPenPals')
    expect(await fails(() => c[1].ask(a[2], 'please'))).toBe('NotAllowed')
    expect(await c[0].penPals()).toBe(0n)
    await tx(c[2].blockUser(a[1])); expect(await c[0].penPals()).toBe(0n)
    await tx(c[3].ask(a[4], 'hi')); await tx(c[4].blockUser(a[3]))
    expect(await c[0].openAsks(a[3])).toBe(0n)
    await tx(c[2].unblockUser(a[1]))
    expect(await c[0].isPenPal(a[1], a[2])).toBe(false)
    await tx(c[1].ask(a[2], 'hello again'))
  })

  it('lets only the curator remove a card, and it stays removed', async () => {
    expect(await fails(() => c[1].delist(a[2]))).toBe('NotCurator')
    await tx(c[0].delist(a[2]))
    expect(await fails(() => c[2].pin(pk, cid))).toBe('Removed')
    expect(await fails(() => c[1].ask(a[2], 'hi'))).toBe('NoCard')
    expect((await c[0].rack(0, 50)).who.length).toBe(7)
    await tx(c[0].restore(a[2])); await tx(c[2].pin(pk, cid))
    const r = await c[0].rack(0, 3)
    expect([r.who.length, r.total, r.who[0].toLowerCase()]).toEqual([3, 8n, a[7]])
    expect((await c[0].rack(6, 50)).who.length).toBe(2)
    expect((await c[0].rack(60, 50)).who.length).toBe(0)
  })

  it('checks cards, lines and self-asks', async () => {
    expect(await fails(() => c[8].pin('0x' + '00'.repeat(32), cid))).toBe('BadCard')
    expect(await fails(() => c[8].pin(pk, 'x'.repeat(101)))).toBe('BadCard')
    expect(await fails(() => c[8].ask(a[1], 'hi'))).toBe('NoCard')
    expect(await fails(() => c[1].ask(a[1], 'hi'))).toBe('NotAllowed')
    expect(await fails(() => c[1].ask(a[2], 'x'.repeat(141)))).toBe('BadLine')
    await tx(c[2].unpin()); expect(await fails(() => c[1].ask(a[2], 'hi'))).toBe('NoCard')
  })
})

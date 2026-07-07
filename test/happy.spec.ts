import { describe, expect, it } from 'vitest'
import type { Address, Hex } from 'viem'

import { reconcile, type CandidateRow, type Decryptor, type Gate } from '../src/core/reconcile'
import { checkIsParty } from '../src/core/state'
import { toTransferView } from '../src/core/format'


const indexer = '0x1111111111111111111111111111111111111111' as Address
const alice = '0x2222222222222222222222222222222222222222' as Address
const token = '0x3333333333333333333333333333333333333333' as Address
const handle = `0x${'ab'.repeat(32)}` as Hex

const partyGate: Gate = {
  resolvePath: async (row) => (checkIsParty({ indexer, from: row.from, to: row.to }) ? { ...row, path: 'party', delegator: indexer } : null),
}

const stubDecryptor = (value: bigint): Decryptor => ({
  decryptBatch: async (rows) => rows.map((row) => ({ id: row.id, value })),
})

describe('happy path: party transfer decrypts and surfaces cleartext', () => {
  it('turns a pending transfer into cleartext in the API view', async () => {
    const candidate: CandidateRow = { id: 'evt-1', handle, contractAddress: token, from: alice, to: indexer }

    const { outcomes, entitledOwners } = await reconcile({ rows: [ candidate ], gate: partyGate, decryptor: stubDecryptor(1000n) })

    expect(outcomes).toEqual([ { id: 'evt-1', state: 'decrypted', cleartext: 1000n } ])
    expect(entitledOwners.map((address: Address) => address.toLowerCase())).toContain(indexer.toLowerCase())

    const outcome = outcomes[0]!
    const view = toTransferView({
      perspective: indexer,
      transfer: { txHash: `0x${'dd'.repeat(32)}`, blockNumber: 10n, logIndex: 0, kind: 'transfer', from: alice, to: indexer },
      decryption: { cleartext: outcome.cleartext ?? null, state: outcome.state },
    })

    expect(view.amount).toBe('1000')
    expect(view.state).toBe('decrypted')
    expect(view.direction).toBe('in')
    expect(view.counterparty.toLowerCase()).toBe(alice.toLowerCase())
  })
})

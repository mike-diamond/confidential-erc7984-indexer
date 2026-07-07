import { describe, expect, it } from 'vitest'
import type { Address, Hex } from 'viem'

import { reconcile, type CandidateRow, type Decryptor, type Gate } from '../src/core/reconcile'
import { toTransferView } from '../src/core/format'


const alice = '0x2222222222222222222222222222222222222222' as Address
const bob = '0x4444444444444444444444444444444444444444' as Address
const token = '0x3333333333333333333333333333333333333333' as Address
const handle = `0x${'cd'.repeat(32)}` as Hex

const noRightsGate: Gate = { resolvePath: async () => null }

describe('negative path: no-rights amount is surfaced, never dropped', () => {
  it('keeps the row as noRights with a null amount and skips the relayer', async () => {
    const candidate: CandidateRow = { id: 'evt-2', handle, contractAddress: token, from: alice, to: bob }

    let relayerRows = 0
    const spyDecryptor: Decryptor = {
      decryptBatch: async (rows) => {
        relayerRows += rows.length
        return []
      },
    }

    const { outcomes, entitledOwners } = await reconcile({ rows: [ candidate ], gate: noRightsGate, decryptor: spyDecryptor })

    expect(outcomes).toEqual([ { id: 'evt-2', state: 'noRights', errorCode: 'noRights' } ])
    expect(relayerRows).toBe(0)
    expect(entitledOwners).toEqual([])

    const outcome = outcomes[0]!
    const view = toTransferView({
      perspective: bob,
      transfer: { txHash: `0x${'ee'.repeat(32)}`, blockNumber: 11n, logIndex: 1, kind: 'transfer', from: alice, to: bob },
      decryption: { cleartext: null, state: outcome.state },
    })

    expect(view.amount).toBeNull()
    expect(view.state).toBe('noRights')
    expect(view.direction).toBe('in')
  })
})

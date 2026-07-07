import type { ZamaSDK } from '@zama-fhe/sdk'

import type { Decryptor, DecryptResultItem, ResolvedRow } from '../core/reconcile'
import type { IndexerContext } from './sdk'
import { normalizeError } from './errors'


const coerceAmount = (value: unknown): bigint | undefined => (typeof value === 'bigint' ? value : undefined)

const decryptParty = async (sdk: ZamaSDK, row: ResolvedRow): Promise<DecryptResultItem> => {
  try {
    const result = await sdk.decryption.decryptValues([ { encryptedValue: row.handle, contractAddress: row.contractAddress } ])
    const value = coerceAmount(result[row.handle])

    if (value === undefined) {
      return { id: row.id, error: { code: 'failed', message: 'relayer returned no value for handle' } }
    }

    return { id: row.id, value }
  }
  catch (error) {
    return { id: row.id, error: normalizeError(error) }
  }
}

const decryptDelegatedGroup = async (sdk: ZamaSDK, group: ResolvedRow[]): Promise<DecryptResultItem[]> => {
  const delegator = group[0]!.delegator
  const encryptedInputs = group.map((row) => ({ encryptedValue: row.handle, contractAddress: row.contractAddress }))
  const idByHandle = new Map(group.map((row) => [ row.handle.toLowerCase(), row.id ]))

  try {
    const result = await sdk.decryption.delegatedBatchDecryptValues({ encryptedInputs, delegatorAddress: delegator })

    return result.items.map((item): DecryptResultItem => {
      const id = idByHandle.get(item.encryptedValue.toLowerCase()) ?? item.encryptedValue
      const value = coerceAmount(item.value)

      if (value !== undefined) {
        return { id, value }
      }

      return { id, error: normalizeError(item.error) }
    })
  }
  catch (error) {
    const normalized = normalizeError(error)

    return group.map((row) => ({ id: row.id, error: normalized }))
  }
}

const decryptDelegatedGroups = async (sdk: ZamaSDK, rows: ResolvedRow[]): Promise<DecryptResultItem[]> => {
  const byDelegator = new Map<string, ResolvedRow[]>()
  for (const row of rows) {
    const key = row.delegator.toLowerCase()
    const group = byDelegator.get(key) ?? []
    group.push(row)
    byDelegator.set(key, group)
  }

  const groups = await Promise.all(
    [ ...byDelegator.values() ].map((group) => decryptDelegatedGroup(sdk, group))
  )

  return groups.flat()
}

export const createDecryptor = ({ sdk }: IndexerContext): Decryptor => ({
  decryptBatch: async (rows: ResolvedRow[]): Promise<DecryptResultItem[]> => {
    const party = rows.filter((row) => row.path === 'party')
    const delegated = rows.filter((row) => row.path === 'delegated')

    const partyResults = await Promise.all(party.map((row) => decryptParty(sdk, row)))
    const delegatedResults = await decryptDelegatedGroups(sdk, delegated)

    return [ ...partyResults, ...delegatedResults ]
  },
})

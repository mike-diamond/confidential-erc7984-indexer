import type { Address } from 'viem'

import { stateForError, type DecryptionState } from '../core/state'
import type { IndexerContext } from './sdk'
import { normalizeError } from './errors'


export type BalanceUpdate = { address: Address, cleartext: bigint | null, state: DecryptionState }

export const createBalanceReader = ({ sdk, indexer }: IndexerContext, tokenAddress: Address) => {
  const token = sdk.createToken(tokenAddress)

  const readOne = async (owner: Address): Promise<BalanceUpdate> => {
    const isSelf = owner.toLowerCase() === indexer.toLowerCase()

    try {
      const value = isSelf ? await token.balanceOf(owner) : await token.decryptBalanceAs({ delegatorAddress: owner })

      return { address: owner, cleartext: value, state: 'decrypted' }
    }
    catch (error) {
      const { code } = normalizeError(error)

      return { address: owner, cleartext: null, state: stateForError(code) }
    }
  }

  return {
    refresh: (owners: Address[]): Promise<BalanceUpdate[]> => Promise.all(owners.map(readOne)),
  }
}

import type { Address } from 'viem'


export type DecryptionState =
  | 'pending'
  | 'noRights'
  | 'decrypted'
  | 'disclosed'
  | 'retrying'
  | 'failed'

export type DecryptPath = 'party' | 'delegated'

export type DecryptErrorCode = 'noRights' | 'notPropagated' | 'rateLimited' | 'failed'

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

export const deriveKind = (from: Address, to: Address): 'transfer' | 'shield' | 'unshield' => {
  const isMint = from.toLowerCase() === ZERO_ADDRESS
  const isBurn = to.toLowerCase() === ZERO_ADDRESS

  if (isMint) {
    return 'shield'
  }
  if (isBurn) {
    return 'unshield'
  }

  return 'transfer'
}

export const checkIsParty = ({ indexer, from, to }: { indexer: Address, from: Address, to: Address }): boolean => {
  const holder = indexer.toLowerCase()

  return from.toLowerCase() === holder || to.toLowerCase() === holder
}

export const stateForError = (code: DecryptErrorCode): DecryptionState => {
  if (code === 'noRights') {
    return 'noRights'
  }
  if (code === 'notPropagated' || code === 'rateLimited') {
    return 'retrying'
  }

  return 'failed'
}

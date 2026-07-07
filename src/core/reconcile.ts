import type { Address, Hex } from 'viem'

import { stateForError, type DecryptErrorCode, type DecryptionState, type DecryptPath } from './state'


export type CandidateRow = {
  id: string
  handle: Hex
  contractAddress: Address
  from: Address
  to: Address
}

export type ResolvedRow = CandidateRow & {
  path: DecryptPath
  delegator: Address
}

export type DecryptResultItem = {
  id: string
  value?: bigint
  error?: { code: DecryptErrorCode, message: string }
}

export type Gate = {
  resolvePath: (row: CandidateRow) => Promise<ResolvedRow | null>
}

export type Decryptor = {
  decryptBatch: (rows: ResolvedRow[]) => Promise<DecryptResultItem[]>
}

export type ReconcileOutcome = {
  id: string
  state: DecryptionState
  cleartext?: bigint
  errorCode?: DecryptErrorCode
}

export type ReconcileResult = {
  outcomes: ReconcileOutcome[]
  entitledOwners: Address[]
}

type ReconcileInput = {
  rows: CandidateRow[]
  gate: Gate
  decryptor: Decryptor
}

export const reconcile = async ({ rows, gate, decryptor }: ReconcileInput): Promise<ReconcileResult> => {
  if (rows.length === 0) {
    return { outcomes: [], entitledOwners: [] }
  }

  const resolved: ResolvedRow[] = []
  const outcomes: ReconcileOutcome[] = []

  const paths = await Promise.all(rows.map((row) => gate.resolvePath(row)))
  rows.forEach((row, index) => {
    const path = paths[index]

    if (path === null || path === undefined) {
      outcomes.push({ id: row.id, state: 'noRights', errorCode: 'noRights' })
    }
    else {
      resolved.push(path)
    }
  })

  const items = await decryptor.decryptBatch(resolved)
  const byId = new Map(items.map((item) => [ item.id, item ]))

  for (const row of resolved) {
    const item = byId.get(row.id)

    if (item === undefined) {
      outcomes.push({ id: row.id, state: 'retrying', errorCode: 'notPropagated' })
    }
    else if (item.value !== undefined) {
      outcomes.push({ id: row.id, state: 'decrypted', cleartext: item.value })
    }
    else {
      const error = item.error ?? { code: 'failed' as DecryptErrorCode, message: 'unknown decrypt failure' }
      outcomes.push({ id: row.id, state: stateForError(error.code), errorCode: error.code })
    }
  }

  const entitledOwners = [ ...new Set(resolved.map((row) => row.delegator.toLowerCase())) ].map((address) => address as Address)

  return { outcomes, entitledOwners }
}

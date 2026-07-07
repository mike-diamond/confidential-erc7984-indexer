import { checkIsParty } from '../core/state'
import type { CandidateRow, Gate, ResolvedRow } from '../core/reconcile'
import type { IndexerContext } from './sdk'


export const createGate = ({ sdk, indexer }: IndexerContext): Gate => ({
  resolvePath: async (row: CandidateRow): Promise<ResolvedRow | null> => {
    if (checkIsParty({ indexer, from: row.from, to: row.to })) {
      return { ...row, path: 'party', delegator: indexer }
    }

    for (const delegator of [ row.from, row.to ]) {
      const active = await sdk.delegations
        .isActive({ contractAddress: row.contractAddress, delegatorAddress: delegator, delegateAddress: indexer })
        .catch(() => false)

      if (active) {
        return { ...row, path: 'delegated', delegator }
      }
    }

    return null
  },
})

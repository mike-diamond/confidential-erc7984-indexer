import { db, publicClients } from 'ponder:api'
import { amountDecryption, indexerStatus } from 'ponder:schema'
import { count, eq } from 'ponder'


export const fetchChainHead = async (): Promise<bigint | null> => {
  try {
    return await publicClients.sepolia.getBlockNumber()
  }
  catch {
    return null
  }
}

export const fetchStatus = async (): Promise<{ block: bigint | null, decryptionHealthy: boolean | null }> => {
  const rows = await db
    .select({ block: indexerStatus.lastProcessedBlock, decryptionHealthy: indexerStatus.decryptionHealthy })
    .from(indexerStatus)
    .where(eq(indexerStatus.id, 'singleton'))
    .limit(1)

  return { block: rows[0]?.block ?? null, decryptionHealthy: rows[0]?.decryptionHealthy ?? null }
}

export const fetchCounts = async (): Promise<{ transfers: number, decrypted: number, pending: number, noRights: number }> => {
  const byState = await db
    .select({ state: amountDecryption.state, total: count() })
    .from(amountDecryption)
    .groupBy(amountDecryption.state)

  const lookup = new Map(byState.map((row) => [ row.state, row.total ]))
  const decrypted = (lookup.get('decrypted') ?? 0) + (lookup.get('disclosed') ?? 0)

  return {
    transfers: [ ...lookup.values() ].reduce((sum, value) => sum + value, 0),
    decrypted,
    pending: (lookup.get('pending') ?? 0) + (lookup.get('retrying') ?? 0),
    noRights: lookup.get('noRights') ?? 0,
  }
}

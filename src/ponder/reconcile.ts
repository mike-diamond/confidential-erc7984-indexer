import { ponder } from 'ponder:registry'
import { amountDecryption, balanceSnapshot, indexerStatus, transferEvent } from 'ponder:schema'
import { asc, eq, inArray } from 'ponder'
import type { Address } from 'viem'

import { reconcile, type CandidateRow, type Decryptor, type Gate } from '../core/reconcile'
import { createBalanceReader, createDecryptor, createGate, createSdk, type IndexerContext } from '../decrypt'


const BATCH_LIMIT = Number(process.env.RECONCILE_BATCH ?? 25)
const RETRIABLE_STATES = [ 'pending', 'retrying', 'noRights' ]

const tokenAddress = (process.env.TOKEN_ADDRESS ?? '0x0000000000000000000000000000000000000000') as Address

type Runtime = { gate: Gate, decryptor: Decryptor, balanceReader: ReturnType<typeof createBalanceReader> }

let runtime: Runtime | null = null
let initFailed = false

const getRuntime = (): Runtime | null => {
  if (runtime !== null) {
    return runtime
  }
  if (initFailed) {
    return null
  }

  try {
    const context: IndexerContext = createSdk()
    runtime = {
      gate: createGate(context),
      decryptor: createDecryptor(context),
      balanceReader: createBalanceReader(context, tokenAddress),
    }

    return runtime
  }
  catch (error) {
    initFailed = true
    console.error('[reconcile] SDK not configured - decryption disabled, indexing continues:', (error as Error).message)

    return null
  }
}

ponder.on('Reconcile:block', async ({ event, context }) => {
  const active = getRuntime()

  await context.db
    .insert(indexerStatus)
    .values({ id: 'singleton', lastProcessedBlock: event.block.number, decryptionHealthy: active !== null })
    .onConflictDoUpdate({ lastProcessedBlock: event.block.number, decryptionHealthy: active !== null })

  if (active === null) {
    return
  }

  const rows = await context.db.sql
    .select({
      id: amountDecryption.id,
      handle: amountDecryption.handle,
      contractAddress: amountDecryption.contractAddress,
      from: transferEvent.from,
      to: transferEvent.to,
    })
    .from(amountDecryption)
    .innerJoin(transferEvent, eq(amountDecryption.id, transferEvent.id))
    .where(inArray(amountDecryption.state, RETRIABLE_STATES))
    .orderBy(asc(amountDecryption.updatedAtBlock))
    .limit(BATCH_LIMIT)

  if (rows.length === 0) {
    return
  }

  const candidates: CandidateRow[] = rows.map((row) => ({
    id: row.id,
    handle: row.handle as `0x${string}`,
    contractAddress: row.contractAddress as Address,
    from: row.from as Address,
    to: row.to as Address,
  }))

  const { outcomes, entitledOwners } = await reconcile({ rows: candidates, gate: active.gate, decryptor: active.decryptor })

  for (const outcome of outcomes) {
    await context.db.update(amountDecryption, { id: outcome.id }).set({
      state: outcome.state,
      cleartext: outcome.cleartext ?? null,
      lastErrorCode: outcome.errorCode ?? null,
      updatedAtBlock: event.block.number,
    })
  }

  if (entitledOwners.length > 0) {
    const balances = await active.balanceReader.refresh(entitledOwners)
    for (const balance of balances) {
      await context.db
        .insert(balanceSnapshot)
        .values({ address: balance.address, cleartext: balance.cleartext, state: balance.state, asOfBlock: event.block.number })
        .onConflictDoUpdate({ cleartext: balance.cleartext, state: balance.state, asOfBlock: event.block.number })
    }
  }
})

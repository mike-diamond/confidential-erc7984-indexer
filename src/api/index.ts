import { db } from 'ponder:api'
import { amountDecryption, balanceSnapshot, transferEvent } from 'ponder:schema'
import { and, desc, eq, lt, or } from 'ponder'
import { Hono } from 'hono'

import { toBalanceView, toHealthView, toTransferView } from '../core/format'
import type { DecryptionState } from '../core/state'
import { fetchChainHead, fetchCounts, fetchStatus } from './queries'
import { decryptionLabel, parseAddress, parseCursor, parseLimit } from './params'


const app = new Hono()

const STALE_THRESHOLD_BLOCKS = BigInt(Number(process.env.RECONCILE_BLOCK_INTERVAL ?? 5) * 2)

app.get('/v1/health', async (context) => {
  const [ head, status, counts ] = await Promise.all([
    fetchChainHead(),
    fetchStatus(),
    fetchCounts(),
  ])

  const view = toHealthView({ indexedBlock: status.block, latestBlock: head, staleThresholdBlocks: STALE_THRESHOLD_BLOCKS, counts })

  return context.json({
    ...view,
    decryption: decryptionLabel(status.decryptionHealthy),
    note: 'During initial backfill Ponder returns 503 on GET /ready; GET /status and /metrics expose per-chain detail.',
  })
})

app.get('/v1/addresses/:address/balance', async (context) => {
  const address = parseAddress(context.req.param('address'))
  if (address === null) {
    return context.json({ error: 'invalid_address' }, 400)
  }

  const rows = await db
    .select({ cleartext: balanceSnapshot.cleartext, state: balanceSnapshot.state, asOfBlock: balanceSnapshot.asOfBlock })
    .from(balanceSnapshot)
    .where(eq(balanceSnapshot.address, address))
    .limit(1)

  const snapshot = rows[0]
  const view = toBalanceView(address, snapshot === undefined ? undefined : { ...snapshot, state: snapshot.state as DecryptionState })

  return context.json(view)
})

app.get('/v1/addresses/:address/transfers', async (context) => {
  const address = parseAddress(context.req.param('address'))
  if (address === null) {
    return context.json({ error: 'invalid_address' }, 400)
  }

  const limit = parseLimit(context.req.query('limit'))
  const cursor = parseCursor(context.req.query('cursor'))
  if (cursor === false) {
    return context.json({ error: 'invalid_cursor' }, 400)
  }

  const involvesAddress = or(eq(transferEvent.from, address), eq(transferEvent.to, address))
  const beforeCursor = cursor === null
    ? undefined
    : or(
      lt(transferEvent.blockNumber, cursor.blockNumber),
      and(eq(transferEvent.blockNumber, cursor.blockNumber), lt(transferEvent.logIndex, cursor.logIndex))
    )

  const rows = await db
    .select({
      txHash: transferEvent.txHash,
      blockNumber: transferEvent.blockNumber,
      logIndex: transferEvent.logIndex,
      kind: transferEvent.kind,
      from: transferEvent.from,
      to: transferEvent.to,
      cleartext: amountDecryption.cleartext,
      state: amountDecryption.state,
    })
    .from(transferEvent)
    .leftJoin(amountDecryption, eq(transferEvent.id, amountDecryption.id))
    .where(and(involvesAddress, beforeCursor))
    .orderBy(desc(transferEvent.blockNumber), desc(transferEvent.logIndex))
    .limit(limit + 1)

  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page.at(-1)
  const nextCursor = hasMore && last !== undefined ? `${last.blockNumber}-${last.logIndex}` : null

  const items = page.map(({ txHash, blockNumber, logIndex, kind, from, to, cleartext, state }) => toTransferView({
    perspective: address,
    transfer: { txHash, blockNumber, logIndex, kind, from, to },
    decryption: state === null ? undefined : { cleartext, state: state as DecryptionState },
  }))

  return context.json({ items, nextCursor })
})

export default app

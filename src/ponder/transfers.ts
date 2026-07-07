import { ponder } from 'ponder:registry'
import { amountDecryption, transferEvent } from 'ponder:schema'
import { eq } from 'ponder'

import { deriveKind } from '../core/state'


ponder.on('ConfidentialToken:ConfidentialTransfer', async ({ event, context }) => {
  const { from, to, amount } = event.args

  await context.db.insert(transferEvent).values({
    id: event.id,
    blockNumber: event.block.number,
    logIndex: event.log.logIndex,
    txHash: event.transaction.hash,
    kind: deriveKind(from, to),
    from,
    to,
    amountHandle: amount,
  })

  await context.db
    .insert(amountDecryption)
    .values({
      id: event.id,
      handle: amount,
      contractAddress: event.log.address,
      cleartext: null,
      state: 'pending',
      lastErrorCode: null,
      updatedAtBlock: event.block.number,
    })
    .onConflictDoNothing()
})

ponder.on('ConfidentialToken:AmountDisclosed', async ({ event, context }) => {
  await context.db.sql
    .update(amountDecryption)
    .set({ cleartext: event.args.amount, state: 'disclosed', updatedAtBlock: event.block.number })
    .where(eq(amountDecryption.handle, event.args.encryptedAmount))
})

ponder.on('ConfidentialToken:UnwrapFinalized', async ({ event, context }) => {
  await context.db.sql
    .update(amountDecryption)
    .set({ cleartext: event.args.cleartextAmount, state: 'disclosed', updatedAtBlock: event.block.number })
    .where(eq(amountDecryption.handle, event.args.encryptedAmount))
})

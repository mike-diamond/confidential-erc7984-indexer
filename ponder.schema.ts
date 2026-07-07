import { index, onchainTable } from 'ponder'


export const transferEvent = onchainTable(
  'transfer_event',
  (column) => ({
    id: column.text().primaryKey(),
    blockNumber: column.bigint().notNull(),
    logIndex: column.integer().notNull(),
    txHash: column.hex().notNull(),
    kind: column.text().notNull(),
    from: column.hex().notNull(),
    to: column.hex().notNull(),
    amountHandle: column.hex().notNull(),
  }),
  (table) => ({
    fromIdx: index().on(table.from),
    toIdx: index().on(table.to),
    blockIdx: index().on(table.blockNumber),
  })
)

export const amountDecryption = onchainTable(
  'amount_decryption',
  (column) => ({
    id: column.text().primaryKey(),
    handle: column.hex().notNull(),
    contractAddress: column.hex().notNull(),
    cleartext: column.bigint(),
    state: column.text().notNull(),
    lastErrorCode: column.text(),
    updatedAtBlock: column.bigint().notNull(),
  }),
  (table) => ({
    stateIdx: index().on(table.state),
    handleIdx: index().on(table.handle),
  })
)

export const balanceSnapshot = onchainTable('balance_snapshot', (column) => ({
  address: column.hex().primaryKey(),
  cleartext: column.bigint(),
  state: column.text().notNull(),
  asOfBlock: column.bigint().notNull(),
}))

export const indexerStatus = onchainTable('indexer_status', (column) => ({
  id: column.text().primaryKey(),
  lastProcessedBlock: column.bigint().notNull(),
  decryptionHealthy: column.boolean().notNull(),
}))

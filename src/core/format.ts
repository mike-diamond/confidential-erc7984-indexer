import { getAddress, type Address } from 'viem'

import type { DecryptionState } from './state'


export type TransferView = {
  txHash: string
  blockNumber: string
  logIndex: number
  kind: string
  direction: 'in' | 'out' | 'self'
  counterparty: Address
  amount: string | null
  state: DecryptionState
}

export type BalanceView = {
  address: Address
  balance: string | null
  state: DecryptionState
  asOfBlock: string | null
}

type TransferRow = {
  txHash: string
  blockNumber: bigint
  logIndex: number
  kind: string
  from: Address
  to: Address
}

type DecryptionRow = {
  cleartext: bigint | null
  state: DecryptionState
}

const directionFor = ({ perspective, from, to }: { perspective: Address, from: Address, to: Address }): 'in' | 'out' | 'self' => {
  const holder = perspective.toLowerCase()
  const isOut = from.toLowerCase() === holder
  const isIn = to.toLowerCase() === holder

  if (isOut && isIn) {
    return 'self'
  }
  if (isOut) {
    return 'out'
  }

  return isIn ? 'in' : 'self'
}

type TransferViewInput = {
  perspective: Address
  transfer: TransferRow
  decryption: DecryptionRow | undefined
}

export const toTransferView = ({ perspective, transfer, decryption }: TransferViewInput): TransferView => {
  const { txHash, blockNumber, logIndex, kind, from, to } = transfer
  const direction = directionFor({ perspective, from, to })
  const counterparty = direction === 'out' ? to : from
  const cleartext = decryption?.cleartext ?? null
  const state = decryption?.state ?? 'pending'

  return {
    txHash,
    blockNumber: blockNumber.toString(),
    logIndex,
    kind,
    direction,
    counterparty: getAddress(counterparty),
    amount: cleartext === null ? null : cleartext.toString(),
    state,
  }
}

type BalanceRow = {
  cleartext: bigint | null
  state: DecryptionState
  asOfBlock: bigint
}

export const toBalanceView = (address: Address, snapshot: BalanceRow | undefined): BalanceView => {
  if (snapshot === undefined) {
    return { address: getAddress(address), balance: null, state: 'pending', asOfBlock: null }
  }

  const { cleartext, state, asOfBlock } = snapshot

  return {
    address: getAddress(address),
    balance: cleartext === null ? null : cleartext.toString(),
    state,
    asOfBlock: asOfBlock.toString(),
  }
}

export type HealthView = {
  status: 'ok' | 'syncing'
  indexedBlock: string | null
  latestBlock: string | null
  lagBlocks: string | null
  transfers: number
  decrypted: number
  pending: number
  noRights: number
}

type HealthInputs = {
  indexedBlock: bigint | null
  latestBlock: bigint | null
  staleThresholdBlocks: bigint
  counts: { transfers: number, decrypted: number, pending: number, noRights: number }
}

export const toHealthView = ({ indexedBlock, latestBlock, staleThresholdBlocks, counts }: HealthInputs): HealthView => {
  const hasBlocks = indexedBlock !== null && latestBlock !== null
  const lag = hasBlocks ? latestBlock - indexedBlock : null
  const status = lag !== null && lag <= staleThresholdBlocks ? 'ok' : 'syncing'
  const { transfers, decrypted, pending, noRights } = counts

  return {
    status,
    indexedBlock: indexedBlock === null ? null : indexedBlock.toString(),
    latestBlock: latestBlock === null ? null : latestBlock.toString(),
    lagBlocks: lag === null ? null : lag.toString(),
    transfers,
    decrypted,
    pending,
    noRights,
  }
}

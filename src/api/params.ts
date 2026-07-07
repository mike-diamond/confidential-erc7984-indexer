import { getAddress, isAddress, type Address } from 'viem'


export const DEFAULT_LIMIT = 25
export const MAX_LIMIT = 100

export const decryptionLabel = (healthy: boolean | null): 'ok' | 'disabled' | 'unknown' => {
  if (healthy === null) {
    return 'unknown'
  }

  return healthy ? 'ok' : 'disabled'
}

export const parseAddress = (value: string): Address | null => (isAddress(value) ? getAddress(value) : null)

export const parseLimit = (value: string | undefined): number => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return DEFAULT_LIMIT
  }

  return Math.min(parsed, MAX_LIMIT)
}

export const parseCursor = (value: string | undefined): { blockNumber: bigint, logIndex: number } | null | false => {
  if (value === undefined) {
    return null
  }

  const [ blockPart, logPart ] = value.split('-')
  if (blockPart === undefined || logPart === undefined || !/^\d+$/.test(blockPart) || !/^\d+$/.test(logPart)) {
    return false
  }

  return { blockNumber: BigInt(blockPart), logIndex: Number(logPart) }
}

import type { DecryptErrorCode } from '../core/state'


export const normalizeError = (error: unknown): { code: DecryptErrorCode, message: string } => {
  const { name, code, statusCode, message } = (error ?? {}) as { name?: string, code?: string, statusCode?: number, message?: string }
  const resolvedMessage = message ?? String(error)

  const isNotPropagated = name === 'DelegationNotPropagatedError' || code === 'DELEGATION_NOT_PROPAGATED'
  const isRateLimited = statusCode === 429 || code === 'RPC_RATE_LIMITED'
  const isNotEntitled = name === 'NotEntitledError' || code === 'NOT_ENTITLED'

  if (isRateLimited) {
    return { code: 'rateLimited', message: resolvedMessage }
  }
  if (isNotPropagated) {
    return { code: 'notPropagated', message: resolvedMessage }
  }
  if (isNotEntitled) {
    return { code: 'noRights', message: resolvedMessage }
  }

  return { code: 'failed', message: resolvedMessage }
}

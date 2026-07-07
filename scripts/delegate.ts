import { privateKeyToAccount } from 'viem/accounts'
import type { Address } from 'viem'

import { requireEnv } from '../src/env'
import { makeParticipant } from './participant'


const main = async () => {
  const rpcUrl = requireEnv('SEPOLIA_RPC_URL')
  const token = requireEnv('TOKEN_ADDRESS') as Address
  const indexer = privateKeyToAccount(requireEnv('INDEXER_PRIVATE_KEY') as `0x${string}`).address

  const alice = makeParticipant(requireEnv('ALICE_PRIVATE_KEY'), rpcUrl)

  console.log(`Alice (${alice.address}) delegates user-decryption to the indexer (${indexer})...`)
  await alice.sdk.delegations.delegateDecryption({ contractAddress: token, delegateAddress: indexer })

  console.log('Done. Within ~1-2 min (gateway propagation) the indexer backfills alice->bob to `decrypted`.')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

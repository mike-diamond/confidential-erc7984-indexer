import { createPublicClient, createWalletClient, http, type Address } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import { MemoryStorage, ZamaSDK } from '@zama-fhe/sdk'
import { sepolia as zamaSepolia, type FheChain } from '@zama-fhe/sdk/chains'
import { createConfig } from '@zama-fhe/sdk/viem'
import { node } from '@zama-fhe/sdk/node'

import { requireEnv } from '../env'


export type IndexerContext = {
  sdk: ZamaSDK
  indexer: Address
}

export const createSdk = (): IndexerContext => {
  const rpcUrl = requireEnv('SEPOLIA_RPC_URL')
  const privateKey = requireEnv('INDEXER_PRIVATE_KEY') as `0x${string}`
  const relayerApiKey = process.env.RELAYER_API_KEY

  const account = privateKeyToAccount(privateKey)
  const transport = http(rpcUrl)
  const publicClient = createPublicClient({ chain: sepolia, transport })
  const walletClient = createWalletClient({ account, chain: sepolia, transport })

  const baseChain = { ...zamaSepolia, network: rpcUrl }
  const chain = (
    relayerApiKey
      ? { ...baseChain, auth: { __type: 'ApiKeyHeader' as const, value: relayerApiKey } }
      : baseChain
  ) satisfies FheChain

  const config = createConfig({
    chains: [ chain ],
    publicClient,
    walletClient,
    storage: new MemoryStorage(),
    relayers: { [chain.id]: node() },
  })

  const sdk = new ZamaSDK(config)

  return { sdk, indexer: account.address }
}

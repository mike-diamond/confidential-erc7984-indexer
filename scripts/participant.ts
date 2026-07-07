import { createPublicClient, createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { sepolia } from 'viem/chains'
import { MemoryStorage, ZamaSDK } from '@zama-fhe/sdk'
import { sepolia as zamaSepolia, type FheChain } from '@zama-fhe/sdk/chains'
import { createConfig } from '@zama-fhe/sdk/viem'
import { node } from '@zama-fhe/sdk/node'


export type Participant = ReturnType<typeof makeParticipant>

export const makeParticipant = (privateKey: string, rpcUrl: string) => {
  const account = privateKeyToAccount(privateKey as `0x${string}`)
  const transport = http(rpcUrl)
  const publicClient = createPublicClient({ chain: sepolia, transport })
  const walletClient = createWalletClient({ account, chain: sepolia, transport })
  const chain = { ...zamaSepolia, network: rpcUrl } as const satisfies FheChain

  const config = createConfig({
    chains: [ chain ],
    publicClient,
    walletClient,
    storage: new MemoryStorage(),
    relayers: { [chain.id]: node() },
  })

  const sdk = new ZamaSDK(config)

  return { account, address: account.address, publicClient, walletClient, sdk }
}

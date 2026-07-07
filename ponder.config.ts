import { createConfig } from 'ponder'

import { confidentialTokenAbi } from './abis/confidentialTokenAbi'


const rpcUrl = process.env.SEPOLIA_RPC_URL ?? process.env.PONDER_RPC_URL_11155111 ?? 'https://sepolia.drpc.org'
const tokenAddress = (process.env.TOKEN_ADDRESS ?? '0x0000000000000000000000000000000000000000') as `0x${string}`
const startBlock = Number(process.env.START_BLOCK ?? 0)
const RECONCILE_INTERVAL = Number(process.env.RECONCILE_BLOCK_INTERVAL ?? 5)

export default createConfig({
  chains: {
    sepolia: {
      id: 11155111,
      rpc: rpcUrl,
    },
  },
  contracts: {
    ConfidentialToken: {
      chain: 'sepolia',
      abi: confidentialTokenAbi,
      address: tokenAddress,
      startBlock,
    },
  },
  blocks: {
    Reconcile: {
      chain: 'sepolia',
      startBlock,
      interval: RECONCILE_INTERVAL,
    },
  },
})

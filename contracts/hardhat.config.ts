import { config as loadEnv } from 'dotenv'
import '@fhevm/hardhat-plugin'
import '@nomicfoundation/hardhat-ethers'
import type { HardhatUserConfig } from 'hardhat/config'


loadEnv({ path: '../.env.local' })

const deployerKey = process.env.DEPLOYER_PRIVATE_KEY
const aliceKey = process.env.ALICE_PRIVATE_KEY
const accounts = [ deployerKey, aliceKey ].filter((key): key is string => Boolean(key))

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.27',
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'prague',
    },
  },
  networks: {
    sepolia: {
      chainId: 11155111,
      url: process.env.SEPOLIA_RPC_URL ?? 'https://sepolia.drpc.org',
      accounts,
    },
  },
}

export default config

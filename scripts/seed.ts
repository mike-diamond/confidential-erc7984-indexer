import { parseUnits, type Address } from 'viem'

import { confidentialTokenAbi } from '../abis/confidentialTokenAbi'
import { mockErc20Abi } from '../abis/mockErc20Abi'
import { requireEnv } from '../src/env'
import { makeParticipant, type Participant } from './participant'


const BOB = '0x000000000000000000000000000000000000B0B0' as Address

type SendInput = {
  participant: Participant
  address: Address
  abi: any
  functionName: string
  args: any[]
}

const send = async ({ participant, address, abi, functionName, args }: SendInput): Promise<void> => {
  const hash = await participant.walletClient.writeContract({ address, abi, functionName, args } as any)
  await participant.publicClient.waitForTransactionReceipt({ hash })
}

const main = async () => {
  const rpcUrl = requireEnv('SEPOLIA_RPC_URL')
  const token = requireEnv('TOKEN_ADDRESS') as Address
  const mock = requireEnv('MOCK_ERC20_ADDRESS') as Address

  const deployer = makeParticipant(requireEnv('DEPLOYER_PRIVATE_KEY'), rpcUrl)
  const alice = makeParticipant(requireEnv('ALICE_PRIVATE_KEY'), rpcUrl)

  const amount = parseUnits('1000', 6)
  const partyAmount = parseUnits('2000', 6)
  const underlyingShield = parseUnits('5000', 18)

  console.log('1. Deployer mints + shields (wrap)')
  await send({ participant: deployer, address: mock, abi: mockErc20Abi, functionName: 'mint', args: [ deployer.address, underlyingShield ] })
  await send({ participant: deployer, address: mock, abi: mockErc20Abi, functionName: 'approve', args: [ token, underlyingShield ] })
  await send({ participant: deployer, address: token, abi: confidentialTokenAbi, functionName: 'wrap', args: [ deployer.address, underlyingShield ] })

  console.log('2. Party transfer: deployer -> alice (indexer is a party, decryptable now)')
  const deployerToken = deployer.sdk.createToken(token)
  await deployerToken.confidentialTransfer(alice.address, partyAmount)

  console.log('3. Non-party transfer: alice -> bob (indexer has no rights yet -> noRights)')
  const aliceToken = alice.sdk.createToken(token)
  await aliceToken.confidentialTransfer(BOB, amount)

  console.log('\nDone. Start the indexer (`npm run dev`): alice->bob shows `noRights`.')
  console.log('Then run `npm run delegate` and watch it backfill to `decrypted`.')
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

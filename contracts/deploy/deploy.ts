import hardhat from 'hardhat'


const { ethers } = hardhat


const main = async () => {
  const [ deployer ] = await ethers.getSigners()
  console.log('Deployer:', deployer.address)

  const mock = await ethers.deployContract('MockERC20')
  await mock.waitForDeployment()
  const mockAddress = await mock.getAddress()
  console.log('MockERC20:', mockAddress)

  const wrapper = await ethers.deployContract('ConfidentialWrapper', [ mockAddress, 'Confidential USD', 'cUSD', '' ])
  await wrapper.waitForDeployment()
  const wrapperAddress = await wrapper.getAddress()
  const receipt = await wrapper.deploymentTransaction()?.wait()

  console.log('\n--- paste into .env ---')
  console.log(`TOKEN_ADDRESS=${wrapperAddress}`)
  console.log(`START_BLOCK=${receipt?.blockNumber ?? 0}`)
  console.log(`MOCK_ERC20_ADDRESS=${mockAddress}`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

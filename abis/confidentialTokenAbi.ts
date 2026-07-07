export const confidentialTokenAbi = [
  {
    type: 'event',
    name: 'ConfidentialTransfer',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'amount', type: 'bytes32', indexed: true },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'AmountDisclosed',
    inputs: [
      { name: 'encryptedAmount', type: 'bytes32', indexed: true },
      { name: 'amount', type: 'uint64', indexed: false },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'UnwrapRequested',
    inputs: [
      { name: 'receiver', type: 'address', indexed: true },
      { name: 'unwrapRequestId', type: 'bytes32', indexed: true },
      { name: 'amount', type: 'bytes32', indexed: false },
    ],
    anonymous: false,
  },
  {
    type: 'event',
    name: 'UnwrapFinalized',
    inputs: [
      { name: 'receiver', type: 'address', indexed: true },
      { name: 'unwrapRequestId', type: 'bytes32', indexed: true },
      { name: 'encryptedAmount', type: 'bytes32', indexed: false },
      { name: 'cleartextAmount', type: 'uint64', indexed: false },
    ],
    anonymous: false,
  },
  {
    type: 'function',
    name: 'confidentialBalanceOf',
    stateMutability: 'view',
    inputs: [ { name: 'account', type: 'address' } ],
    outputs: [ { name: '', type: 'bytes32' } ],
  },
  {
    type: 'function',
    name: 'wrap',
    stateMutability: 'nonpayable',
    inputs: [ { name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' } ],
    outputs: [ { name: '', type: 'bytes32' } ],
  },
] as const

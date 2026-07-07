# Confidential ERC-7984 Indexer

A small reference service that watches one ERC-7984 confidential token, decrypts the transfer
amounts its holder is entitled to (as a party to the transfer, or via an ACL delegation), and
serves an ERC-20-style read API with cleartext balances and history. The point is to show how to
go from encrypted handles to a plain cleartext API without the wallet having to learn FHE, and to
stay honest about the in-between states (pending / no-rights / retrying) instead of hiding them
behind silent nulls or fake zeros.

See [DECISIONS.md](./DECISIONS.md) for the reasoning and trade-offs.

## Demo

![Confidential ERC-7984 indexer read API](./demo/demo.gif)

Recorded live against Sepolia. `alice->bob` was decrypted via an ACL delegation (the indexer is not
a party to it); everything is cleartext with an explicit `state`. The delegation -> backfill flip
(`noRights` -> `decrypted`) is the two-phase demo in the Sepolia section below.

## How it works

- **Ingestion** (Ponder): tracks `ConfidentialTransfer` (shield = mint, unshield = burn),
  `AmountDisclosed`, `UnwrapFinalized`. Records every event and opens a `pending` decryption task.
  Never decrypts, never drops an event.
- **Reconcile** (a block-interval indexing function): every N blocks it checks which un-decrypted
  amounts it may decrypt (party, or an active delegation), decrypts those via the Zama SDK, and
  writes cleartext back. Because it runs inside Ponder's lifecycle, a reorg rolls cleartext back
  for free. Backfill is automatic: `noRights` rows are re-checked each tick, so a delegation
  granted later gets picked up with no restart.
- **Read API** (Hono, same process): balance, transfer history, and health, each amount paired
  with an explicit `state`.

## Quick start (offline, no keys)

```bash
npm install
npm run lint
npm run typecheck
npm test
```

`npm test` is the core of the graded seam: an event goes in and correct cleartext comes out of the
API view (happy path), and an amount the indexer has no rights on is surfaced as `noRights` with a
null amount and never dropped (negative test). Both run fully offline.

## API

Copy `.env.example` to `.env.local` (Ponder loads `.env.local`), fill it in (deploy a token via the
Sepolia section below), then `npm run dev` starts the indexer + API on `http://localhost:42069`.

| Endpoint | Description |
| --- | --- |
| `GET /v1/health` | Sync lag + decryption-state counts + whether decryption is configured. |
| `GET /v1/addresses/:address/balance` | Cleartext balance, or `noRights` if we can't decrypt it. |
| `GET /v1/addresses/:address/transfers?limit=&cursor=` | History, newest first, cursor-paginated. |

Ponder also serves `GET /ready` (503 while backfilling), `/status`, and `/metrics` as the
authoritative sync signals.

Amounts are decimal strings (uint64 exceeds JS number safety), or `null` with a `state` of
`decrypted`, `disclosed`, `pending`, `retrying`, `noRights`, or `failed`.

```bash
curl localhost:42069/v1/addresses/0xAlice.../transfers | jq
# { "items": [ { "kind": "transfer", "direction": "in", "counterparty": "0x..",
#               "amount": "1000", "state": "decrypted" } ], "nextCursor": null }
```

## Sepolia (deploy a token + run the demo)

The indexer needs a token to watch. `contracts/` deploys a wrapper you control, so you can stage
every decryption state including the delegation -> backfill arc. Use a reliable RPC in
`SEPOLIA_RPC_URL` (Infura/Alchemy, or public `https://ethereum-sepolia-rpc.publicnode.com`); some
public endpoints return inconsistent `eth_getLogs` batches that break indexing. Test keys only.

```bash
cd contracts
npm install --legacy-peer-deps      # the fhevm toolchain pins some exact peers
npx hardhat compile                 # downloads solc 0.8.27 (evmVersion prague)
# set DEPLOYER_PRIVATE_KEY, ALICE_PRIVATE_KEY, SEPOLIA_RPC_URL in ../.env.local
npx hardhat run deploy/deploy.ts --network sepolia   # prints TOKEN_ADDRESS, START_BLOCK, MOCK_ERC20_ADDRESS
```

Paste those three into `../.env.local`, then from the repo root run the two-phase demo, which is
the headline of the brief (rights granted later, then backfilled):

```bash
npm run seed        # phase 1: mint -> shield -> deployer->alice (party) -> alice->bob (non-party)
npm run dev         # start the indexer; alice->bob shows "noRights"
npm run delegate    # phase 2, separate terminal: alice grants the indexer rights
                    # ~1-2 min later alice->bob backfills from noRights to decrypted, no restart
```

## Layout

```
abis/               Event ABI the indexer consumes (verified against the compiled artifact)
ponder.config.ts    One contract + a block source for the reconcile loop
ponder.schema.ts    Onchain tables: raw events, per-amount decryption tasks, balances, status
src/core/           SDK- and DB-free logic (state machine, reconcile, formatting), unit-tested
src/decrypt/sdk.ts  Zama SDK adapter: on-chain gate, batch decrypt, error normalization
src/ponder/         Ingestion handlers + the block-interval reconcile handler
src/api/index.ts    Hono read API
scripts/            Deploy demo: seed (phase 1) + delegate (phase 2)
contracts/          Deployable ERC-7984 wrapper + mock ERC-20
test/               Happy path + negative test
```

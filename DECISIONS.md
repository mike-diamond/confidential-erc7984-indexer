# Decisions

Notes on what I built, what I reused, what I skipped, and where I'd push back.

## Main idea

Ingestion and decryption are separate concerns, so they're separate code paths.

- Ingestion (`src/ponder/transfers.ts`) just records events and opens a `pending` decryption task
  per amount. It never calls the relayer and never drops an event. That is what makes "must not be
  silently dropped" true by default.
- Decryption (`src/ponder/reconcile.ts`) handles the messy part: rate limits, permits, the 1-2 min
  propagation lag, rights that show up later. It runs as a Ponder block-interval handler, so its
  cleartext output is inside Ponder's lifecycle and gets rolled back on a reorg for free.

## Reused vs wrote

Reused: Ponder (indexer + API host + DB), the Zama SDK (`@zama-fhe/sdk@alpha`), OpenZeppelin
`ERC7984ERC20Wrapper`, viem.

Wrote: the state machine, the on-chain gate, the reconcile loop, SDK error normalization, and the
API shaping. It is all in `src/core/*` as plain functions behind two small interfaces (`Gate`,
`Decryptor`), which is what lets the tests check the whole flow without Ponder or a relayer.

## Choices

**Indexer: Ponder.** Handler shape matches what I need, it hosts the API in the same process, and
PGlite means clone-and-run with no Docker. I looked at Envio too; its Effect API caches external
calls across reruns, which is a nicer backfill story, but the block-interval reconcile gives me
backfill without a reindex, so Ponder won.

**Cleartext lives in a Ponder table, written only by the indexing function.** Ponder won't let you
write its tables out of band and won't roll a side-table back on a reorg. Treating cleartext as
derived indexed state gets me reorg-safety for free. There is a cost, see the reflection.

**Sepolia, my own token.** `forge-fhevm` is a Foundry test harness with a mock KMS and no live
relayer, so it can't back a real off-chain decrypt. And to stage the no-rights -> delegation ->
backfill story I need to control the counterparty keys, which means deploying my own wrapper.

**The gate is also the backfill.** A non-party amount is only decryptable if someone delegated to
the indexer. Rather than index the ACL contract's events, the reconcile tick just asks the SDK
`delegations.isActive`. That avoids wasting relayer calls on handles I can't decrypt, and it gives
backfill: once a delegation lands, the next tick sees it and the `noRights` row decrypts. I dropped
the `delegation` table I'd planned once I saw the on-chain check covers both.

**State taxonomy:** `pending`, `noRights` (tried, not entitled), `decrypted`, `disclosed`
(cleartext from an on-chain disclosure), `retrying` (429 or not-yet-propagated), `failed`. Every
amount in the API is a string, or an explicit null with a state, never a silent null or a fake 0.
The `noRights`/`retrying` handling is the bit I'd most want reviewed.

**Throttling:** gate before relayer, bounded batch per tick, delegated handles go through the
non-fatal batch call so one bad handle doesn't sink the rest, 429 / not-propagated leave the row
`retrying` for the next tick.

## What I'm least sure about under load

The block-interval reconcile. Coupling relayer latency into Ponder's pipeline is what buys the
reorg-safety, but under a big `pending` backlog it bites: block handlers run in order, so slow or
throttled decrypts push back on indexing lag itself. And the gate does one `isActive` call per
non-party row per tick, fine for a demo, linear-per-tick cost once the backlog grows.

How I'd prove it: seed a few thousand pending handles, run the loop, watch indexing lag track
decrypt backpressure while forcing 429s and propagation delays.

Where I'd take it: move reconcile to its own process on Postgres writing its own table, so indexing
and decryption scale independently. Then that table isn't reorg-rolled-back by Ponder, so I'd serve
cleartext only for currently-live rows and re-gate on change. Fine trade for a few-hour reference,
wrong past a few thousand handles/min.

## Cut, and what's next

Cut: per-row backoff on the relayer's `retryAfter` (retries are per-tick now; I also dropped the
`attemptCount` column a backoff would use rather than leave it dead), `UnwrapRequested` linkage
(unshield amounts still decrypt via the normal path and `UnwrapFinalized` discloses the cleartext),
extra metrics, a persistent permit store, live-relayer tests.

First thing next: the load test above, I'd rather know where the loop breaks than add an endpoint.
Then the per-row backoff.

## SDK feedback (`@zama-fhe/sdk@alpha` 3.3.0-alpha.7)

1. `DelegationNotPropagatedError` needs a wait helper. After a delegation mines, decrypt fails for
   1-2 min while the gateway syncs, and every example hand-rolls a 5x30s retry. A
   `sdk.delegations.waitForPropagation(...)` (or a blocking mode on `delegatedDecryptValues`) would
   remove that. It's the one edge every integrator hits on the delegated path.

2. On the delegated path, "no rights" and "not propagated" come back as the same error. Reasonable
   heuristic, but I couldn't tell a permanent no-grant from a transient delay, so I added an
   on-chain `isActive` gate to disambiguate. A distinct error code (or a doc note that the on-chain
   check is the intended way) would help.

3. No cheap decryptability preflight. To avoid wasting relayer calls I want to filter handles first;
   `isActive` is per-delegator, not per-handle. Something like `sdk.decryption.filterDecryptable(handles)`
   mirroring on-chain `isUserDecryptable`. A scale nicety, not correctness, hence last.

(Minor: the walkthrough shows `token.delegateDecryption` / `token.isDelegated`, but the runnable
example uses `sdk.delegations.*` / `isActive`.)

## AI assistance

I used Claude Code. Mostly I ran research against the SDK's `prerelease` branch, the OpenZeppelin
source, the ERC-7984 EIP and the Ponder docs to pull exact APIs and event signatures instead of
trusting model memory, since the brief's warning that training data predates the package is right.
Then I wrote the code and leaned on the compiler and lint/test as ground truth.

One place it was subtly wrong: the "obvious" decrypt code from training data is the old relayer-sdk
shape (`createInstance`, positional `userDecrypt`, `TFHE.*`), which is wrong for this high-level SDK
(`new ZamaSDK(createConfig(...))` + `sdk.decryption.decryptValues`). I caught it by reading the
actual `examples/node-viem`. Smaller one: the Solidity config was suggested as `SepoliaConfig`, but
`@fhevm/solidity@0.11.1` exports `ZamaEthereumConfig` (which also covers Sepolia); the compiler
caught that, which is why the event ABI is checked against the compiled artifact.

## Status

- `npm run lint && npm run typecheck && npm test`: green, offline, no keys.
- `contracts/`: compiles (solc 0.8.27, evmVersion prague); the ABI in `abis/` matches the compiled
  artifact field for field.
- Ran end to end on Sepolia: deployed the wrapper, seeded a shield + a party transfer + a non-party
  transfer, started the indexer, then delegated. `alice->bob` showed `noRights`, and about 1.5 min
  after the delegation it backfilled to `decrypted` with no restart. Balances reconcile (deployer
  5000 shielded - 2000 sent = 3000; alice 2000 received - 1000 sent = 1000).

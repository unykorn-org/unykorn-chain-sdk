# unykorn-chain-sdk

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/unykorn-org/unykorn-chain-sdk)
[![CI](https://github.com/unykorn-org/unykorn-chain-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/unykorn-org/unykorn-chain-sdk/actions/workflows/ci.yml)
[![Security Scan](https://github.com/unykorn-org/unykorn-chain-sdk/actions/workflows/security-scan.yml/badge.svg)](https://github.com/unykorn-org/unykorn-chain-sdk/actions/workflows/security-scan.yml)
[![License: all rights reserved](https://img.shields.io/badge/License-all%20rights%20reserved-blue.svg)](LICENSE)

Zero-dependency non-custodial Node.js 22 ESM SDK and CLI for **UnyKorn Record Chain** (`eip155:37332`) and **Base** (`eip155:8453`).

> **Rails, Not Vaults.** Strict non-custodial SDK and read-only JSON-RPC client. Zero private keys, zero wallet custody, and strict `BigInt`-only atomic financial arithmetic with explicit rounding and float/dust rejection.

## Canonical Chains

| Chain | CAIP-2 | RPC Gate | Explorer |
|---|---|---|---|
| **UnyKorn Record Chain** | `eip155:37332` | `https://proof.unykorn.org/api/evm` | `https://chain.unykorn.ai/explorer` |
| **Base** | `eip155:8453` | `https://mainnet.base.org` | `https://basescan.org` |

## 1-Click CLI Quickstart

```bash
npx github:unykorn-org/unykorn-chain-sdk chains
npx github:unykorn-org/unykorn-chain-sdk parse 10.50 --decimals 6
npx github:unykorn-org/unykorn-chain-sdk fee 10001 250 --rounding ceil
npx github:unykorn-org/unykorn-chain-sdk chain-id --chain unykorn
```

## SDK Usage (ESM)

```js
import {
  UNYKORN_RECORD_CHAIN,
  parseAtomicUnits,
  formatAtomicUnits,
  computeBpsFeeExact,
  getChainId,
  getBlockNumber,
  getTransactionReceipt
} from "unykorn-chain-sdk";

const atomic = parseAtomicUnits("10.50", 6); // 10500000n
const formatted = formatAtomicUnits(atomic, 6); // "10.5"
const settlement = computeBpsFeeExact(atomic, 250n, "ceil");
// settlement.fee + settlement.net === settlement.gross

const { chainId } = await getChainId(UNYKORN_RECORD_CHAIN.rpcUrl);
const { blockNumber } = await getBlockNumber(UNYKORN_RECORD_CHAIN.rpcUrl);
```

## Integer-Only Math Guarantees

- `parseAtomicUnits(amountStr, decimals)`: accepts strict decimal strings only; rejects JS `number` floats, scientific notation, negatives, and fractional precision beyond `decimals`.
- `formatAtomicUnits(atomicAmount, decimals)`: requires `BigInt`; formats exact strings without floating-point division.
- `computeBpsFeeExact(amountAtomic, bps, rounding, options)`: integer-only `BigInt` basis-point calculation with explicit `"floor"` or `"ceil"` rounding, optional `rejectDust: true` exact divisibility check, and strict `fee + net === gross` conservation.

## Development & Verification

```bash
node --test
```

## Security & Governance

- Zero runtime dependencies
- Zero private keys or custodial paths
- See [SECURITY.md](SECURITY.md) for coordinated vulnerability reporting

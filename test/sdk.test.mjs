import test from "node:test";
import assert from "node:assert/strict";
import {
  BASE_MAINNET,
  CANONICAL_CHAINS,
  UNYKORN_RECORD_CHAIN,
  computeBpsFeeExact,
  formatAtomicUnits,
  getBlockNumber,
  getChainId,
  getChainMetadata,
  getTransactionReceipt,
  parseAtomicUnits
} from "../src/index.mjs";
import { runCli } from "../bin/cli.mjs";

function createIoBuffer() {
  let out = "";
  let err = "";
  return {
    io: {
      stdout: { write: (s) => { out += s; } },
      stderr: { write: (s) => { err += s; } }
    },
    getOut: () => out,
    getErr: () => err
  };
}

test("canonical chains expose UnyKorn Record Chain (37332) and Base (8453)", () => {
  assert.equal(CANONICAL_CHAINS.length, 2);
  assert.equal(UNYKORN_RECORD_CHAIN.caip2, "eip155:37332");
  assert.equal(UNYKORN_RECORD_CHAIN.rpcUrl, "https://proof.unykorn.org/api/evm");
  assert.equal(UNYKORN_RECORD_CHAIN.explorerUrl, "https://chain.unykorn.ai/explorer");
  assert.equal(UNYKORN_RECORD_CHAIN.custodyModel, "non-custodial");

  assert.equal(BASE_MAINNET.caip2, "eip155:8453");
  assert.equal(getChainMetadata("eip155:37332"), UNYKORN_RECORD_CHAIN);
  assert.equal(getChainMetadata("base"), BASE_MAINNET);
  assert.throws(() => getChainMetadata("unknown-chain"), RangeError);
});

test("parseAtomicUnits converts decimal strings to BigInt and rejects floats/dust", () => {
  assert.equal(parseAtomicUnits("1", 6), 1_000_000n);
  assert.equal(parseAtomicUnits("12.345", 6), 12_345_000n);
  assert.equal(parseAtomicUnits("0.000001", 6), 1n);
  assert.equal(parseAtomicUnits("100", 18), 100_000_000_000_000_000_000n);

  assert.throws(() => parseAtomicUnits(1.5, 6), TypeError);
  assert.throws(() => parseAtomicUnits(100, 6), TypeError);
  assert.throws(() => parseAtomicUnits("-1", 6), RangeError);
  assert.throws(() => parseAtomicUnits("1e6", 6), RangeError);
  assert.throws(() => parseAtomicUnits("1.0000001", 6), RangeError);
});

test("formatAtomicUnits formats BigInt exact strings and rejects numbers", () => {
  assert.equal(formatAtomicUnits(1_000_000n, 6), "1");
  assert.equal(formatAtomicUnits(12_345_000n, 6), "12.345");
  assert.equal(formatAtomicUnits(1n, 6), "0.000001");
  assert.equal(formatAtomicUnits(0n, 6), "0");
  assert.equal(formatAtomicUnits(42n, 0), "42");

  assert.throws(() => formatAtomicUnits(100, 6), TypeError);
  assert.throws(() => formatAtomicUnits(-1n, 6), RangeError);
});

test("computeBpsFeeExact enforces floor/ceil rounding, zero-dust invariant, and float rejection", () => {
  const floorRes = computeBpsFeeExact(10_001n, 250n, "floor");
  assert.equal(floorRes.fee, 250n);
  assert.equal(floorRes.net, 9_751n);
  assert.equal(floorRes.remainder, 250n);
  assert.equal(floorRes.fee + floorRes.net, floorRes.gross);

  const ceilRes = computeBpsFeeExact(10_001n, 250n, "ceil");
  assert.equal(ceilRes.fee, 251n);
  assert.equal(ceilRes.net, 9_750n);
  assert.equal(ceilRes.fee + ceilRes.net, ceilRes.gross);

  const exactRes = computeBpsFeeExact(10_000n, 250n, "ceil", { rejectDust: true });
  assert.equal(exactRes.fee, 250n);
  assert.equal(exactRes.remainder, 0n);

  assert.throws(() => computeBpsFeeExact(10_001n, 250n, "floor", { rejectDust: true }), RangeError);
  assert.throws(() => computeBpsFeeExact(100.5, 250n, "floor"), TypeError);
  assert.throws(() => computeBpsFeeExact(10_000n, 2.5, "floor"), TypeError);
  assert.throws(() => computeBpsFeeExact(10_000n, 250n, "round"), RangeError);
});

test("read-only JSON-RPC helpers parse chainId, blockNumber, and transaction receipt", async () => {
  const stubFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.method === "eth_chainId") {
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result: "0x91d4" }) };
    }
    if (body.method === "eth_blockNumber") {
      return { ok: true, json: async () => ({ jsonrpc: "2.0", id: 1, result: "0x10" }) };
    }
    if (body.method === "eth_getTransactionReceipt") {
      return {
        ok: true,
        json: async () => ({
          jsonrpc: "2.0",
          id: 1,
          result: { transactionHash: body.params[0], status: "0x1" }
        })
      };
    }
    throw new Error(`Unexpected method ${body.method}`);
  };

  const cid = await getChainId(UNYKORN_RECORD_CHAIN.rpcUrl, { fetchImpl: stubFetch });
  assert.equal(cid.chainId, 37332n);

  const blk = await getBlockNumber(UNYKORN_RECORD_CHAIN.rpcUrl, { fetchImpl: stubFetch });
  assert.equal(blk.blockNumber, 16n);

  const txHash = "0x" + "a".repeat(64);
  const rcpt = await getTransactionReceipt(UNYKORN_RECORD_CHAIN.rpcUrl, txHash, { fetchImpl: stubFetch });
  assert.equal(rcpt.status, "0x1");

  await assert.rejects(
    () => getTransactionReceipt(UNYKORN_RECORD_CHAIN.rpcUrl, "0x1234", { fetchImpl: stubFetch }),
    RangeError
  );
  await assert.rejects(
    () => getChainId("http://chain.unykorn.ai/gate/", { fetchImpl: stubFetch }),
    RangeError
  );
});

test("CLI executes chains, parse, format, and fee commands cleanly", async () => {
  const b1 = createIoBuffer();
  assert.equal(await runCli(["chains"], b1.io), 0);
  const chains = JSON.parse(b1.getOut());
  assert.equal(chains[0].caip2, "eip155:37332");

  const b2 = createIoBuffer();
  assert.equal(await runCli(["parse", "1.25", "--decimals", "6"], b2.io), 0);
  assert.equal(JSON.parse(b2.getOut()).atomic, "1250000");

  const b3 = createIoBuffer();
  assert.equal(await runCli(["format", "1250000", "--decimals", "6"], b3.io), 0);
  assert.equal(JSON.parse(b3.getOut()).formatted, "1.25");

  const b4 = createIoBuffer();
  assert.equal(await runCli(["fee", "10001", "250", "--rounding", "ceil"], b4.io), 0);
  const feeOut = JSON.parse(b4.getOut());
  assert.equal(feeOut.fee, "251");
  assert.equal(feeOut.net, "9750");
});

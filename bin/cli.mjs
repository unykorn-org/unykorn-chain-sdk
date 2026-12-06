#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  CANONICAL_CHAINS,
  computeBpsFeeExact,
  formatAtomicUnits,
  getBlockNumber,
  getChainId,
  getChainMetadata,
  getTransactionReceipt,
  parseAtomicUnits
} from "../src/index.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));

function toJson(value) {
  return JSON.stringify(
    value,
    (_key, val) => (typeof val === "bigint" ? val.toString() : val),
    2
  );
}

function parseIntStrict(raw, label) {
  if (!/^\d+$/.test(String(raw))) {
    throw new RangeError(`${label} must be a non-negative integer`);
  }
  return parseInt(raw, 10);
}

function parseBigIntStrict(raw, label) {
  if (!/^\d+$/.test(String(raw))) {
    throw new RangeError(`${label} must be a non-negative integer string`);
  }
  return BigInt(raw);
}

function printHelp() {
  process.stdout.write(
    [
      `unykorn-chain-sdk v${pkg.version}`,
      "Non-custodial BigInt SDK and read-only JSON-RPC CLI for UnyKorn Record Chain and Base.",
      "",
      "Usage:",
      "  unykorn-chain-sdk chains",
      "  unykorn-chain-sdk parse <decimalAmount> [--decimals <n>]",
      "  unykorn-chain-sdk format <atomicAmount> [--decimals <n>]",
      "  unykorn-chain-sdk fee <atomicAmount> <bps> [--rounding floor|ceil] [--reject-dust]",
      "  unykorn-chain-sdk chain-id [--chain unykorn|base] [--rpc <httpsUrl>]",
      "  unykorn-chain-sdk block-number [--chain unykorn|base] [--rpc <httpsUrl>]",
      "  unykorn-chain-sdk receipt <txHash> [--chain unykorn|base] [--rpc <httpsUrl>]",
      "  unykorn-chain-sdk --help | --version",
      ""
    ].join("\n")
  );
}

function resolveRpcFlag(args) {
  let chain = "unykorn";
  let rpc = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--chain") {
      chain = args[i + 1];
      i += 1;
    } else if (args[i] === "--rpc") {
      rpc = args[i + 1];
      i += 1;
    } else {
      throw new RangeError(`Unknown option: ${args[i]}`);
    }
  }
  return rpc ?? getChainMetadata(chain).rpcUrl;
}

export async function runCli(argv, io = { stdout: process.stdout, stderr: process.stderr }) {
  const args = [...argv];
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    return 0;
  }

  if (args.includes("--version") || args.includes("-v")) {
    io.stdout.write(`${pkg.version}\n`);
    return 0;
  }

  const command = args.shift();

  if (command === "chains") {
    io.stdout.write(`${toJson(CANONICAL_CHAINS)}\n`);
    return 0;
  }

  if (command === "parse") {
    const amount = args.shift();
    if (amount === undefined) {
      io.stderr.write("Missing <decimalAmount>\n");
      return 1;
    }
    let decimals = 6;
    for (let i = 0; i < args.length; i += 1) {
      if (args[i] === "--decimals") {
        decimals = parseIntStrict(args[i + 1], "--decimals");
        i += 1;
      } else {
        io.stderr.write(`Unknown option: ${args[i]}\n`);
        return 1;
      }
    }
    const atomic = parseAtomicUnits(amount, decimals);
    io.stdout.write(`${toJson({ amount, decimals, atomic })}\n`);
    return 0;
  }

  if (command === "format") {
    const atomicRaw = args.shift();
    if (atomicRaw === undefined) {
      io.stderr.write("Missing <atomicAmount>\n");
      return 1;
    }
    let decimals = 6;
    for (let i = 0; i < args.length; i += 1) {
      if (args[i] === "--decimals") {
        decimals = parseIntStrict(args[i + 1], "--decimals");
        i += 1;
      } else {
        io.stderr.write(`Unknown option: ${args[i]}\n`);
        return 1;
      }
    }
    const formatted = formatAtomicUnits(parseBigIntStrict(atomicRaw, "atomicAmount"), decimals);
    io.stdout.write(`${toJson({ atomic: atomicRaw, decimals, formatted })}\n`);
    return 0;
  }

  if (command === "fee") {
    const atomicRaw = args.shift();
    const bpsRaw = args.shift();
    if (atomicRaw === undefined || bpsRaw === undefined) {
      io.stderr.write("Usage: fee <atomicAmount> <bps> [--rounding floor|ceil] [--reject-dust]\n");
      return 1;
    }
    let rounding = "floor";
    let rejectDust = false;
    for (let i = 0; i < args.length; i += 1) {
      if (args[i] === "--rounding") {
        rounding = args[i + 1];
        i += 1;
      } else if (args[i] === "--reject-dust") {
        rejectDust = true;
      } else {
        io.stderr.write(`Unknown option: ${args[i]}\n`);
        return 1;
      }
    }
    const result = computeBpsFeeExact(
      parseBigIntStrict(atomicRaw, "atomicAmount"),
      parseBigIntStrict(bpsRaw, "bps"),
      rounding,
      { rejectDust }
    );
    io.stdout.write(`${toJson(result)}\n`);
    return 0;
  }

  if (command === "chain-id") {
    const rpcUrl = resolveRpcFlag(args);
    const result = await getChainId(rpcUrl);
    io.stdout.write(`${toJson({ rpcUrl, ...result })}\n`);
    return 0;
  }

  if (command === "block-number") {
    const rpcUrl = resolveRpcFlag(args);
    const result = await getBlockNumber(rpcUrl);
    io.stdout.write(`${toJson({ rpcUrl, ...result })}\n`);
    return 0;
  }

  if (command === "receipt") {
    const txHash = args.shift();
    if (txHash === undefined) {
      io.stderr.write("Missing <txHash>\n");
      return 1;
    }
    const rpcUrl = resolveRpcFlag(args);
    const receipt = await getTransactionReceipt(rpcUrl, txHash);
    io.stdout.write(`${toJson({ rpcUrl, txHash, receipt })}\n`);
    return 0;
  }

  io.stderr.write(`Unknown command: ${command}\n`);
  return 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    });
}

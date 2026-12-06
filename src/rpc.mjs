const TX_HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const HEX_QUANTITY_RE = /^0x[0-9a-fA-F]+$/;

function validateRpcUrl(rpcUrl) {
  if (typeof rpcUrl !== "string" || rpcUrl.trim().length === 0) {
    throw new TypeError("rpcUrl must be a non-empty string");
  }
  const parsed = new URL(rpcUrl);
  if (parsed.protocol !== "https:") {
    throw new RangeError(`rpcUrl must use https: protocol (received ${parsed.protocol})`);
  }
  return parsed.toString();
}

/**
 * Execute a strictly read-only JSON-RPC 2.0 call.
 * @param {string} rpcUrl
 * @param {string} method
 * @param {Array<unknown>} [params=[]]
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<unknown>}
 */
export async function jsonRpcCall(rpcUrl, method, params = [], options = {}) {
  const url = validateRpcUrl(rpcUrl);
  const { fetchImpl = globalThis.fetch, timeoutMs = 5000 } = options;

  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError("timeoutMs must be a positive integer");
  }

  const response = await fetchImpl(url, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params
    })
  });

  if (!response.ok) {
    throw new Error(`JSON-RPC HTTP error ${response.status} from ${url}`);
  }

  const payload = await response.json();
  if (payload?.error) {
    throw new Error(`JSON-RPC error ${payload.error.code ?? "unknown"}: ${payload.error.message ?? "RPC failure"}`);
  }

  return payload?.result;
}

/**
 * Fetch eth_chainId and return both hex and BigInt chain ID.
 * @param {string} rpcUrl
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 */
export async function getChainId(rpcUrl, options = {}) {
  const hex = await jsonRpcCall(rpcUrl, "eth_chainId", [], options);
  if (typeof hex !== "string" || !HEX_QUANTITY_RE.test(hex)) {
    throw new Error(`Invalid eth_chainId hex result: ${String(hex)}`);
  }
  return { hex, chainId: BigInt(hex) };
}

/**
 * Fetch eth_blockNumber and return both hex and BigInt block number.
 * @param {string} rpcUrl
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 */
export async function getBlockNumber(rpcUrl, options = {}) {
  const hex = await jsonRpcCall(rpcUrl, "eth_blockNumber", [], options);
  if (typeof hex !== "string" || !HEX_QUANTITY_RE.test(hex)) {
    throw new Error(`Invalid eth_blockNumber hex result: ${String(hex)}`);
  }
  return { hex, blockNumber: BigInt(hex) };
}

/**
 * Fetch eth_getTransactionReceipt for a 32-byte transaction hash.
 * @param {string} rpcUrl
 * @param {string} txHash
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 */
export async function getTransactionReceipt(rpcUrl, txHash, options = {}) {
  if (typeof txHash !== "string" || !TX_HASH_RE.test(txHash)) {
    throw new RangeError("txHash must be a 0x-prefixed 64-hex-character string");
  }
  return jsonRpcCall(rpcUrl, "eth_getTransactionReceipt", [txHash], options);
}

export const UNYKORN_RECORD_CHAIN = Object.freeze({
  key: "unykorn",
  caip2: "eip155:37332",
  chainId: 37332,
  chainIdBigInt: 37332n,
  name: "UnyKorn Record Chain",
  rpcUrl: "https://proof.unykorn.org/api/evm",
  explorerUrl: "https://chain.unykorn.ai/explorer",
  nativeCurrency: Object.freeze({
    name: "UnyKorn",
    symbol: "UKN",
    decimals: 18
  }),
  custodyModel: "non-custodial"
});

export const BASE_MAINNET = Object.freeze({
  key: "base",
  caip2: "eip155:8453",
  chainId: 8453,
  chainIdBigInt: 8453n,
  name: "Base",
  rpcUrl: "https://mainnet.base.org",
  explorerUrl: "https://basescan.org",
  nativeCurrency: Object.freeze({
    name: "Ether",
    symbol: "ETH",
    decimals: 18
  }),
  custodyModel: "non-custodial"
});

export const CANONICAL_CHAINS = Object.freeze([UNYKORN_RECORD_CHAIN, BASE_MAINNET]);

const CHAIN_LOOKUP = new Map([
  ["unykorn", UNYKORN_RECORD_CHAIN],
  ["eip155:37332", UNYKORN_RECORD_CHAIN],
  ["37332", UNYKORN_RECORD_CHAIN],
  ["base", BASE_MAINNET],
  ["eip155:8453", BASE_MAINNET],
  ["8453", BASE_MAINNET]
]);

/**
 * Look up canonical non-custodial chain metadata by key, CAIP-2 identifier, or chain ID.
 * @param {string | number | bigint} identifier
 */
export function getChainMetadata(identifier) {
  if (identifier === null || identifier === undefined) {
    throw new TypeError("Chain identifier is required");
  }
  const normalized = String(identifier).trim().toLowerCase();
  const chain = CHAIN_LOOKUP.get(normalized);
  if (!chain) {
    throw new RangeError(
      `Unsupported chain identifier "${identifier}". Supported: unykorn (eip155:37332), base (eip155:8453)`
    );
  }
  return chain;
}

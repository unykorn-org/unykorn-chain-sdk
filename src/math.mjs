const BPS_DENOMINATOR = 10000n;
const MAX_DECIMALS = 36;
const STRICT_DECIMAL_RE = /^\d+(?:\.\d+)?$/;

function assertDecimals(decimals) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DECIMALS) {
    throw new RangeError(`decimals must be an integer between 0 and ${MAX_DECIMALS}`);
  }
}

function assertNonNegativeBigInt(value, label) {
  if (typeof value !== "bigint") {
    throw new TypeError(`${label} must be a BigInt; floating-point numbers are rejected`);
  }
  if (value < 0n) {
    throw new RangeError(`${label} must be non-negative`);
  }
}

/**
 * Parse a strict decimal string into exact BigInt atomic units.
 * Rejects JS numbers/floats, negative inputs, scientific notation, and sub-atomic dust.
 * @param {string} amountStr
 * @param {number} [decimals=6]
 * @returns {bigint}
 */
export function parseAtomicUnits(amountStr, decimals = 6) {
  if (typeof amountStr !== "string") {
    throw new TypeError("amountStr must be a string; numeric/float inputs are rejected");
  }
  assertDecimals(decimals);

  const trimmed = amountStr.trim();
  if (!STRICT_DECIMAL_RE.test(trimmed)) {
    throw new RangeError(`Invalid decimal amount string "${amountStr}"`);
  }

  const [whole, frac = ""] = trimmed.split(".");
  if (frac.length > decimals) {
    throw new RangeError(
      `Precision dust rejected: "${amountStr}" has ${frac.length} fractional digits, max ${decimals}`
    );
  }

  const scale = 10n ** BigInt(decimals);
  const wholeUnits = BigInt(whole) * scale;
  const fracUnits = decimals === 0 ? 0n : BigInt(frac.padEnd(decimals, "0"));
  return wholeUnits + fracUnits;
}

/**
 * Format a non-negative BigInt atomic unit value into an exact decimal string.
 * @param {bigint} atomicAmount
 * @param {number} [decimals=6]
 * @returns {string}
 */
export function formatAtomicUnits(atomicAmount, decimals = 6) {
  assertNonNegativeBigInt(atomicAmount, "atomicAmount");
  assertDecimals(decimals);

  if (decimals === 0) {
    return atomicAmount.toString();
  }

  const scale = 10n ** BigInt(decimals);
  const whole = atomicAmount / scale;
  const remainder = atomicAmount % scale;
  if (remainder === 0n) {
    return whole.toString();
  }

  const fracPadded = remainder.toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${whole.toString()}.${fracPadded}`;
}

/**
 * Compute an exact basis-point fee using integer-only BigInt arithmetic.
 * Enforces explicit floor or ceil rounding, rejects floats, and optionally rejects remainder dust.
 * @param {bigint} amountAtomic
 * @param {bigint | number} bps
 * @param {"floor" | "ceil"} [rounding="floor"]
 * @param {{ rejectDust?: boolean }} [options]
 * @returns {{ gross: bigint, fee: bigint, net: bigint, bps: bigint, remainder: bigint, rounding: "floor" | "ceil" }}
 */
export function computeBpsFeeExact(amountAtomic, bps, rounding = "floor", options = {}) {
  assertNonNegativeBigInt(amountAtomic, "amountAtomic");

  let bpsBigInt;
  if (typeof bps === "bigint") {
    bpsBigInt = bps;
  } else if (typeof bps === "number" && Number.isInteger(bps)) {
    bpsBigInt = BigInt(bps);
  } else {
    throw new TypeError("bps must be a BigInt or integer; floating-point values are rejected");
  }

  if (bpsBigInt < 0n || bpsBigInt > BPS_DENOMINATOR) {
    throw new RangeError("bps must be between 0 and 10000");
  }

  if (rounding !== "floor" && rounding !== "ceil") {
    throw new RangeError(`rounding must be "floor" or "ceil" (received "${rounding}")`);
  }

  const numerator = amountAtomic * bpsBigInt;
  const quotient = numerator / BPS_DENOMINATOR;
  const remainder = numerator % BPS_DENOMINATOR;

  if (options.rejectDust === true && remainder !== 0n) {
    throw new RangeError(`Dust rejected: non-zero bps remainder ${remainder.toString()}`);
  }

  const fee = rounding === "ceil" && remainder !== 0n ? quotient + 1n : quotient;
  const net = amountAtomic - fee;

  if (fee + net !== amountAtomic) {
    throw new Error("Conservation invariant violated");
  }

  return {
    gross: amountAtomic,
    fee,
    net,
    bps: bpsBigInt,
    remainder,
    rounding
  };
}

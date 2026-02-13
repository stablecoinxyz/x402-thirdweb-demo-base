/**
 * Demo CLI client that pays for protected resources using SBC on Base
 * via the thirdweb x402 protocol.
 *
 * Creates a minimal Wallet adapter around privateKeyToAccount to work
 * with wrapFetchWithPayment in a CLI context.
 */
import "dotenv/config";
import { createThirdwebClient } from "thirdweb";
import { baseSepolia } from "thirdweb/chains";
import { privateKeyToAccount } from "thirdweb/wallets";
import { wrapFetchWithPayment } from "thirdweb/x402";
import type { Wallet, Account } from "thirdweb/wallets";
import type { Chain } from "thirdweb/chains";

const secretKey = process.env.THIRDWEB_SECRET_KEY;
if (!secretKey) {
  console.error("THIRDWEB_SECRET_KEY is required");
  process.exit(1);
}

const privateKey = process.env.CLIENT_PRIVATE_KEY;
if (!privateKey) {
  console.error("CLIENT_PRIVATE_KEY is required (this is the payer wallet)");
  process.exit(1);
}

const client = createThirdwebClient({ secretKey });
const account = privateKeyToAccount({ client, privateKey: privateKey as `0x${string}` });

/**
 * Minimal Wallet adapter for CLI use with wrapFetchWithPayment.
 * Only implements the methods that wrapFetchWithPayment actually calls.
 */
function createCliWallet(account: Account, chain: Chain): Wallet {
  let currentChain = chain;
  return {
    id: "inApp" as any,
    getChain: () => currentChain,
    getAccount: () => account,
    switchChain: async (c: Chain) => { currentChain = c; },
    connect: async () => account,
    autoConnect: async () => account,
    disconnect: async () => {},
    subscribe: (() => () => {}) as any,
    getConfig: () => undefined as any,
  };
}

const wallet = createCliWallet(account, baseSepolia);
const SERVER_URL = process.env.SERVER_URL || "http://localhost:3002";

async function main() {
  console.log("=== x402 Thirdweb Client Demo (SBC on Base) ===\n");
  console.log(`Payer address: ${account.address}`);
  console.log(`Server URL: ${SERVER_URL}\n`);

  const fetchWithPay = wrapFetchWithPayment(fetch, client, wallet);

  // 1. Free endpoint
  console.log("1. Calling free endpoint...");
  try {
    const freeRes = await fetch(`${SERVER_URL}/`);
    const freeData = await freeRes.json();
    console.log("   Response:", freeData);
  } catch (e: any) {
    console.log("   Error:", e.message);
  }

  // 2. Paid endpoint (auto-handles 402 + payment)
  console.log("\n2. Calling paid endpoint (will auto-pay with SBC)...");
  try {
    const paidRes = await fetchWithPay(`${SERVER_URL}/paid`);
    console.log("   Status:", paidRes.status);
    const paidData = await paidRes.json();
    console.log("   Response:", JSON.stringify(paidData, null, 2));
  } catch (e: any) {
    console.log("   Error:", e.message);
  }
}

main().catch(console.error);

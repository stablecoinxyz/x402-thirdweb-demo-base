/**
 * Probe script to check if the thirdweb x402 facilitator supports SBC on Base.
 *
 * Tests:
 * 1. Query facilitator.supported() for Base chain
 * 2. Query facilitator.supported() for SBC token specifically
 * 3. Test facilitator.accepts() with SBC price config
 */
import "dotenv/config";
import { createThirdwebClient } from "thirdweb";
import { facilitator } from "thirdweb/x402";
import { baseSepolia } from "thirdweb/chains";
import { SBC_TOKEN_ADDRESS, SBC_DECIMALS, SBC_TOKEN_NAME, BASE_CHAIN_ID } from "./constants.js";

const secretKey = process.env.THIRDWEB_SECRET_KEY;
if (!secretKey) {
  console.error("THIRDWEB_SECRET_KEY is required in .env");
  process.exit(1);
}

const serverWalletAddress = process.env.SERVER_WALLET_ADDRESS;
if (!serverWalletAddress) {
  console.error("SERVER_WALLET_ADDRESS is required in .env");
  process.exit(1);
}

const client = createThirdwebClient({ secretKey });

const tw402 = facilitator({
  client,
  serverWalletAddress,
});

async function probe() {
  console.log("=== Thirdweb x402 Facilitator Probe ===\n");

  // 1. Query all supported on Base
  console.log("1. Querying supported payment kinds for Base (chainId: 8453)...");
  try {
    const baseSupported = await tw402.supported({ chainId: BASE_CHAIN_ID });
    console.log("   Supported kinds:", JSON.stringify(baseSupported, null, 2));
  } catch (e: any) {
    console.log("   Error:", e.message);
  }

  // 2. Query SBC specifically on Base
  console.log("\n2. Querying support for SBC token on Base...");
  try {
    const sbcSupported = await tw402.supported({
      chainId: BASE_CHAIN_ID,
      tokenAddress: SBC_TOKEN_ADDRESS,
    });
    console.log("   SBC supported:", JSON.stringify(sbcSupported, null, 2));
  } catch (e: any) {
    console.log("   Error:", e.message);
  }

  // 3. Test accepts() with SBC price
  console.log("\n3. Testing accepts() with SBC token price...");
  try {
    const merchantAddress = process.env.MERCHANT_ADDRESS || serverWalletAddress;
    const result = await tw402.accepts({
      resourceUrl: "https://example.com/test",
      method: "GET",
      network: baseSepolia,
      price: {
        amount: (BigInt(10) ** BigInt(SBC_DECIMALS)).toString(), // 1 SBC
        asset: {
          address: SBC_TOKEN_ADDRESS,
          decimals: SBC_DECIMALS,
          eip712: {
            name: SBC_TOKEN_NAME,
            version: "1",
            primaryType: "Permit",
          },
        },
      },
      payTo: merchantAddress,
    });
    console.log("   accepts() result status:", result.status);
    console.log("   Response body:", JSON.stringify(result.responseBody, null, 2));
  } catch (e: any) {
    console.log("   Error:", e.message);
  }

  // 4. Also query all supported (no chain filter) to see the full list
  console.log("\n4. Querying ALL supported payment kinds (no filter)...");
  try {
    const allSupported = await tw402.supported();
    const kinds = allSupported.kinds || [];
    console.log(`   Total kinds: ${kinds.length}`);
    // Show unique networks
    const networks = [...new Set(kinds.map((k: any) => k.network))];
    console.log(`   Unique networks: ${networks.length}`);
    // Find any base entries
    const baseEntries = kinds.filter((k: any) =>
      k.network?.includes("8453") || k.network?.includes("base")
    );
    console.log(`   Base-related entries: ${baseEntries.length}`);
    if (baseEntries.length > 0) {
      console.log("   Base entries:", JSON.stringify(baseEntries, null, 2));
    }
  } catch (e: any) {
    console.log("   Error:", e.message);
  }
}

probe().catch(console.error);

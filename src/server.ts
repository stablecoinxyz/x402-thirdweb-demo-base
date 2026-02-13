/**
 * Express server with x402 paywall using thirdweb facilitator + SBC on Base.
 *
 * Endpoints:
 *   GET /           - Free health check
 *   GET /paid       - Requires SBC payment via x402
 */
import "dotenv/config";
import express from "express";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { createThirdwebClient } from "thirdweb";
import { settlePayment, facilitator } from "thirdweb/x402";
import { baseSepolia } from "thirdweb/chains";
import { SBC_TOKEN_ADDRESS, SBC_DECIMALS, SBC_TOKEN_NAME } from "./constants.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const secretKey = process.env.THIRDWEB_SECRET_KEY;
if (!secretKey) {
  console.error("THIRDWEB_SECRET_KEY is required");
  process.exit(1);
}

const serverWalletAddress = process.env.SERVER_WALLET_ADDRESS;
if (!serverWalletAddress) {
  console.error("SERVER_WALLET_ADDRESS is required");
  process.exit(1);
}

const merchantAddress = process.env.MERCHANT_ADDRESS || serverWalletAddress;

const client = createThirdwebClient({ secretKey });

const vaultAccessToken = process.env.VAULT_ACCESS_TOKEN;

const tw402 = facilitator({
  client,
  serverWalletAddress,
  waitUntil: "confirmed",
  ...(vaultAccessToken && { vaultAccessToken }),
});

const app = express();
const PORT = process.env.PORT || 3002;

// CORS for dev (Vite dev server on different port)
app.use((_req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "*");
  res.header("Access-Control-Expose-Headers", "*");
  next();
});

// Serve web demo in production (after `cd web && npm run build`)
const webDist = join(__dirname, "..", "web", "dist");
app.use(express.static(webDist));

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "x402 thirdweb demo with SBC on Base" });
});

app.get("/paid", async (req, res) => {
  const paymentData =
    req.headers["payment-signature"] as string ||
    req.headers["x-payment"] as string;

  console.log("\n--- /paid request ---");
  console.log("  payment header present:", !!paymentData);
  if (paymentData) {
    console.log("  payment header length:", paymentData.length);
  }

  try {
    const result = await settlePayment({
      resourceUrl: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
      method: "GET",
      paymentData,
      payTo: merchantAddress,
      network: baseSepolia,
      price: {
        amount: (BigInt(10) ** BigInt(SBC_DECIMALS - 2)).toString(), // 0.01 SBC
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
      facilitator: tw402,
    });

    console.log("  settlePayment status:", result.status);
    console.log("  response headers:", JSON.stringify(result.responseHeaders, null, 2));
    if (result.status !== 200) {
      console.log("  response body:", JSON.stringify(result.responseBody, null, 2));
    }

    if (result.status === 200) {
      const receipt = result.paymentReceipt as Record<string, unknown>;
      console.log("  payment receipt:", JSON.stringify(receipt, null, 2));

      const payer = receipt.payer as string;

      for (const [key, value] of Object.entries(result.responseHeaders)) {
        res.setHeader(key, value);
      }
      res.json({
        data: "This is premium content paid with SBC on Base Sepolia!",
        receipt,
        explorer: `https://sepolia.basescan.org/address/${payer}#tokentxns`,
      });
    } else {
      res.status(result.status);
      for (const [key, value] of Object.entries(result.responseHeaders)) {
        res.setHeader(key, value);
      }
      res.json(result.responseBody);
    }
  } catch (e: any) {
    console.error("  Payment error:", e.message);
    console.error("  Full error:", JSON.stringify(e, Object.getOwnPropertyNames(e), 2));
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`x402 thirdweb demo server running on http://localhost:${PORT}`);
  console.log(`  SBC token: ${SBC_TOKEN_ADDRESS}`);
  console.log(`  Merchant:  ${merchantAddress}`);
  console.log(`  Network:   Base Sepolia (84532)`);
  console.log(`\nEndpoints:`);
  console.log(`  GET /      - Free health check`);
  console.log(`  GET /paid  - Requires 0.01 SBC payment`);
  console.log(`\nWeb demo:`);
  console.log(`  Dev:  cd web && npm run dev  (proxies /paid to this server)`);
  console.log(`  Prod: cd web && npm run build (served from /)`);
});

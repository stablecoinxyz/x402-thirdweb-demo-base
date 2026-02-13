/**
 * Express server with x402 paywall using thirdweb facilitator + SBC on Base.
 *
 * Endpoints:
 *   GET /           - Free health check
 *   GET /paid       - Requires SBC payment via x402
 */
import "dotenv/config";
import express from "express";
import { createThirdwebClient } from "thirdweb";
import { settlePayment, facilitator } from "thirdweb/x402";
import { base } from "thirdweb/chains";
import { SBC_TOKEN_ADDRESS, SBC_DECIMALS, SBC_TOKEN_NAME } from "./constants.js";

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

const tw402 = facilitator({
  client,
  serverWalletAddress,
  waitUntil: "confirmed",
});

const app = express();
const PORT = process.env.PORT || 3002;

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "x402 thirdweb demo with SBC on Base" });
});

app.get("/paid", async (req, res) => {
  const paymentData =
    req.headers["payment-signature"] as string ||
    req.headers["x-payment"] as string;

  try {
    const result = await settlePayment({
      resourceUrl: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
      method: "GET",
      paymentData,
      payTo: merchantAddress,
      network: base,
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

    if (result.status === 200) {
      // Set payment receipt headers
      for (const [key, value] of Object.entries(result.responseHeaders)) {
        res.setHeader(key, value);
      }
      res.json({
        data: "This is premium content paid with SBC on Base!",
        receipt: result.paymentReceipt,
      });
    } else {
      res.status(result.status);
      for (const [key, value] of Object.entries(result.responseHeaders)) {
        res.setHeader(key, value);
      }
      res.json(result.responseBody);
    }
  } catch (e: any) {
    console.error("Payment error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`x402 thirdweb demo server running on http://localhost:${PORT}`);
  console.log(`  SBC token: ${SBC_TOKEN_ADDRESS}`);
  console.log(`  Merchant:  ${merchantAddress}`);
  console.log(`  Network:   Base (8453)`);
  console.log(`\nEndpoints:`);
  console.log(`  GET /      - Free health check`);
  console.log(`  GET /paid  - Requires 0.01 SBC payment`);
});

# x402 Thirdweb Demo: SBC on Base Sepolia

Pay for API access with [SBC](https://sepolia.basescan.org/token/0xf9FB20B8E097904f0aB7d12e9DbeE88f2dcd0F16) (Stable Coin) on Base Sepolia using the [x402 protocol](https://portal.thirdweb.com/x402) and [thirdweb's hosted facilitator](https://portal.thirdweb.com/x402/facilitator).

## What is x402?

x402 turns the HTTP `402 Payment Required` status code into an actual payment flow:

1. Client requests a paid endpoint
2. Server responds with `402` + payment requirements (token, amount, chain)
3. Client signs an ERC-2612 permit and retries with the signature
4. Server forwards the signature to the facilitator, which settles on-chain
5. Client gets the content

The thirdweb facilitator handles all the on-chain settlement so you don't have to run your own infrastructure.

## What's in this repo

| Script | What it does |
|--------|-------------|
| `npm run probe` | Checks if the thirdweb facilitator supports SBC on Base Sepolia |
| `npm run server` | Express server with a paid endpoint (0.01 SBC per request) |
| `npm run client` | CLI client that auto-pays the server using a private key |
| `cd web && npm run dev` | Visual web demo - connect wallet, click to pay |

## Prerequisites

- Node.js 18+
- A [thirdweb account](https://thirdweb.com/dashboard) with a secret key
- A [server wallet](https://portal.thirdweb.com/engine/features/server-wallets) created in the thirdweb dashboard
- A vault access token for the server wallet
- SBC tokens on Base Sepolia (for the client/payer wallet) - get from [SBC Faucet](https://dashboard.stablecoin.xyz/faucet)

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```bash
# Get this from https://thirdweb.com/dashboard/settings/api-keys
THIRDWEB_SECRET_KEY=your-secret-key

# Create a server wallet at https://thirdweb.com/dashboard/engine
SERVER_WALLET_ADDRESS=0x...

# Vault access token for server wallet signing (from thirdweb dashboard → Wallets)
VAULT_ACCESS_TOKEN=vt_act_...

# Where payments go (defaults to SERVER_WALLET_ADDRESS if not set)
MERCHANT_ADDRESS=0x...

# Private key of the wallet that will pay (only needed for the client)
CLIENT_PRIVATE_KEY=0x...
```

### 3. Check SBC support

Run the probe to verify the facilitator supports SBC on Base Sepolia:

```bash
npm run probe
```

You should see output confirming SBC is recognized with `primaryType: "Permit"` and 6 decimals.

### 4. Start the server

```bash
npm run server
```

This starts an Express server on port 3002 with two endpoints:

- `GET /` - Free health check
- `GET /paid` - Returns premium content, costs 0.01 SBC

### 5. Make a paid request

In a separate terminal:

```bash
npm run client
```

The client will:
1. Hit the free endpoint (works normally)
2. Hit the paid endpoint, get a `402`, sign a permit, retry with payment, and get the content

## How It Works

### Server side

The server uses `settlePayment()` from the thirdweb SDK. When a request hits `/paid`:

- No payment header? Returns `402` with payment requirements
- Has payment header? Forwards it to the thirdweb facilitator for on-chain settlement
- Settlement confirmed? Returns the content

The price is configured as a custom ERC-20 token amount:

```typescript
price: {
  amount: "10000", // 0.01 SBC (6 decimals)
  asset: {
    address: "0xf9FB20B8E097904f0aB7d12e9DbeE88f2dcd0F16",
    decimals: 6,
    eip712: {
      name: "Stable Coin",
      version: "1",
      primaryType: "Permit",
    },
  },
}
```

### Client side

The client wraps `fetch` with `wrapFetchWithPayment()` which automatically:

1. Detects `402` responses
2. Parses the payment requirements from the response
3. Signs an ERC-2612 permit using the payer's private key
4. Retries the request with the signed payment header

### Payment flow diagram

```
Client                    Server                   Thirdweb Facilitator       Base Sepolia
  |                         |                              |                    |
  |--- GET /paid ---------->|                              |                    |
  |<-- 402 + requirements --|                              |                    |
  |                         |                              |                    |
  | [sign ERC-2612 permit]  |                              |                    |
  |                         |                              |                    |
  |--- GET /paid + sig ---->|                              |                    |
  |                         |--- verify + settle --------->|                    |
  |                         |                              |--- permit() ------>|
  |                         |                              |--- transferFrom -->|
  |                         |<-- settlement receipt -------|                    |
  |<-- 200 + content -------|                              |                    |
```

## SBC Token Details

| Property | Value |
|----------|-------|
| Name | Stable Coin |
| Address | `0xf9FB20B8E097904f0aB7d12e9DbeE88f2dcd0F16` |
| Chain | Base Sepolia (84532) |
| Decimals | 6 |
| Permit | ERC-2612 (EIP-712 domain version "1") |

## Adapting for Other Tokens

Any ERC-20 token that supports ERC-2612 `permit()` will work. Change the values in `src/constants.ts`:

```typescript
export const SBC_TOKEN_ADDRESS = "0xYourTokenAddress";
export const SBC_DECIMALS = 18; // your token's decimals
export const SBC_TOKEN_NAME = "Your Token Name"; // must match the on-chain EIP-712 domain name
```

To find your token's EIP-712 domain name, check the contract's `name()` function:

```bash
cast call 0xYourTokenAddress "name()(string)" --rpc-url https://sepolia.base.org
```

## Web Demo

A visual single-page app that lets you connect a wallet and pay for content in the browser.

### Setup

```bash
cd web
npm install
```

Create a `.env` file in the project root (or add to your existing one):

```bash
# Public client ID (NOT the secret key) - get from thirdweb dashboard
VITE_THIRDWEB_CLIENT_ID=your-client-id
```

### Run

```bash
# Terminal 1: Express server (handles /paid endpoint)
npm run server

# Terminal 2: Vite dev server (serves React app, proxies /paid)
cd web && npm run dev
```

Open http://localhost:5173 and:

1. Click **Connect Wallet** (MetaMask, Coinbase, etc. on Base Sepolia)
2. Click **Get Premium Content**
3. Sign the ERC-2612 permit in your wallet
4. See the response + settlement receipt

### Production Build

```bash
cd web && npm run build
```

The built files are served automatically by the Express server at `/`.

## License

ISC

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A demonstration of the **x402 protocol** using thirdweb's hosted facilitator for HTTP 402 Payment Required flows. Payments use the SBC (Stable Coin) ERC-20 token on **Base Sepolia** via ERC-2612 permit signatures settled on-chain by the facilitator.

## Architecture

**Monorepo** with two main parts:

- **`src/`** — Backend Express server + CLI client (TypeScript, run via `tsx`)
  - `server.ts` — Express server with x402 paywall middleware. `GET /paid` requires 0.01 SBC payment. Uses `settlePayment()` to validate payments via thirdweb facilitator.
  - `client.ts` — CLI demo that wraps `fetch` with `wrapFetchWithPayment()` for automatic 402 detection, permit signing, and retry.
  - `probe.ts` — Diagnostic tool to verify facilitator support for a token/chain combo.
  - `constants.ts` — SBC token address, decimals, chain ID.

- **`web/`** — React 19 + Vite frontend demo (separate `package.json`)
  - `App.tsx` — Uses thirdweb's `ConnectButton` for wallet connection and `useFetchWithPayment()` hook for browser-based payment flow.
  - Vite dev server proxies `/paid` to backend at `localhost:3002`.

**Payment flow:** Client → 402 response with requirements → client signs ERC-2612 permit → retries with payment header → server forwards to facilitator → on-chain settlement → content returned.

## Commands

### Setup
```
npm install            # Root dependencies
cd web && npm install  # Web dependencies (separate package.json)
```

### Running
```
npm run server   # Express server on port 3002
npm run client   # CLI payment demo (requires CLIENT_PRIVATE_KEY)
npm run probe    # Check facilitator support for SBC token
cd web && npm run dev   # Vite dev server on port 5173 (proxies /paid to backend)
```

### Web Build
```
cd web && npm run build    # TypeScript check + Vite production build → web/dist/
cd web && npm run preview  # Preview production build
```

There are no tests or linting configured.

## Environment Variables

Defined in `.env` (see `.env.example`):

- `THIRDWEB_SECRET_KEY` — Server-side thirdweb API secret key
- `SERVER_WALLET_ADDRESS` — Thirdweb Engine server wallet for signing
- `VAULT_ACCESS_TOKEN` — Vault access token for server wallet
- `MERCHANT_ADDRESS` — Payment recipient (optional, defaults to server wallet)
- `CLIENT_PRIVATE_KEY` — Payer private key (CLI demo only)
- `VITE_THIRDWEB_CLIENT_ID` — Public thirdweb client ID (frontend, `VITE_` prefix exposes to Vite)

## Key Token Config

SBC token is configured in both `src/constants.ts` and `web/src/constants.ts`:
- Address: `0xf9FB20B8E097904f0aB7d12e9DbeE88f2dcd0F16`
- Decimals: 6
- Chain: Base Sepolia (chain ID 84532)
- Payment amount: 0.01 SBC (10,000 raw units)

## Tech Stack

- TypeScript (ES2022 target, ESNext modules)
- Express 5 (backend)
- React 19 + Vite 6 (frontend)
- thirdweb SDK v5 (x402 protocol, wallet connection, payment hooks)

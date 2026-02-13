import { createThirdwebClient } from "thirdweb";
import {
  ThirdwebProvider,
  ConnectButton,
  useFetchWithPayment,
  useActiveWallet,
} from "thirdweb/react";
import { baseSepolia } from "thirdweb/chains";
import { THIRDWEB_CLIENT_ID, SBC_DECIMALS } from "./constants";

const client = createThirdwebClient({ clientId: THIRDWEB_CLIENT_ID });

function PaymentDemo() {
  const wallet = useActiveWallet();
  const { fetchWithPayment, isPending, error, data } = useFetchWithPayment(
    client,
    {
      maxValue: BigInt(10) ** BigInt(SBC_DECIMALS - 2), // 0.01 SBC
      parseAs: "json",
      theme: "dark",
    },
  );

  return (
    <main>
      <section className="how-it-works">
        <h2>How x402 Works</h2>
        <ol>
          <li>You click "Get Premium Content"</li>
          <li>Server responds 402 Payment Required</li>
          <li>Your wallet signs an SBC permit</li>
          <li>Facilitator settles on-chain</li>
          <li>You get the content</li>
        </ol>
        <p className="cost">Cost: 0.01 SBC on Base Sepolia</p>
      </section>

      {!wallet ? (
        <p className="connect-prompt">Connect your wallet to get started</p>
      ) : (
        <button
          className="pay-button"
          onClick={() => fetchWithPayment("/paid")}
          disabled={isPending}
        >
          {isPending ? "Processing..." : "Get Premium Content"}
        </button>
      )}

      {error && (
        <div className="result error">
          <strong>Error:</strong> {error.message}
        </div>
      )}

      {data != null && (() => {
        const d = data as Record<string, unknown>;
        const receipt = d.receipt as Record<string, unknown> | undefined;
        const explorer = d.explorer as string | undefined;
        return (
          <div className="result success">
            <p><strong>{d.data as string}</strong></p>
            {receipt && (
              <p className="receipt-detail">
                Payer: {receipt.payer as string}<br />
                Network: {receipt.network as string}
              </p>
            )}
            {explorer && (
              <p>
                <a href={explorer} target="_blank" rel="noopener noreferrer" className="explorer-link">
                  View token transfers on BaseScan
                </a>
              </p>
            )}
          </div>
        );
      })()}
    </main>
  );
}

export default function App() {
  return (
    <ThirdwebProvider>
      <div className="app">
        <header>
          <h1>SBC x402 Demo</h1>
          <ConnectButton client={client} chain={baseSepolia} />
        </header>
        <PaymentDemo />
      </div>
    </ThirdwebProvider>
  );
}

# Slowmail

Pen pals, the slow way. You write a letter, it is locked in your browser so only one other person can read it, and it arrives in one, three or seven days. The posting is recorded on BOT Chain.

**Contract (BOT Chain mainnet, chain ID 677):** _not deployed yet. Paste the address here and in `src/config.ts`._

## How it works

1. You pin a postcard: a nickname, three things you like, one thing to be asked about.
2. You ask someone if you may write. Nothing can be sent until they say yes.
3. You write. The letter is encrypted in your browser.
4. You press **Post it** and confirm in MetaMask. The contract records who, to whom, when, and the arrival day.
5. Otto walks the letter across the map. On arrival day, the other person opens it.

There is also a practice letterbox at `/app`. It needs no wallet, uses made-up pen pals, and lets you skip days.

## What is private, and what isn't

| Who | Can see |
| --- | --- |
| You and your pen pal | The letter |
| Anyone looking at BOT Chain | That one address posted to another, the dates, who asked whom and the one line they asked with, and who blocked whom |
| Our storage | A locked file |
| The curator | One letter, and only if the person who received it reports it |

Things to know:

- **The wait is a promise kept by this website, not by maths.** The recipient's key can open a letter early if they use their own tools. Nobody else can open it at all.
- Your letter key comes from a wallet signature, or from a recovery file if your wallet can't sign the same way twice. Lose both and your letters can't be read again.
- Letters can't be taken back once posted.

## Run it

You need Node 22.

```sh
npm install
npm run dev      # the website, at http://localhost:5173
npm test         # contract, encryption and Worker tests
npm run build    # makes dist/
```

`npm run e2e` runs two pen pals through the whole story in real browsers, on a local chain. It needs Playwright with Chromium.

## Put it live

Do these in order. Try everything on testnet first.

### 1. The contract

With [Remix](https://remix.ethereum.org):

1. Paste in `contracts/SlowPost.sol`.
2. Compiler `0.8.28`. Under Advanced: EVM version `paris`, optimization on, `200` runs.
3. In Deploy, choose **Injected Provider - MetaMask**.
4. Deploy on BOT Chain Testnet (chain ID 968, RPC `https://rpc.bohr.life`). Test coins: [faucet](https://faucet.botchain.ai/basic).
5. Try the site against it, then deploy again on mainnet (chain ID 677, RPC `https://rpc.botchain.ai`).

Deploying takes about 2.2 million gas. That was 0.044 BOT at 20 gwei. The gas price moves, so check the number MetaMask shows.

The wallet that deploys is the **curator**: it can take cards off the rack and read reported letters. That can't be moved to another wallet later.

Prefer a command? `PRIVATE_KEY=... npm run deploy -- testnet`. Never save the key in a file here.

### 2. The Worker (stores locked letters and checks postcards)

```sh
npx wrangler login
cd worker
npx wrangler kv namespace create STORE    # paste the id into wrangler.jsonc
npx wrangler secret put PINATA_JWT        # optional: also keeps copies on IPFS
```

In `worker/wrangler.jsonc`, set `ALLOWED_ORIGINS` to your site's address and `CURATOR` to the deploying wallet. Then, from the project folder: `npm run worker:deploy`.

The Pinata key lives only in Cloudflare. It is never in this repo or in the website.

### 3. The website

1. Put the mainnet address in `src/config.ts`. That one constant feeds the app and the footer.
2. Push to GitHub. In Settings → Pages, choose **GitHub Actions** as the source.
3. In Settings → Secrets and variables → Actions → **Variables**, add `VITE_WORKER` with your Worker's address and `VITE_SITE` with the website's full address (so shared links show a picture).
4. Add your domain in Settings → Pages. Without one, also add the variable `VITE_BASE` with `/your-repo-name/`.

To try testnet locally:

```sh
VITE_NETWORK=testnet VITE_CONTRACT=0x... VITE_WORKER=https://... npm run dev
```

### 4. Before you tell anyone

- Pin a card from the curator wallet. Reports are locked for that card's key, so **reports can't be sent until it exists**.
- Pin a few cards from real friends. An empty rack is a lonely place.
- Send yourself a one-day letter between two wallets, on mainnet, and wait for it.

## What's where

| Folder | What |
| --- | --- |
| `contracts/` | SlowPost.sol, and its compiled form |
| `worker/` | The Cloudflare Worker |
| `src/site/`, `src/app/` | The website and the app |
| `src/lib/` | Encryption, chain, rules for postcards |
| `scripts/rive/` | Draws Otto and writes `otto.riv` (`npm run otto`) |

## Credits

- *Mary Magdalen Writing a Letter*, Master of the Female Half-Lengths, and *A Girl Writing a Letter*, Suzuki Harunobu. The Metropolitan Museum of Art, Open Access (CC0).
- Fonts: Geist, JetBrains Mono, Newsreader, La Belle Aurore (SIL Open Font License).
- Map: Natural Earth (public domain).
- BOT Chain mark: from the official brand kit.

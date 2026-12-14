# Assignment 13 — EIP-3009 Transfer With Authorization (ethers.js)

## Ye assignment kya hai?

**Analogy:** Signed cheque. Tum cheque par likhte ho: kis ko, kitne paisay, kab
se kab tak valid hai, aur ek unique cheque number (nonce) — phir signature kar
dete ho. Cheque koi aur shakhs bank ja kar cash kara sakta hai, gas (bank ka
chakkar) us ka lagta hai, tumhara nahi. Aur cheque sirf **ek dafa** cash hota
hai, dobara le jao to bank mana kar deta hai.

EIP-3009 bilkul yehi hai, aur ye asal **Sepolia USDC** par chalta hai:

- USDC contract: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`
- Holder (tumhari USDC wali wallet) EIP-712 typed data sign karti hai — ye
  EIP-191/EIP-712 wali signing hi hai, bas data structured hai
- Dusri wallet Etherscan se `transferWithAuthorization` submit karke gas deti hai
- Wahi authorization dobara submit karo to revert — sirf ek dafa

Koi apna contract nahi banana, USDC ka contract pehle se Sepolia par hai.

## Files

- `eip3009.js` — sign mode (main) + optional submit mode
- `package.json` — ethers.js dependency
- `.env.example` — values ki misaal

## Step 1: Setup

Folder ke andar, ek ek line:

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
notepad .env
```

`.env` mein bharo:

- `HOLDER_PRIVATE_KEY` — jis wallet mein Sepolia USDC hain
- `RECIPIENT_ADDRESS` — jise USDC milne hain
- `AMOUNT_USDC=1` — kitne USDC (1 rakho)

**WARNING:** Private keys kabhi chat mein mat bhejo, GitHub par mat daalo.
`.env` `.gitignore` mein hai, push nahi hogi.

## Step 2: Sign karo

```bash
node --env-file=.env eip3009.js sign
```

Output mein saari values saaf table mein aayengi — `from`, `to`, `value`,
`validAfter`, `validBefore`, `nonce`, `v`, `r`, `s` — aur `authorization.json`
mein save bhi ho jayengi. `Valid: true` aana chahiye, matlab signature sahi hai.

**NOTE:** Signature `validBefore` par expire ho jata hai (1 ghanta). Etherscan
par submit karne se theek pehle fresh sign karo.

## Step 3: Etherscan par submit karo (dusri wallet se)

1. Ye link kholo:
   https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238#writeProxyContract
   (USDC ek proxy hai, is liye tab ka naam **"Write as Proxy"** hoga.)
2. **Connect to Web3** par click karke MetaMask mein **dusri wallet** (relayer)
   connect karo — is wallet mein gas ke liye thora Sepolia ETH hona chahiye.
   Holder wali wallet connect mat karna, warna gas bhi usi ka lagega aur
   assignment ka point khatam ho jayega.
3. List mein **`transferWithAuthorization`** function dhoondo.
4. Script ke output se values copy-paste karo: `from`, `to`, `value`,
   `validAfter`, `validBefore`, `nonce`, `v`, `r`, `s`.
5. **Write** par click karo, MetaMask mein confirm karo.

## Step 4: Check karo

- Transaction confirm hone ke baad recipient ka USDC balance 1 USDC barh jana
  chahiye (Etherscan par recipient ka address khol kar token balance dekho, ya
  MetaMask mein).
- Holder ka balance 1 USDC kam ho jayega.
- **Replay check:** Wahi values dobara Etherscan se submit karo — transaction
  revert hogi, kyunke nonce use ho chuka hai. Yehi "authorization sirf ek
  dafa" ka saboot hai.

## Optional: script se submit

Etherscan ki bajaye dusri wallet se yahin se bhi submit ho sakta hai. `.env`
mein `RELAYER_PRIVATE_KEY` bhar kar:

```bash
node --env-file=.env eip3009.js submit
```

Ye tx hash aur pehle/baad ke balances print karega. Dobara chalao ge to revert
hoga.

## Assignment checklist

- [x] Holder ne recipient, amount, validity window aur unique nonce sign kiya
- [ ] Dusri wallet ne Etherscan se submit karke gas diya
- [ ] Recipient ka USDC balance barha
- [ ] Wahi authorization dobara submit ki — revert hua (sirf ek dafa)

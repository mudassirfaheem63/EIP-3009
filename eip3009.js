const { ethers } = require("ethers");
const fs = require("fs");

// =====================================================
// Assignment 13: EIP-3009 — Transfer With Authorization
// Real Sepolia USDC par kaam karta hai.
// Holder sign karta hai (gas nahi lagta), dusra wallet
// Etherscan se transferWithAuthorization submit karta hai.
// =====================================================

const USDC_ADDRESS = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"; // Sepolia USDC (Circle)
const CHAIN_ID = 11155111; // Sepolia

// EIP-712 domain — USDC contract ke andar jo domain hai, bilkul wahi.
const domain = {
    name: "USDC",
    version: "2",
    chainId: CHAIN_ID,
    verifyingContract: USDC_ADDRESS,
};

// EIP-3009 typed data ki shakal.
const types = {
    TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
    ],
};

const USDC_ABI = [
    "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
    "function balanceOf(address account) view returns (uint256)",
    "function authorizationState(address authorizer, bytes32 nonce) view returns (bool)",
];

async function sign() {
    const holderKey = process.env.HOLDER_PRIVATE_KEY;
    const recipient = process.env.RECIPIENT_ADDRESS;
    const amountUsdc = process.env.AMOUNT_USDC || "1";

    if (!holderKey || !recipient) {
        console.error("ERROR: .env mein HOLDER_PRIVATE_KEY aur RECIPIENT_ADDRESS bharo.");
        process.exit(1);
    }

    const holder = new ethers.Wallet(holderKey);

    const now = Math.floor(Date.now() / 1000);
    const authorization = {
        from: holder.address,
        to: recipient,
        value: ethers.parseUnits(amountUsdc, 6), // USDC ke 6 decimals hain
        validAfter: now - 60, // 1 minute pehle se valid
        validBefore: now + 3600, // 1 ghante baad expire
        nonce: ethers.hexlify(ethers.randomBytes(32)), // unique nonce, sirf ek dafa chalega
    };

    console.log("\n========== HOLDER (sign karne wala) ==========");
    console.log("From:      ", authorization.from);
    console.log("To:        ", authorization.to);
    console.log("Amount:    ", amountUsdc, "USDC");

    // EIP-712 typed data sign — yehi EIP-191/EIP-712 wali signing hai,
    // bas data structured hai (cheque par likhi hui tafseel ki tarah).
    const signature = await holder.signTypedData(domain, types, authorization);
    const sig = ethers.Signature.from(signature);

    // Khud verify karke dekho ke signature sahi hai
    const recovered = ethers.verifyTypedData(domain, types, authorization, signature);
    console.log("\n========== SELF VERIFY ==========");
    console.log("Recovered:", recovered);
    console.log("Valid:    ", recovered === authorization.from);

    const output = {
        from: authorization.from,
        to: authorization.to,
        value: authorization.value.toString(),
        validAfter: authorization.validAfter.toString(),
        validBefore: authorization.validBefore.toString(),
        nonce: authorization.nonce,
        v: sig.v,
        r: sig.r,
        s: sig.s,
    };

    fs.writeFileSync("authorization.json", JSON.stringify(output, null, 2));

    console.log("\n==================================================");
    console.log(" ETHERSCAN par transferWithAuthorization mein ye values daalo:");
    console.log("==================================================");
    console.log("from:        ", output.from);
    console.log("to:          ", output.to);
    console.log("value:       ", output.value, `(${amountUsdc} USDC)`);
    console.log("validAfter:  ", output.validAfter);
    console.log("validBefore: ", output.validBefore,
        `(expire: ${new Date(authorization.validBefore * 1000).toLocaleString()})`);
    console.log("nonce:       ", output.nonce);
    console.log("v:           ", output.v);
    console.log("r:           ", output.r);
    console.log("s:           ", output.s);
    console.log("==================================================");
    console.log("\nYehi values authorization.json mein bhi save ho gayi hain.");
    console.log("NOTE: Signature 1 ghante mein expire ho jayega,");
    console.log("Etherscan par submit karne se theek pehle fresh sign karo.");
}

async function submit() {
    // Optional raasta: Etherscan ki bajaye dusri wallet se yahin submit karna.
    const relayerKey = process.env.RELAYER_PRIVATE_KEY;
    const rpcUrl = process.env.RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";

    if (!relayerKey) {
        console.error("ERROR: .env mein RELAYER_PRIVATE_KEY bharo (dusri wallet, gas wali).");
        process.exit(1);
    }
    if (!fs.existsSync("authorization.json")) {
        console.error("ERROR: Pehle sign chalao: node --env-file=.env eip3009.js sign");
        process.exit(1);
    }

    const auth = JSON.parse(fs.readFileSync("authorization.json", "utf8"));
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const relayer = new ethers.Wallet(relayerKey, provider);
    const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, relayer);

    console.log("\n========== SUBMIT (relayer gas de raha hai) ==========");
    console.log("Relayer:", relayer.address);

    const used = await usdc.authorizationState(auth.from, auth.nonce);
    if (used) {
        console.log("WARNING: Ye authorization pehle hi use ho chuki hai, dobara revert hogi.");
    }

    const fromBefore = await usdc.balanceOf(auth.from);
    const toBefore = await usdc.balanceOf(auth.to);
    console.log("From balance pehle:", ethers.formatUnits(fromBefore, 6), "USDC");
    console.log("To balance pehle:  ", ethers.formatUnits(toBefore, 6), "USDC");

    const tx = await usdc.transferWithAuthorization(
        auth.from, auth.to, auth.value, auth.validAfter, auth.validBefore,
        auth.nonce, auth.v, auth.r, auth.s
    );
    console.log("Tx hash:", tx.hash);
    await tx.wait();
    console.log("Tx confirm ho gayi.");

    const fromAfter = await usdc.balanceOf(auth.from);
    const toAfter = await usdc.balanceOf(auth.to);
    console.log("From balance baad mein:", ethers.formatUnits(fromAfter, 6), "USDC");
    console.log("To balance baad mein:  ", ethers.formatUnits(toAfter, 6), "USDC");
    console.log("\nDobara submit karoge to revert hoga — authorization sirf ek dafa chalti hai.");
}

async function main() {
    const mode = process.argv[2] || "sign";
    if (mode === "sign") {
        await sign();
    } else if (mode === "submit") {
        await submit();
    } else {
        console.error("Usage: node --env-file=.env eip3009.js sign|submit");
        process.exit(1);
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});

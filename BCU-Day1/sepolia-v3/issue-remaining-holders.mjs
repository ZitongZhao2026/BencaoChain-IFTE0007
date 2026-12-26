import { ethers } from "ethers";
import fs from "fs";

const RPC_URLS = [
  "https://ethereum-sepolia-rpc.publicnode.com",
  "https://rpc.sepolia.org",
  "https://1rpc.io/sepolia"
];

async function getProvider() {
  for (const url of RPC_URLS) {
    try {
      const p = new ethers.JsonRpcProvider(url);
      await p.getBlockNumber();
      return p;
    } catch (e) {}
  }
  throw new Error("All Sepolia RPC endpoints failed.");
}

async function main() {
  const pk = process.env.ISSUER_PRIVATE_KEY;
  if (!pk) throw new Error("请填入 ISSUER_PRIVATE_KEY");

  const proposal = JSON.parse(fs.readFileSync("Sepolia/04-proposal/proposal.json", "utf8"));
  const provider = await getProvider();
  const wallet = new ethers.Wallet(pk.trim(), provider);

  const abi = [
    "function award(address) view returns (uint256 base, uint256 reward, bool claimed)",
    "function balanceOf(address account, uint256 id) view returns (uint256)",
    "function cumulative() view returns (uint256)",
    "function issue(address who, uint256 base, uint256 reward, bytes32 req, bytes32 awardsHash, bytes32 proofHash, uint256 version, uint256 deadline) external"
  ];
  const contract = new ethers.Contract(proposal.contract, abi, wallet);

  const candidates = [
    { name: "Team Alice", address: "0xd000291F6B839C51D9581cDb277E602D240fCcf3" },
    { name: "Team Bob",   address: "0x12D2c18B32CA3280fe81A912FC8197281828c31f" },
    { name: "Team Carol", address: "0x3BB0218cEfC019411fF4a794ba631AEe849E872b" },
    { name: "Buyer (D)",  address: "0x51eB393d83A197b488A286D8b0E71C2d73dc046f" }
  ];

  const txs = [];
  for (const c of candidates) {
    const info = await contract.award(c.address);
    if (info.base > 0n && !info.claimed) {
      const reqId = ethers.keccak256(ethers.toUtf8Bytes(`BencaoChain-G1-03-${c.name}-20261225`));
      console.log(`Issuing to ${c.name} (${c.address}): Base=${info.base}, Reward=${info.reward}...`);
      const tx = await contract.issue(
        c.address,
        info.base,
        info.reward,
        reqId,
        proposal.schedule,
        proposal.proof,
        1,
        1798891200
      );
      console.log(`Broadcast tx: ${tx.hash}`);
      const receipt = await tx.wait(1);
      txs.push({
        recipientName: c.name,
        recipientAddress: c.address,
        base101: info.base.toString(),
        reward102: info.reward.toString(),
        requestId: reqId,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
      });
    } else {
      console.log(`Skipping ${c.name} (claimed=${info.claimed}, base=${info.base})`);
    }
  }

  const finalBalances = [];
  for (const c of candidates) {
    finalBalances.push({
      name: c.name,
      address: c.address,
      base101: (await contract.balanceOf(c.address, 101)).toString(),
      reward102: (await contract.balanceOf(c.address, 102)).toString()
    });
  }

  const summary = {
    contract: proposal.contract,
    totalCumulativeIssued: (await contract.cumulative()).toString(),
    newIssuanceTransactions: txs,
    allParticipantBalances: finalBalances
  };

  fs.writeFileSync("Sepolia/13-approved-issuance/04-multi-holder-issuance.json", JSON.stringify(summary, null, 2));
  console.log("ALL DONE! Summary:", JSON.stringify(summary, null, 2));
}

main().catch(console.error);

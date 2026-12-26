import { ethers } from "ethers";
import fs from "fs";
import path from "path";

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
  if (!pk) throw new Error("请先在终端运行 export ISSUER_PRIVATE_KEY=你的私钥");

  const proposal = JSON.parse(fs.readFileSync("Sepolia/04-proposal/proposal.json", "utf8"));
  const provider = await getProvider();
  const wallet = new ethers.Wallet(pk.trim(), provider);

  if (wallet.address.toLowerCase() !== proposal.issuer.toLowerCase()) {
    throw new Error(`私钥地址 (${wallet.address}) 与合约 issuer (${proposal.issuer}) 不匹配！`);
  }

  const abi = [
    "function balanceOf(address account, uint256 id) view returns (uint256)",
    "function cumulative() view returns (uint256)",
    "function liveLimit() view returns (uint256)",
    "function used(bytes32) view returns (bool)"
  ];
  const contract = new ethers.Contract(proposal.contract, abi, provider);

  const outDir = "Sepolia/13-approved-issuance";
  fs.mkdirSync(outDir, { recursive: true });

  // 1. 抓取执行前链上状态
  const blockBefore = await provider.getBlockNumber();
  const beforeState = {
    blockNumber: blockBefore,
    aliceBase101: (await contract.balanceOf(proposal.alice, 101)).toString(),
    aliceReward102: (await contract.balanceOf(proposal.alice, 102)).toString(),
    cumulativeIssued: (await contract.cumulative()).toString(),
    liveLimit: (await contract.liveLimit()).toString(),
    requestUsed: await contract.used(proposal.request)
  };
  fs.writeFileSync(path.join(outDir, "01-before-state.json"), JSON.stringify(beforeState, null, 2));
  console.log("Before state recorded:", beforeState);

  // 2. 记录人类审批官的明确授权意图
  const approvalRecord = {
    mode: "HUMAN_APPROVED_EXECUTION",
    executionAuthorized: true,
    approverAddress: wallet.address,
    approvedAtUTC: new Date().toISOString(),
    targetContract: proposal.contract,
    method: proposal.method,
    callDigest: proposal.callDigest,
    request: proposal.request,
    recipient: proposal.alice,
    allocation: proposal.allocation
  };
  fs.writeFileSync(path.join(outDir, "02-human-approval.json"), JSON.stringify(approvalRecord, null, 2));

  // 3. 发送交易并等待上链确认
  console.log("Sending approved transaction to Sepolia...");
  const tx = await wallet.sendTransaction({
    to: proposal.contract,
    data: proposal.calldata,
    value: 0n
  });
  console.log("Transaction broadcast! Hash:", tx.hash);
  const receipt = await tx.wait(1);

  // 4. 抓取执行后链上状态
  const afterState = {
    blockNumber: receipt.blockNumber,
    aliceBase101: (await contract.balanceOf(proposal.alice, 101)).toString(),
    aliceReward102: (await contract.balanceOf(proposal.alice, 102)).toString(),
    cumulativeIssued: (await contract.cumulative()).toString(),
    liveLimit: (await contract.liveLimit()).toString(),
    requestUsed: await contract.used(proposal.request)
  };

  const verifiedReceipt = {
    network: "Ethereum Sepolia (11155111)",
    contract: proposal.contract,
    txHash: receipt.hash,
    etherscanUrl: `https://sepolia.etherscan.io/tx/${receipt.hash}`,
    blockNumber: receipt.blockNumber,
    status: receipt.status,
    gasUsed: receipt.gasUsed.toString(),
    beforeState,
    afterState
  };
  fs.writeFileSync(path.join(outDir, "03-verified-receipt.json"), JSON.stringify(verifiedReceipt, null, 2));
  console.log("SUCCESS! Verified receipt saved:", verifiedReceipt);
}

main().catch(console.error);

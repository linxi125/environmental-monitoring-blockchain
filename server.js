const express = require("express");
const cors = require("cors");
const { Gateway, Wallets } = require("fabric-network");
const { BlockDecoder } = require('fabric-common');

const fs = require("fs");
const path = require("path");
const app = express();
app.use(cors());
app.use(express.json());

async function connectToBlockchain(org) {
  // 设置钱包路径，连接配置等
  const ccpPath = path.resolve(
    __dirname,
    `../organizations/peerOrganizations/${org}.example.com/connection-${org}.json`
  );
  const ccp = JSON.parse(fs.readFileSync(ccpPath, "utf8"));

  // 创建钱包
  const wallet = await Wallets.newFileSystemWallet("./wallet");
  const credPath = path.resolve(
    __dirname,
    `../organizations/peerOrganizations/${org}.example.com/users/User1@${org}.example.com`

  );
  const certificate = fs
    .readFileSync(
      path.join(credPath, `/msp/signcerts/User1@${org}.example.com-cert.pem`) // 动态证书
    )
    .toString();
  const privateKey = fs
    .readFileSync(path.join(credPath, "/msp/keystore/priv_sk"))
    .toString();
  const identity = {
    credentials: {
      certificate,
      privateKey,
    },
    mspId: `Org${org.slice(3)}MSP`, // 动态生成 OrgXMSP
    type: "X.509",
  };
  await wallet.put(`appUser${org}`, identity);
  // 创建 Gateway 连接
  const gateway = new Gateway();
  const userName = `appUser${org}`;
  let connectionOptions = {
    identity: userName,
    wallet: wallet,
    discovery: { enabled: true, asLocalhost: true },
  };
  await gateway.connect(ccp, connectionOptions);
  console.log("Connect to Fabric gateway.");
  // 连接到通道并获取智能合约引用
  const network = await gateway.getNetwork("mychannel");
  const contract = network.getContract("basic");

  return { wallet, gateway, contract, network };
}

app.post("/init", async (req, res) => {
  try {
    const { org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    await contract.submitTransaction("InitLedger");
    console.log(
      `Transaction init`
    );
    await gateway.disconnect();
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error}`);
    res.status(500).json({ error: error.toString() });
  }
});

app.post("/query", async (req, res) => {
  try {
    const { org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.evaluateTransaction("GetAllAssets");
    console.log(
      `Transaction has been evaluated, result is: ${result.toString()}`
    );
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error}`);
    res.status(500).json({ error: error.toString() });
  }
});

app.post("/create", async (req, res) => {
  try {
    const { id, filename, ipfscid, geohash, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    const geohashJSON = JSON.stringify(geohash);
    // 调用智能合约
    let result = await contract.submitTransaction("CreateAsset", id, filename, ipfscid, geohashJSON);
    console.log(
      `Transaction has been evaluated, result is: ${result.toString()}`
    );
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error}`);
    res.status(500).json({ error: error.toString() });
  }
});

app.post("/del", async (req, res) => {
  try {
    const { id, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("DeleteAsset", id);
    console.log(`delete result is: ${result.toString()}`);
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error}`);
    res.status(500).json({ error: error.toString() });
  }
});

app.post("/download", async (req, res) => {
  try {
    const { id, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("DownloadAsset", id);
    console.log(`download result is: ${result.toString()}`);
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 请求的路由
// 发起访问请求
app.post('/access', async (req, res) => {
  try {
    const { id, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("RequestAccess", id);
    await gateway.disconnect();
    res.status(200).json({ message: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 获取待审批请求
app.post('/pending', async (req, res) => {
  try {
    const { org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    const result = await contract.evaluateTransaction('GetAllRequests');
    console.log(
      `Transaction has been evaluated, result is: ${result.toString()}`
    );
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 审批请求
app.post("/approve", async (req, res) => {
  try {
    const { id, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("ApproveRequest", id);
    await gateway.disconnect();
    res.status(200).json({ result: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 拒绝请求
app.post('/reject', async (req, res) => {
  try {
    const { id, org } = req.body;
    console.log(org);
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("RejectRequest", id);
    await gateway.disconnect();
    res.status(200).json({ message: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 溯源请求
app.post('/trace', async (req, res) => {
  try {
    const { id, org } = req.body;
    const { wallet, gateway, contract } = await connectToBlockchain(org);
    let result = await contract.submitTransaction("TraceAllHistory", id);
    console.log(result.toString());
    await gateway.disconnect();
    res.status(200).json({ message: result.toString() });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

// 文件溯源请求
app.post('/file', async (req, res) => {
  try {
    const { txId, org } = req.body;
    console.log(txId);
    const { wallet, gateway, contract, network } = await connectToBlockchain(org);
    const qsccContract = network.getContract('qscc');

    const resultBuffer = await qsccContract.evaluateTransaction('GetTransactionByID', 'mychannel', txId);
    const transaction = BlockDecoder.decodeTransaction(resultBuffer);
    const header = transaction.transactionEnvelope.payload.header;
    const data = transaction.transactionEnvelope.payload.data.actions[0].payload.action.proposal_response_payload.extension.results.ns_rwset[1].rwset.writes[0];
    console.log(data);
    const parsedTx = {
      txId: header.channel_header.tx_id,
      timestamp: header.channel_header.timestamp, // 直接使用 ISO 字符串
      creatorMSP: header.signature_header.creator.mspid,
      delete: data.is_delete,
      details: data.value.toString()
    };
    await gateway.disconnect();
    res.status(200).json({ message: parsedTx });
  } catch (error) {
    console.error(`Failed to evaluate transaction: ${error.toString()}`);
    res.status(500).json({ error: error.toString() });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

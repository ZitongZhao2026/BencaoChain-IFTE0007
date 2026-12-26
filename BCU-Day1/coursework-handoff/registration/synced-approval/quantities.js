// MetaMask may return the pending nonce as a native safe integer.
// Keep the public node encodings strict. This adapter is for the wallet boundary only.
function walletQuantity(value) {
 if (typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0))return BigInt(value);
 if (typeof value==='string'&&/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/.test(value))return BigInt(value);
 throw Error('钱包返回的数量格式不合法');
}

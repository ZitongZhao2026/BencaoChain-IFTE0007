// Passing no arguments is offline. A separate authorisation is required for the live diagnostic.
import {openReview,status} from './review.mjs';
const args=process.argv.slice(2);
if(!args.length)console.log(JSON.stringify(status(),null,2));
else {
  if(args.length!==1 || args[0]!=='--read-only-candidate')throw Error('unsupported option');
  // Historical diagnostic limits only. These are neither live quotes nor spending authority.
  const s=openReview({gasLimit:737070,maxFeePerGas:'2000000000',maxPriorityFeePerGas:'1000000000',
    maxCostWei:'1474140000000000'},'READ_ONLY_SEPOLIA_G1_03');
  const cancel=()=>s.cancel();
  process.once('SIGINT',cancel);
  process.once('SIGTERM',cancel);
  try{
    const a=await s.preview();
    console.log(JSON.stringify({stage:'PREVIEW_ONLY',session:a.session,block:a.anchor.number,executionAuthorized:false}));
    // Both stages use the reader’s shared pacing clock.
    const {review:b}=await s.refresh(a.firstDigest);
    console.log(JSON.stringify({stage:'READ_ONLY_CHECK_COMPLETE',first:b.first.number,second:b.second.number,
      tip:b.tip.number,observed:b.current,executionAuthorized:false},null,2));
  }finally{
    s.cancel();process.off('SIGINT',cancel);process.off('SIGTERM',cancel);
  }
}

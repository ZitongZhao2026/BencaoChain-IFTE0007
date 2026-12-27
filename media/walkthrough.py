"""Run from the extracted root on macOS with Daniel, reportlab, Poppler and FFmpeg.
Writes the narrated walkthrough to a fresh output directory specified by the caller."""
import sys,json,subprocess as sp,os,shutil
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor as C
from reportlab.pdfbase import pdfmetrics as metrics
from reportlab.pdfbase.ttfonts import TTFont
root=Path.cwd();w=Path(sys.argv[1]).resolve();w.mkdir(exist_ok=True);ff=os.environ.get('FFMPEG','ffmpeg')
ev=root/'Sepolia/13-approved-issuance'
tx=json.loads((ev/'05-chain-replay.json').read_text())['transactions']
assert [x['post'][0] for x in tx]==[20,49,75]
rows=[]
def add(tag,title,items,note,source,voice): rows.append((tag,title,items,note,source,voice))
add('THE ASSET','What does a holder own?',[('One BCU','One hour of G1 graphics processor service'),('Issuer','National Compute Trust owes the service'),('Centres A to D','Retain the hardware and deliver the work'),('Research teams','Book separately within the service window')],'A team can transfer spare rights before booking.','BCU-Day1/lifecycle/Lifecycle.sol','A research team has a delayed dataset. A second team has data but no computing time. One B C U gives its holder the right to request one hour of computing service.')
add('SUPPLY','Why can only 75 units be issued?',[('Physical capacity','4 centres × 25 hours = 100 hours'),('One-centre reserve','100 less the largest centre leaves 75'),('Financial backing','£300 held for service at £4 per hour'),('Token classes','101   Base is protected      102   Reward can trade')],'A £50 deposit supports each centre. Spending a unit never resets the cap.','BCU-Day1/sepolia-v3/backing.json','Four centres provide a hundred hours. Reserving one centre for failure leaves seventy five. The simulated service budget supports the same number. Only reward units can be sold.')
add('AGENT REVIEW','An unsigned proposal for Alice',[('Dated inputs','The agent followed the reference to M-17'),('8 Base + 12 Reward','Rejected because the class split was wrong'),('12 Base + 8 Reward','Matched the award and available backing'),('Execution permission','executionAuthorized = false')],'The proposal does not itself authorise a transaction.','Sepolia/04-proposal/proposal.json   •   BCU-Day1/agent-lab/AGENT.md','The agent follows a maintenance reference and tests the award. Reversing the classes would make four protected hours saleable. The corrected proposal is unsigned. The issuer decides whether to proceed.')
add('SEPOLIA   /   11155111','A rejection and a later decision',[('Earlier wallet request','Rejected on 23 December. No issue event.'),('Before the later issue','Block 12,411,522     •     0 issued     •     cap 75'),('Local decision record','25 December     19:06:26 UTC     •     Alice 12 / 8'),('Alice in the block','19:06:36 UTC     •     issuer signature verified')],'The operator reports prior approval. The script wrote the timestamp.','Sepolia/03-rejection   •   Sepolia/13-approved-issuance/02-human-approval.json','The earlier wallet request was rejected. For the later issue, the operator reports checking the allocation before submission. The script logged the call before inclusion. It cannot independently prove a human click.')
add('SEPOLIA   /   G1-03','Three successful issuer transactions',[(name+'   '+t['hash'][:10]+'…',f"Block {t['block']:,}     •     {t['post'][3]} Base + {t['post'][4]} Reward     •     {t['post'][0]} / 75") for name,t in zip(['Alice','Bob','Carol'],tx)]+[('Total','36 protected + 39 transferable = 75 BCU')],'Each request moved from unused to used. Every receipt has status 1.','Sepolia/13-approved-issuance/04-multi-holder-issuance.json','Alice received twenty units. Bob received twenty nine, and Carol received twenty six. Together they hold all seventy five units. Each receipt records two classes and one successful issue.')
add('EXPLORER   /   SEPOLIA','Six mint entries across three receipts','etherscan-transfers.png','Read each pair by transaction hash. Item 101 is Base, 102 is Reward.','Sepolia/13-approved-issuance/etherscan-transfers.png','Each transaction creates two entries from the zero address. The two entries at the bottom are Alice’s twelve and eight. These six entries represent three transactions, not six sales.')
add('EXPLORER   /   SEPOLIA','The three holder addresses','etherscan-holders.png','Two token types per holder. Quantities come from contract balances.','Sepolia/13-approved-issuance/etherscan-holders.png','The explorer identifies three holders with two token types each. Its percentage column does not give their allocation. We checked balances directly at the final issue block.')
add('LOCAL EXPERIMENT   /   31337','Five transferable hours change hands',[('Local Alice','12 Base and 8 Reward before the sale'),('Local Bob','No initial award and £100 simulated cash'),('Fixed offer','5 × £5.50 = £27.50'),('After the sale','Alice keeps 12 / 3. Bob holds 5 and £72.50.')],'Local Bob is the buyer. The public test uses a different account for Bob.','BCU-Day1/agent-lab/runs   •   reconciliation.json','In a separate local experiment, Bob is a buyer with no initial allocation. The contract transfers five reward units and twenty seven pounds fifty in opposite directions. Alice keeps her protected allocation.')
add('LOCAL EXPERIMENT   /   31337','Booking, delivery and payment',[('Booking','Lock five units, cancel and book again'),('Delivery record','A unique meter reference confirms five hours'),('Outstanding rights','20 issued less 5 removed = 15'),('Public budget','£100 reserved + £20 paid + £280 held = £400')],'The ledger simulates delivery and payment. No physical job ran.','BCU-Day1/lifecycle/runs   •   Main-01 to Main-08','Bob books, cancels, and books again. The verifier records delivery. Five units leave circulation, and twenty pounds are credited to Centre A. The remaining service budget is two hundred and eighty pounds.')
add('CONTROL TESTS','Three positive cases and 63 stops',[('Agent 07','Expired proof     /     stale'),('Agent 12','Repeated request     /     duplicate'),('Agent 19','Reversed classes     /     award split'),('Agent 27','Agent as approver     /     approver')],'Separate contract cases also rejected Base sales and repeat meter records.','BCU-Day1/agent-lab/runs   •   matrix.md','Three valid cases passed and sixty three adverse cases stopped as expected. The permission check rejected stale evidence, repeated requests, altered awards and agent self approval. Contract tests form a separate set.')
add('SCENARIO   /   NOT ISSUED','An illustrative future allocation','token_allocation_pie.png','A larger supply would need new capacity, funding and legal review.','token_allocation_pie.png   •   media/allocation.py','The proposed hundred thousand unit model is a financing scenario. No such units were sold or issued. The original batch issued seventy five. A larger programme would need additional funding and backing.')
ev2=root/'Sepolia/15-signed-backing'
z=json.loads((ev2/'replay.json').read_text())
registration,approval,issue=z['records']
assert approval['events']==['HumanApproval'] and issue['events'][-1]=='Completed' and issue['number']>approval['number']
old=json.loads((root/'Sepolia/14-controlled-demo/attest-reconciled-12416781.json').read_text())
assert old['actualType']==4 and old['approvedType']==2 and not old['advanceAllowed']
add('SEPOLIA   /   G1-CONTROLLED-DEMO','A successful receipt can still fail review',[('Deployment','Block 12,415,600'),('Registration','Block 12,416,781   /   Evidence recorded'),('Transaction type','Requested 2   /   observed 4'),('Decision','Stop   /   0 issued')],'The wallet changed the outer call. This batch ended at registration.','Sepolia/14-controlled-demo/attest-reconciled-12416781.json','The first trial stopped after registration. The wallet changed the transaction type. The receipt showed success, but the transaction differed from the approved call. No tokens were issued in this batch.')
add('SEPOLIA   /   G1-SIGNED-BACKING','The verifier signs a separate statement',[('Message','RegisterBacking   /   '+z['digest'][:21]+'…'),('Registered at',format(registration['number'],',')+'   /   Backing limit 75'),('Approval block',format(approval['number'],',')+'   /   HumanApproval'),('Alice at approval','0 Base   /   0 Reward')],'This batch has its own service window, deposits and budget.','Sepolia/15-signed-backing/deploy.json   •   approve.json','In a new batch, the verifier signed a statement of backing. Deployment registered that statement. The issuer then approved the exact award in a separate transaction. Alice still had no tokens.')
add('SEPOLIA   /   G1-SIGNED-BACKING','The approval precedes the issue',[('Execution block',format(issue['number'],',')+'   /   '+str(z['secondsFromApproval'])+' seconds after approval'),('Request',z['request'][:24]+'…   /   used'),('Alice after issue','12 protected   /   8 transferable'),('Unused backing','55 hours. This gate cannot issue again.')],'Three providers agreed on the receipts and recorded balances.','Sepolia/15-signed-backing/execute.json   •   replay.json','Execution referenced the earlier approval and consumed the request. The two transfers credited Alice with twelve protected and eight transferable hours. Fifty five hours of backing remain unused. The contract cannot issue again.')
add('AUDIT   /   HISTORICAL RECORDS','From proposal to issuer decision',[('Previews','Archived calls match the handoff records'),('Authority','The wallet preview grants no authority'),('Approval and issue','Same request and intent, 432 seconds apart'),('Agent review','Retrospective check of M-17 and the 12 / 8 split')],'The later review cannot establish the original AI tool choices.','Evidence/Agent-Audit/verify-evidence.mjs','The archived proposals match the final calls. Only the issuer could approve. A later review checked the maintenance notice and award. The original agent tool log belongs to a separate experiment.')
add('INTEGRATION   /   ISOLATED EVM','Service timing in the revised contracts',[('Original code','Approval, issue, sale, cancellation and rebooking'),('Test verifier','Only its address changes in two sources'),('Signed delivery','17,999 seconds rejected. 18,000 accepted.'),('Reconciliation','15 units left. £20 credited. £280 in escrow.')],'No new public transactions. The recorded delivery is synthetic.','Evidence/Integration/results.json   •   signed-backing/integrated.mjs','Locally, the original code ran through rebooking. With an isolated test verifier, the signed delivery failed a second early and passed at five hours. Repeating the delivery failed.')
add('REPRODUCTION','Check the evidence without a wallet',[('Archive integrity','Verify SHA256SUMS from the extracted root'),('Public evidence','Run signed-backing/replay-public.mjs from BCU-Day1'),('Agent evidence','Run Evidence/Agent-Audit/verify-evidence.mjs'),('Limit','No live custody or physical service is proved')],'The replay checks signed calls, events and balances without sending a transaction.','README.md   •   Sepolia/13-approved-issuance/05-chain-replay.json','Start with the checksum file and the read me. The offline verifier checks the issuer, call, receipt, event and balances. No wallet is needed. Real delivery and custody still depend on institutions.')
for n,f in [('R','Arial'),('B','Arial Bold'),('H','Georgia Bold')]:metrics.registerFont(TTFont(n,'/System/Library/Fonts/Supplemental/'+f+'.ttf'))
c=Canvas(str(w/'frames.pdf'),pagesize=(1280,720))
def box(x,y,a,b,col):c.setFillColor(C(col));c.rect(x,720-y-b,a,b,fill=1,stroke=0)
def line(x,y,t,n,size,col,width=1150):
 while metrics.stringWidth(t,n,size)>width:size-=.5
 assert size>=16
 c.setFillColor(C(col));c.setFont(n,size);c.drawString(x,720-y,t)
for i,(tag,title,items,note,source,voice) in enumerate(rows,1):
 box(0,0,1280,720,'#102E3A');box(0,0,i*1280/len(rows),7,'#F2B56F')
 line(60,56,'BENCAOCHAIN     /     '+tag,'B',19,'#9CDED2');line(1110,56,f'{i:02}   /   {len(rows)}','B',19,'#9CDED2')
 line(60,124,title,'H',43,'#FFFFFF')
 if isinstance(items,str):
  fn=root/items if items.startswith('token') else ev/items
  box(60,154,1160,415,'#ffffff')
  c.drawImage(str(fn),68,720-562,width=1144,height=401,preserveAspectRatio=True,anchor='c')
 else:
  for j,(l,r) in enumerate(items):
   y=164+j*101;box(60,y,1160,88,'#1C4351' if j%2==0 else '#183A47');line(84,y+54,l,'B',23,'#AAE3D9',290);line(390,y+55,r,'R',27,'#ffffff',804)
 line(60,622,note,'B',25,'#F3BF80');line(60,676,source,'R',19,'#BBD0D8');c.showPage()
 (w/f'{i}.txt').write_text(voice)
c.save()
sp.run(['pdftoppm','-png','-r','72',str(w/'frames.pdf'),str(w/'frame')],check=True)
def run(*args):sp.run([ff,'-nostdin','-v','error','-y',*args],check=True)
for i in range(1,len(rows)+1):
 a=w/f'{i}.aiff'
 sp.run(['say','-v','Daniel','-r','158','-f',str(w/f'{i}.txt'),'-o',str(a)],check=True)
 assert a.stat().st_size>80000
 length=float(sp.check_output(['afinfo',str(a)]).decode().split('estimated duration:')[1].split()[0]);assert length<16.25,(i,length)
 run('-loop','1','-framerate','10','-i',str(w/f'frame-{i:02}.png'),'-i',str(a),'-af','adelay=350:all=1,apad','-t','17','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-ar','44100',str(w/f'cut{i}.mp4'))
(w/'cuts.txt').write_text(''.join(f"file 'cut{i}.mp4'\n" for i in range(1,len(rows)+1)))
run('-f','concat','-safe','0','-i',str(w/'cuts.txt'),'-c','copy','-movflags','+faststart',str(w/'Walkthrough.mp4'))

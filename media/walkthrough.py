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
decision=json.loads((root/'Evidence/Prospective/decision.json').read_text())
assert decision['decision']=='DENY_SPLIT' and not decision['executionAuthorized']
add('PROSPECTIVE REVIEW   /   LAB-28','One draw, recorded before the answer',[('Application','8 protected and 12 transferable hours'),('Register','12 protected and 8 transferable hours'),('First decision','Deny. Four protected hours would be exposed.'),('Reference revealed','The decision matched. No issue was requested.')],'This local exercise tested one decision. It was separate from Sepolia.','Evidence/Prospective   •   calls.jsonl, decision.json and reveal.json','A new local case was drawn once. The agent compared the request with the register and rejected the swapped classes. It recorded its decision before seeing the reference answer.')
ev2=root/'Sepolia/15-signed-backing'
z=json.loads((ev2/'replay.json').read_text())
registration,approval,issue=z['records']
assert approval['events']==['HumanApproval'] and issue['events'][-1]=='Completed' and issue['number']>approval['number']
old=json.loads((root/'Sepolia/14-controlled-demo/attest-reconciled-12416781.json').read_text())
assert old['actualType']==4 and old['approvedType']==2 and not old['advanceAllowed']
add('SEPOLIA   /   G1-CONTROLLED-DEMO','A successful receipt can still fail review',[('Deployment','Block 12,415,600'),('Registration','Block 12,416,781   /   Evidence recorded'),('Transaction type','Requested 2   /   observed 4'),('Decision','Stop   /   0 issued')],'The wallet changed the outer call. This batch ended at registration.','Sepolia/14-controlled-demo/attest-reconciled-12416781.json','The first trial stopped after registration. The wallet changed the transaction type. The receipt showed success, but the transaction differed from the approved call. No tokens were issued in this batch.')
add('SEPOLIA   /   G1-SIGNED-BACKING','The verifier signs a separate statement',[('Message','RegisterBacking   /   '+z['digest'][:21]+'…'),('Registered at',format(registration['number'],',')+'   /   Backing limit 75'),('Approval block',format(approval['number'],',')+'   /   HumanApproval'),('Alice at approval','0 Base   /   0 Reward')],'This batch has its own service window, deposits and budget.','Sepolia/15-signed-backing/deploy.json   •   approve.json','In a new batch, the verifier signed a statement of backing. Deployment registered that statement. The issuer then approved the exact award in a separate transaction. Alice still had no tokens.')
add('SEPOLIA   /   G1-SIGNED-BACKING','The approval precedes the issue',[('Execution block',format(issue['number'],',')+'   /   '+str(z['secondsFromApproval'])+' seconds after approval'),('Request',z['request'][:24]+'…   /   used'),('Alice after issue','12 protected   /   8 transferable'),('Unused backing','55 hours. This gate cannot issue again.')],'Three providers agreed on the receipts and recorded balances.','Sepolia/15-signed-backing/execute.json   •   replay.json','Execution referenced the earlier approval and consumed the request. The two transfers credited Alice with twelve protected and eight transferable hours. Fifty five hours of backing remain unused. The contract cannot issue again.')
ages=json.loads((root/'Reproduction/timing.json').read_text())
assert [r['ageSeconds'] for r in ages['rows']]==[336,420]
add('AUDIT     /     27 DECEMBER 2026     /     UTC','What did Codex check before issuance?',[('10:34:17','Checked Alice’s 12 Base and 8 Reward before approval.'),('10:38:36','Approval recorded. Both balances remained zero.'),('10:40:11','Decoded the call and matched the approval block hash.'),('10:45:48','Issue confirmed. Review ages were 336 s and 420 s.')],'The later review of the allocation was retrospective.','Evidence/Unified-Audit/session.json    •    Reproduction/timing.json','The interface sets a fifteen minute limit from each reference block. The contract checks expiry and block identity. Both archived calls arrived in time. The later agent review knew the result.')
add('INTEGRATION   /   ISOLATED EVM','Service timing in the revised contracts',[('Original code','Approval, issue, sale, cancellation and rebooking'),('Test verifier','Only its address changes in two sources'),('Signed delivery','17,999 seconds rejected. 18,000 accepted.'),('Reconciliation','15 units left. £20 credited. £280 in escrow.')],'No new public transactions. The recorded delivery is synthetic.','Evidence/Integration/results.json   •   signed-backing/integrated.mjs','Locally, the original code ran through rebooking. With an isolated test verifier, the signed delivery failed a second early and passed at five hours. Repeating the delivery failed.')
add('REPRODUCTION','Replay the evidence without a wallet',[('From the extracted ZIP','cd Reproduction'),('Install once','npm ci --ignore-scripts --no-audit --no-fund'),('Run offline','npm run verify'),('Checks','Files, agent decisions, timing, issue and service')],'No account or test funds are needed. No physical service was measured.','README.md   •   Reproduction/verify.mjs','From the extracted archive, enter the reproduction folder and install the locked packages. Run the verification command offline. It checks the original receipts and local simulations without a wallet.')
ext=root/'Evidence/Plan-B'
alloc,study,model=[json.loads((ext/k/'results.json').read_text()) for k in ['Allocation','Comparison','Valuation']]
assert [a['after']['cumulative'] for a in alloc['trace'] if a['action']=='execute' and a['observed']=='pass']==[20,49,75]
assert [study[k]['matches'] for k in ['fixed','agent']]==[2,4]
assert model['minimumWholePenceCost']==638
rows[5]=('LOCAL EVM   /   SIMULATED APPROVALS','Can one approval authorise another award?',[
 ('Exact approvals','Alice 12 + 8      •      Bob 12 + 17      •      Carol 12 + 14'),
 ('Issued in sequence','0   →   20   →   49   →   75     /     36 Base + 39 Reward'),
 ('Blocked','Missing approval, different recipient and reuse'),
 ('Each refusal','Balances and approval records unchanged')],
 'This tests a new local gate. It cannot prove who approved the earlier issues.',
 'Evidence/Plan-B/Allocation   •   BatchLab.sol and results.json',
 'In a separate local test, three simulated approvals released all seventy five units. The contract blocked missing, mismatched and repeated approvals. This cannot prove historical consent.')
rows[6]=('VALUATION   /   GBP PER GPU HOUR','When would a buyer pay £5.50?',[
 ('Edinburgh H100','£1.96985 public research tariff before VAT'),
 ('Implied bid','£1.57 if the service were interchangeable'),
 ('Break-even cost','£6.38 at whole-penny precision'),
 ('Urgent case','£8 assumed outside cost gives a £6.82 bid')],
 'Both probabilities are assumed at 90%. An urgent premium remains unverified.',
 'Evidence/Plan-B/Valuation   •   eidf.ed.ac.uk/access   •   9 November 2026',
 'A published Edinburgh rate implies a bid below two pounds if the service is comparable. The simulated sale requires a much more expensive alternative. No urgency premium was observed.')
rows[10]=('SUPERVISED REVIEW   /   FOUR SYNTHETIC CASES','Which cases need a person to resolve them?',[
 ('Fixed rules','2 of 4 matched      •      3 referrals      •      12 reads'),
 ('Agent','4 of 4 matched      •      1 referral      •      11 reads'),
 ('Difference','Other rack cleared. Partial closure blocked.'),
 ('Both groups','Referred a conflict. Stopped a revoked proof.')],
 'No unsafe clearance in either group. The reviewer helped design the cases.',
 'Evidence/Plan-B/Comparison   •   events.jsonl, seal.json and results.json',
 'Both approaches referred the conflicting notices and stopped the revoked proof. The agent resolved two additional cases by reading the text. Four constructed examples cannot establish general accuracy.')
journey=root/'Evidence/Integrated-75'
out=json.loads((journey/'settlement.json').read_text())
assert out['final']['burned']==75 and out['final']['escrow']==0 and len(out['slots'])==8
assert out['seal']==json.loads((journey/'before.json').read_text())['seal']
rows[5]=('OFFLINE   /   G1-I75','One record from review to execution',[
 ('Notice B-42','Centre B reopens exactly at the start of service'),
 ('Codex review','Three proposals recorded before simulated approval'),
 ('Issued','Alice 20   →   Bob adds 29   →   Carol adds 26'),
 ('Three refusals','Missing, mismatched and repeated authority')],
 'The old 1,000-second window could not fit an hour. This run allows 48 hours.',
 'Evidence/Integrated-75   /   before.json, calls.jsonl and issuance.json',
 'The revised notice ends at opening. I recorded three proposals before simulated approval. This separate local run allows forty eight hours. The previous window could not fit one hour.')
rows[7]=('OFFLINE   /   G1-I75','Who receives the resale proceeds?',[
 ('Before the sale','Alice has 12 Base and 8 Reward. Project D has £100.'),
 ('Price','5 Reward × £5.50 = £27.50'),
 ('Project credits','Alice £27.50     /     D £72.50     /     total £100'),
 ('Proposed policy','Funder consent and restricted research use only')],
 'The model transfers project credit. The institution must police its use.',
 'Evidence/Integrated-75   /   inputs.json and settlement.json',
 'Project D buys five hours from Alice. The combined project budget stays at one hundred pounds. The institution would restrict proceeds to approved research under the grant agreement.')
rows[8]=('OFFLINE   /   G1-I75','All 75 units complete the service cycle',[
 ('Bookings','D cancels and rebooks. Eight bookings complete.'),
 ('Service by centre','A 25 h     /     B 25 h     /     C 25 h     /     D held in reserve'),
 ('Final supply','75 issued     /     75 burned     /     0 locked'),
 ('Public budget','£100 reservation + £300 credited + £0 held')],
 '£150 of bond releases remain pending. No cash or equipment changed hands.',
 'Evidence/Integrated-75   /   settlement.json and reconciliation.json',
 'Eight bookings account for seventy five simulated hours. Each active centre earns one hundred pounds. All units are retired. The deposits await release, and no physical service was measured.')
rows[15]=('SEPARATE FIVE-HOUR REPLAY   /   LOCAL','When can delivery be confirmed?',[
 ('Public programs','Matched through cancellation and rebooking'),
 ('Test verifier','An isolated identity confirmed simulated delivery'),
 ('At service opening +','17,999 seconds rejected     /     18,000 accepted'),
 ('After five hours','15 past booking     /     £20 credited     /     £280 held')],
 'This is separate from the 75-hour run. Refunds require a review of claims.',
 'Evidence/Integration/results.json   /   original and fixture',
 'A separate replay checked the public programs through rebooking. With a test verifier, delivery succeeded at exactly five hours. Fifteen units could no longer be booked. No refund was recorded.')
audit=json.loads((root/'Evidence/Decision/audit.json').read_text())
assert audit['agreement']==dict(review=[3,2],statements=[2,2]) and audit['separateBatches']['local'][1]['lastHour']==45
assert json.loads((root/'Evidence/Decision/welfare.json').read_text())['transferNetPence']==0
rows[5]=('OFFLINE   /   G1-DEC','Which requests can proceed?',[
 ('6dc54a   /   recommend','B closes for 20 hours. 28 remain for 25 hours.'),
 ('7a7005   /   refer','Two current notices leave either 15 or 28 hours.'),
 ('3fa009   /   stop','Only 21 reserve hours. Safe capacity falls to 71.'),
 ('First decisions','Codex 3 of 3     /     structured rules 2 of 3')],
 'Rules referred the prose amendment. Codex helped design these cases.',
 'Evidence/Decision   /   decisions.json and audit.json',
 'I interpreted a maintenance revision and proposed three awards. I referred contradictory notices and stopped a reserve shortfall. The rules referred the prose revision. These examples were constructed.')
rows[6]=('VALUATION   /   CONDITIONAL ON EQUIVALENT SERVICE','Would a buyer pay £5.50?',[
 ('Edinburgh H100','£1.96985 per hour before VAT. Bid ceiling £1.77.'),
 ('King’s College London','Tier 1 UKRI priority rate £0.9847 per GPU hour'),
 ('At 90% for both risks','Outside cost must reach £6.38 in whole pennies.'),
 ('Market evidence','Neither price guarantees equivalent access.')],
 'The ceiling assumes certain booking and service, less £0.20 costs.',
 'Evidence/Decision   /   prices.json and welfare.json',
 'Even with certain delivery, equivalent Edinburgh access would cap the bid below two pounds. The London rate buys priority. Neither proves an urgent market at five pounds fifty.')
rows[7]=('OFFLINE   /   G1-DEC   /   SIMULATED APPROVAL','Where does the money go?',[
 ('Three approved calls','Alice 20     /     Bob 29     /     Carol 26'),
 ('Sale to Project D','5 Reward × £5.50 = £27.50'),
 ('Restricted budgets','Alice £27.50     /     D £72.50     /     total £100'),
 ('Net transfer','£0 across both projects. Savings unmeasured.')],
 'Only additional avoided purchases count against the extra ledger cost.',
 'Evidence/Decision/6dc54a   /   issuance.json and settlement.json',
 'Three separate simulated approvals cover seventy five units. Project D buys five from Alice. The combined budget stays at one hundred pounds. The payment creates no public saving by itself.')
rows[8]=('OFFLINE   /   G1-DEC   /   RECONCILIATION','What should stop settlement review?',[
 ('Eight bookings','A and C finish at hour 25. B runs from 20 to 45.'),
 ('Local ledger','75 retired     /     £300 credited     /     £0 escrow'),
 ('Statement 6b7c38','£300     /     matched'),
 ('Statement c5471c','£296     /     £4 short     /     hold for review')],
 'The faulty statement is a test input. The provider credits did not change.',
 'Evidence/Decision/6dc54a   /   calls.jsonl and reconciliation.json',
 'All seventy five hours finished within the window. One test statement understated provider credits by four pounds. Both the agent and arithmetic check detected it. The underlying ledger stayed intact.')
for n,f in [('R','Arial'),('B','Arial Bold'),('H','Georgia Bold')]:metrics.registerFont(TTFont(n,'/System/Library/Fonts/Supplemental/'+f+'.ttf'))
c=Canvas(str(w/'frames.pdf'),pagesize=(1280,720))
def box(x,y,a,b,col):c.setFillColor(C(col));c.rect(x,720-y-b,a,b,fill=1,stroke=0)
def line(x,y,t,n,size,col,width=1150):
 while metrics.stringWidth(t,n,size)>width:size-=.5
 assert size>=16
 c.setFillColor(C(col));c.setFont(n,size);c.drawString(x,720-y,t)
for i,(tag,title,items,note,source,voice) in enumerate(rows,1):
 if i==15:
  box(0,0,1280,720,'#102F39');box(0,0,1130,7,'#EDBC75')
  line(60,56,'BENCAOCHAIN     /     '+tag,'B',19,'#A2DFD9');line(1110,56,'15   /   17','B',19,'#A2DFD9')
  line(60,126,title,'H',42,'#F8F9F7')
  for j,(l,r) in enumerate(items):
   box(60,164+j*100,1160,89,'#1C424D' if j%2==0 else '#173B46')
   line(85,219+j*100,l,'B',25,'#A2DFD9');line(302,219+j*100,r,'R',26,'#F8F9F7')
  line(60,622,note,'B',25,'#F4C98E');line(60,676,source,'R',20,'#BDCFD3');c.showPage()
  (w/f'{i}.txt').write_text(voice)
  continue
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

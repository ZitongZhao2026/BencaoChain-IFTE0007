"""Rebuild Figure 2 from the repository root. This scenario was never issued."""
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
rows=[
 ('Public Research Base Pool','Non-transferable',25,'#113B52'),
 ('Institutional Private Round','May 2027 @ £4.20',25,'#007C78'),
 ('Regulated Public Round','Aug 2027 @ £5.50',20,'#4C78A8'),
 ('Strategic Investors & Partners','Mar 2027 @ £3.20',15,'#97501D'),
 ('Settlement Liquidity & Outage Reserve','Contingent allocation',10,'#714E87'),
 ('Foundation Governance & Marketing','Future Roadmap',5,'#A23B52')]
assert sum(x[2] for x in rows)==100
fig=plt.figure(figsize=(10.6,4.72),facecolor='white')
fig.text(.012,.914,'Proposed 100,000 BCU-2 Production Token Allocation',fontsize=17.4,weight='bold',color='#153547')
ax=fig.add_axes((.00,.033,.387,.843));ax.pie([x[2] for x in rows],colors=[x[3] for x in rows],startangle=90,counterclock=False,autopct='%1.0f%%',pctdistance=.715,wedgeprops={'edgecolor':'white','linewidth':1.45},textprops={'color':'white','weight':'bold','fontsize':12.5})
for i,(name,note,pct,col) in enumerate(rows):
 y=.801-i*.136
 fig.add_artist(Rectangle((.394,y-.044),.008,.079,transform=fig.transFigure,color=col))
 fig.text(.418,y,name,fontsize=11.65,weight='bold',color='#14394E')
 fig.text(.418,y-.049,note,fontsize=10.8,color='#405966')
 fig.text(.982,y,f'{pct*1000:,}',fontsize=12,weight='bold',color=col,ha='right')
 fig.text(.982,y-.049,f'{pct}% of units',fontsize=10.15,color='#405966',ha='right')
fig.savefig(Path(__file__).resolve().parents[1]/'token_allocation_pie.png',dpi=300)

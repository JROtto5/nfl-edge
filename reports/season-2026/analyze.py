import json,collections,math,datetime as dt
d=json.load(open('games.json'));G=[g for g in d['games'] if not g.get('noLine') and g['state']=='post']
def payout(price):  # profit per 1 unit risked
    if price is None: price=-110
    return 100/abs(price) if price<0 else price/100
def res_total(g,dir):
    t=g['hs']+g['as']
    if t==g['total']: return 'push'
    return 'win' if (t>g['total'])==(dir=='OVER') else 'loss'
def summ(rows):  # rows: (result, price, p)
    w=sum(r=='win' for r,_,_ in rows); l=sum(r=='loss' for r,_,_ in rows); n=w+l
    units=sum(payout(pr) if r=='win' else (-1 if r=='loss' else 0) for r,pr,_ in rows)
    ps=[(p,r) for r,_,p in rows if p is not None and r in('win','loss')]
    brier=sum((p-(r=='win'))**2 for p,r in ps)/len(ps) if ps else None
    ll=-sum(math.log(p if r=='win' else 1-p) for p,r in ps)/len(ps) if ps else None
    se=math.sqrt(.25/n)*100 if n else 0
    return dict(n=n,w=w,l=l,pct=round(100*w/n,1) if n else None,roi=round(100*units/n,1) if n else None,units=round(units,2),se=round(se,1),brier=brier and round(brier,4),ll=ll and round(ll,4))
def fmt(name,s): return f"{name:52s} {s['w']:>4}-{s['l']:<4} {s['pct']!s:>5}%  ROI {s['roi']!s:>6}%  ±{s['se']}  " + (f"Brier {s['brier']} LL {s['ll']}" if s['brier'] else '')
out={}
# ---- 1. totals model over every game (OOS: fit on 2023-25) ----
print("== Totals model, every 2026 game (fit 2023-25 -> fully out of sample) ==")
def model_rows(gs,mn=0,mx=101):
    rows=[]
    for g in gs:
        m=g['model']; c=m['conf']
        if not(mn<=c<mx): continue
        r=res_total(g,m['dir']); pr=g['overOdds'] if m['dir']=='OVER' else g['underOdds']
        rows.append((r,pr,c/100))
    return rows
for lg in ['nfl','cfb']:
    gs=[g for g in G if g['lg']==lg]
    out[f'model_{lg}_all']=s=summ(model_rows(gs)); print(fmt(f'{lg} all games, model side',s))
    # baseline: always 0.5
    base=summ([(r,pr,.5) for r,pr,_ in model_rows(gs)]); print(fmt(f'{lg}   (coin-flip baseline)',base))
    for lo,hi in [(50,52),(52,55),(55,58),(58,101)]:
        out[f'model_{lg}_{lo}']=s=summ(model_rows(gs,lo,hi)); print(fmt(f'{lg} conf {lo}-{hi}',s))
    for ph,f in [('wk1-6',lambda g:g['wk']<=6),('wk7+',lambda g:g['wk']>=7)]:
        for lo in [55,58]:
            s=summ(model_rows([g for g in gs if f(g)],lo,101 if lo==58 else 58)); print(fmt(f'{lg} {ph} conf {lo}{"+" if lo==58 else "-58"}',s))
# calibration bins over both leagues
print("calibration (model conf bin -> hit):")
for lg in ['nfl','cfb']:
    for lo,hi in [(50,52),(52,54),(54,56),(56,58),(58,60),(60,70)]:
        rows=model_rows([g for g in G if g['lg']==lg],lo,hi); s=summ(rows)
        avgp=sum(p for _,_,p in rows)/len(rows) if rows else 0
        print(f"  {lg} {lo}-{hi}: n={s['n']} pred {avgp*100:.1f} hit {s['pct']}")
# ---- 2. app plays by rule ----
def rule_of(g,lab,kind):
    f=g['flags'];m=g['model']
    if kind=='side': return 'cfb unranked fav vs FCS (side)' if g['lg']=='cfb' else 'nfl side'
    if g['lg']=='cfb':
        if f['dogimp10'] and lab.startswith('OVER') and not (m['dir']=='OVER' and m['conf']>=58): return 'cfb dog implied<=10 OVER'
        if m['conf']>=58: return 'cfb model 58%+'
        return 'cfb model 55-58% (wk1-6)'
    if f['bothunder'] and m['dir']=='OVER' and m['conf']>=55: return 'nfl both-last-under + model OVER'
    return 'nfl model 58%+ ($5)'
print("\n== App staked plays (verdict.js today) by rule; real juice (sides at -110) ==")
by=collections.defaultdict(list); byph=collections.defaultdict(list)
for g in G:
    for p in g.get('plays',[]):
        if p['r'] not in('win','loss','push'): continue
        rule=rule_of(g,p['lab'],p['kind'])
        prob=None
        if p['kind']=='total': prob=None
        row=(p['r'],p['price'],None)
        by[rule].append(row); by['ALL '+g['lg']].append(row); by['ALL'].append(row)
        fw='fwd(after 9/27)' if g['date']>='2026-09-28' else 'Sept (rules chosen on it)'
        byph[(rule,fw)].append(row); byph[('ALL',fw)].append(row)
for k in sorted(by): out['rule_'+k]=s=summ(by[k]); print(fmt(k,s))
print("-- walk-forward split: Sept 2026 was looked at when verdict.js tiers were set (9/27) --")
for k in sorted(byph): print(fmt(f'{k[0]} [{k[1]}]',summ(byph[k])))
# month table
print("-- by month --")
bm=collections.defaultdict(list)
for g in G:
    for p in g.get('plays',[]):
        if p['r'] in('win','loss','push'): bm[(g['date'][:7],g['lg'])].append((p['r'],p['price'],None))
for k in sorted(bm): print(fmt(str(k),summ(bm[k])))
json.dump(out,open('summary.json','w'),indent=1)

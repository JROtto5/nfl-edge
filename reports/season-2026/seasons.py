import json,collections,math
src=open('analyze.py').read(); exec(src.split('out={}')[0]); exec('def model_rows'+src.split('def model_rows')[1].split('for lg in')[0])
def load(f): d=json.load(open(f)); return [g for g in d['games'] if not g.get('noLine') and g['state']=='post']
S={y:load(f'games_{y}.json') for y in (2023,2024,2025)}; S[2026]=load('games.json')
def rule_of(g,lab,kind):
    f=g['flags'];m=g['model']
    if kind=='side': return 'cfb FCS-fav side' if g['lg']=='cfb' else 'nfl side'
    if g['lg']=='cfb':
        if f['dogimp10'] and lab.startswith('OVER') and not (m['dir']=='OVER' and m['conf']>=58): return 'cfb dogimp10 OVER'
        if m['conf']>=58: return 'cfb model58 wk'+('1-6' if g['wk']<=6 else '7+')
        return 'cfb model55-58 wk1-6'
    if f['bothunder'] and m['dir']=='OVER' and m['conf']>=55: return 'nfl bothunder+model'
    return 'nfl model58'
tab=collections.defaultdict(dict)
for y,G in S.items():
    by=collections.defaultdict(list)
    for g in G:
        for p in g.get('plays',[]):
            if p['r'] in('win','loss','push'):
                by[rule_of(g,p['lab'],p['kind'])].append((p['r'],p['price'],None)); by['ALL '+g['lg']].append((p['r'],p['price'],None))
    for k,v in by.items(): tab[k][y]=summ(v)
    # model over all games
    for lg in ('nfl','cfb'):
        gs=[g for g in G if g['lg']==lg]
        tab[f'MODEL {lg} all (Brier)'][y]=summ(model_rows(gs))
        tab[f'MODEL {lg} 58+ wk7+'][y]=summ(model_rows([g for g in gs if g['wk']>=7],58,101))
        tab[f'MODEL {lg} 58+ wk1-6'][y]=summ(model_rows([g for g in gs if g['wk']<=6],58,101))
        tab[f'MODEL {lg} 55-58 wk7+'][y]=summ(model_rows([g for g in gs if g['wk']>=7],55,58))
for k in sorted(tab):
    print(f"{k:28s}", "  ".join(f"{y}: {s['w']}-{s['l']} {s['pct']}% roi{s['roi']}" + (f" B{s['brier']}" if 'Brier' in k else '') for y,s in sorted(tab[k].items())))
json.dump({k:{str(y):s for y,s in v.items()} for k,v in tab.items()},open('seasons.json','w'),indent=1)

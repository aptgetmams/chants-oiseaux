import csv, json, sys, os
import pathlib
SRC=sys.argv[1] if len(sys.argv)>1 else 'telechargements'; OUT=str(pathlib.Path(__file__).resolve().parent.parent)
csv.field_size_limit(10**9)
labels=list(csv.DictReader(open(f'{SRC}/labels.csv',encoding='utf-8'),delimiter=';'))
tax={r['birdnet_id']:r for r in csv.DictReader(open(f'{SRC}/taxonomy.csv',encoding='utf-8'))}
bl=json.load(open(f'{SRC}/blacklist.json'))
classes=[]; species=[]; factor=[]
SOUND={'Anthropogenic','Geophony','Music'}
for i,l in enumerate(labels):
    assert int(l['idx'])==i
    c=l['class']; c='Sound' if c in SOUND else c
    if c not in classes: classes.append(c)
    t=tax.get(l['birdnet_id'],{})
    fr=(t.get('common_name_fr') or '').strip()
    species.append([l['sci_name'],l['com_name'],fr if fr and fr!=l['com_name'] else '',classes.index(c)])
    if l['com_name'] in bl: factor.append([i,bl[l['com_name']]])
miss=[k for k in bl if k not in {l['com_name'] for l in labels}]
os.makedirs(f'{OUT}/models/v3',exist_ok=True); os.makedirs(f'{OUT}/models/geo',exist_ok=True); os.makedirs(f'{OUT}/data',exist_ok=True)
json.dump({'classes':classes,'species':species,'factor':factor},open(f'{OUT}/models/v3/labels.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
idx={l['birdnet_id']:i for i,l in enumerate(labels)}
geo=[idx.get(line.split('\t')[0],-1) for line in open(f'{SRC}/geo_labels.txt',encoding='utf-8').read().splitlines() if line.strip()]
json.dump(geo,open(f'{OUT}/models/geo/index.json','w'),separators=(',',':'))
print('species',len(species),'classes',classes,'factors',len(factor),'bl missing',len(miss),'geo',len(geo),'geo matched',sum(g>=0 for g in geo),'fr names',sum(1 for s in species if s[2]))
# Espèces de France pour la bibliothèque
FR=[("Turdus merula","jardin"),("Erithacus rubecula","jardin"),("Parus major","jardin"),("Cyanistes caeruleus","jardin"),
("Fringilla coelebs","jardin"),("Passer domesticus","ville"),("Nannus troglodytes","jardin"),("Sylvia atricapilla","jardin"),
("Phylloscopus collybita","forêt"),("Turdus philomelos","forêt"),("Phoenicurus ochruros","ville"),("Chloris chloris","jardin"),
("Carduelis carduelis","jardin"),("Serinus serinus","ville"),("Prunella modularis","jardin"),("Sitta europaea","forêt"),
("Certhia brachydactyla","forêt"),("Dendrocopos major","forêt"),("Picus viridis","campagne"),("Garrulus glandarius","forêt"),
("Pica pica","campagne"),("Corvus corone","campagne"),("Sturnus vulgaris","ville"),("Columba palumbus","jardin"),
("Streptopelia decaocto","ville"),("Cuculus canorus","campagne"),("Hirundo rustica","campagne"),("Apus apus","ville"),
("Motacilla alba","campagne"),("Alauda arvensis","campagne"),("Oriolus oriolus","forêt"),("Luscinia megarhynchos","campagne"),
("Aegithalos caudatus","forêt"),("Regulus ignicapilla","forêt"),("Strix aluco","forêt"),("Buteo buteo","campagne"),
("Emberiza cirlus","campagne"),("Falco tinnunculus","campagne")]
by_sci={l['sci_name']:i for i,l in enumerate(labels)}
out=[]
for sci,hab in FR:
    i=by_sci.get(sci)
    if i is None: print('ABSENT',sci); continue
    t=tax.get(labels[i]['birdnet_id'],{})
    out.append({'i':i,'sci':sci,'fr':t.get('common_name_fr') or labels[i]['com_name'],'en':labels[i]['com_name'],'milieu':hab,
      'img':t.get('image_url',''),'imgAuteur':t.get('image_author',''),'imgLicence':t.get('image_license',''),'imgSource':t.get('image_source',''),
      'wiki':t.get('wikipedia_url_fr',''),'xc':t.get('xc_name') or sci})
json.dump(out,open(f'{OUT}/data/especes.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(out),'espèces FR'); print([o['fr'] for o in out])

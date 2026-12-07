import concurrent.futures,json,pathlib,time,urllib.request,urllib.parse,re
root=pathlib.Path('src/Modules/UI/locales')
keys=list(json.loads((root/'es.json').read_text(encoding='utf-8')))
def translate(items,lang):
    q='\n'.join(k.replace('\n',' ') for k in items)
    url='https://translate.googleapis.com/translate_a/single?'+urllib.parse.urlencode({'client':'gtx','sl':'es','tl':lang,'dt':'t','q':q})
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'HikibiBox-translation-preparation/1.0'})
            data=json.load(urllib.request.urlopen(req,timeout=25));text=''.join(part[0] or '' for part in data[0]);lines=text.split('\n')
            if len(lines)!=len(items):
                if len(items)>1:
                    middle=len(items)//2
                    return translate(items[:middle],lang)+translate(items[middle:],lang)
                lines=[text]
            return [line.strip() for line in lines]
        except Exception:
            if attempt==2:raise
            time.sleep(2+attempt)
def language(lang):
    target=root/(lang+'.json');out=json.loads(target.read_text(encoding='utf-8')) if target.exists() else {};pending=[k for k in keys if k not in out];batches=[];current=[];size=0
    for k in pending:
        if size+len(k)>1500 or len(current)>=25:batches.append(current);current=[];size=0
        current.append(k);size+=len(k)+1
    if current:batches.append(current)
    for index,items in enumerate(batches):
        results=translate(items,lang)
        for key,value in zip(items,results):
            # Preserve formatting placeholders and edge spaces used by composed labels.
            if sorted(re.findall(r'\{[^}]+\}',key))!=sorted(re.findall(r'\{[^}]+\}',value)):value=key
            out[key]=(' ' if key.startswith(' ') else '')+value+(' ' if key.endswith(' ') else '')
        target.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        if index%8==0:print(lang,index+1,'/',len(batches),flush=True)
        time.sleep(.15)
    print('Completed',lang,len(out),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    for result in pool.map(language,['en','pt','fr','de','it','ja','ko','zh-CN','ru']):pass

"""Bounded metadata-only acquisition: no guessed calibration or unlicensed image redistribution.
CC BY 4.0 source: University of Strathclyde, DOI 10.15129/44b337ab-9fd9-4983-9079-a0dcfaae1d84.
"""
import urllib.request,json,hashlib,zipfile,io,pathlib,os,sys
out=pathlib.Path('strathclyde-photo-source-results');out.mkdir(exist_ok=True)
url='https://api.figshare.com/v2/collections/5107292/articles?page_size=100'
report={'schema':1,'commit':os.environ.get('GITHUB_SHA'),'source':'https://doi.org/10.15129/44b337ab-9fd9-4983-9079-a0dcfaae1d84','license':'CC BY 4.0 (University repository listing)','scope':'Source discovery only; no product reconstruction or physical self-capture claim','state':'NOT_RUN'}
def get(url,limit):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Texture-PBR research validation'}),timeout=30) as r:
        raw=r.read(limit+1)
        if len(raw)>limit:raise ValueError('Bounded download limit')
        return raw
try:
    from urllib.parse import urljoin
    from html.parser import HTMLParser
    listing=json.loads(get(url,2*1024*1024))
    report['collectionItems']=[{'id':x.get('id'),'title':x.get('title'),'doi':x.get('doi')} for x in listing]
    candidates=[x for x in listing if 'cube' in x.get('title','').lower() and 'face' in x.get('title','').lower()]
    report['candidateCount']=len(candidates)
    entries=[]
    for c in candidates[:4]:
        meta=json.loads(get('https://api.figshare.com/v2/articles/'+str(c['id']),2*1024*1024))
        lic=meta.get('license',{}).get('name','')
        report.setdefault('candidateMetadata',[]).append({'title':meta.get('title'),'license':lic,'files':meta.get('files',[])})
        if lic!='CC BY 4.0':continue
        entries.extend(f for f in meta.get('files',[]) if f['name'].lower().endswith('.zip') and f['size']<=48*1024*1024)
    if len(entries)==1:
        f=entries[0];download=f.get('downloadUrl') or f.get('download_url')
        if not download:raise ValueError('Missing source URL')
        data=get(download,48*1024*1024);assert len(data)==f['size']
        if f.get('computed_md5'):assert hashlib.md5(data).hexdigest()==f['computed_md5']
    else:
        # Official repository specifically lists this archive and CC BY 4.0.
        source='https://pureportal.strath.ac.uk/en/datasets/data-for-synchronization-free-top-down-illumination-photometric-s/'
        html=get(source,2*1024*1024).decode('utf-8','replace')
        class Links(HTMLParser):
            def __init__(self):super().__init__();self.links=[]
            def handle_starttag(self,tag,attrs):
                if tag=='a':
                    for k,v in attrs:
                        if k=='href' and v and 'cube_face' in v.lower() and '.zip' in v.lower():self.links.append(urljoin(source,v))
        p=Links();p.feed(html)
        candidates=list(dict.fromkeys(p.links));report['universityArchiveURLs']=candidates
        if len(candidates)!=1:raise ValueError('Could not identify one exact university cube-face ZIP')
        data=get(candidates[0],48*1024*1024)
    report['archiveSHA256']=hashlib.sha256(data).hexdigest()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        report['members']=[{'name':x.filename,'bytes':x.file_size} for x in z.infolist()][:200]
        report['readme']={}
        for x in z.infolist():
            if ('readme' in x.filename.lower() or x.filename.lower().endswith('.txt')) and x.file_size<=32768:
                report['readme'][x.filename]=z.read(x).decode('utf-8','replace')
        # Read only declared MAT metadata, not arrays or derived images.
        from scipy.io import whosmat
        report['matVariables']={}
        for x in z.infolist():
            if x.filename.lower().endswith('.mat') and x.file_size<=64*1024*1024:
                try:report['matVariables'][x.filename]=whosmat(io.BytesIO(z.read(x)))
                except Exception as e:report['matVariables'][x.filename]=str(e)
    report['state']='ACQUIRED_METADATA_REVIEW_REQUIRED'
except Exception as e:
    report['state']='BLOCKED_SOURCE_OR_METADATA';report['error']=str(e)
finally:
    (out/'report.json').write_text(json.dumps(report,indent=2)+'\n');print('SOURCE_PROBE '+json.dumps(report))

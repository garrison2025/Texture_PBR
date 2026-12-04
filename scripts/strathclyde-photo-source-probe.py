"""Bounded metadata-only acquisition: no guessed calibration or unlicensed image redistribution.
CC BY 4.0 source: University of Strathclyde, DOI 10.15129/44b337ab-9fd9-4983-9079-a0dcfaae1d84.
"""
import urllib.request,json,hashlib,zipfile,io,pathlib,os,sys
out=pathlib.Path('strathclyde-photo-source-results');out.mkdir(exist_ok=True)
url='https://api.figshare.com/v2/articles/12907310'
report={'schema':1,'commit':os.environ.get('GITHUB_SHA'),'source':'https://doi.org/10.15129/44b337ab-9fd9-4983-9079-a0dcfaae1d84','license':'CC BY 4.0 (University repository listing)','scope':'Source discovery only; no product reconstruction or physical self-capture claim','state':'NOT_RUN'}
def get(url,limit):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Texture-PBR research validation'}),timeout=30) as r:
        raw=r.read(limit+1)
        if len(raw)>limit:raise ValueError('Bounded download limit')
        return raw
try:
    raw=get(url,2*1024*1024);meta=json.loads(raw)
    report['metadata']={'title':meta.get('title'),'doi':meta.get('doi'),'license':meta.get('license'),'files':[{k:f.get(k) for k in ('id','name','size','downloadUrl','computed_md5')} for f in meta.get('files',[])]}
    matches=[f for f in meta.get('files',[]) if 'cube_face' in f.get('name','').lower()]
    if len(matches)!=1:raise ValueError('Expected exact cube-face archive in source metadata')
    f=matches[0];assert f['size']<=48*1024*1024
    lic=meta.get('license',{}).get('name','')
    if 'CC BY' not in lic or 'NC' in lic or 'ND' in lic:raise ValueError('Figshare license is not compatible with commercial test use')
    data=get(f['downloadUrl'],48*1024*1024);assert len(data)==f['size']
    if f.get('computed_md5'):assert hashlib.md5(data).hexdigest()==f['computed_md5']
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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approvedOrigins,verifyRouteHTML} from '../scripts/verify-production-online.mjs';
const release={publicationApproved:true,productionDomain:'https://material.example',workspaceOrigin:'https://studio.material.example'};
test('approved production requires distinct expected HTTPS origins',()=>{
 assert.equal(approvedOrigins(release).workspace.origin,'https://studio.material.example');
 assert.throws(()=>approvedOrigins({...release,workspaceOrigin:release.productionDomain}));
 assert.throws(()=>approvedOrigins({...release,productionDomain:'http://material.example'}));
 assert.throws(()=>approvedOrigins({...release,publicationApproved:false}));
});
test('production route audit rejects same-origin runtime, stale noindex and leaked workspace headers',()=>{
 const {outer,workspace}=approvedOrigins(release),route='/normal-map-generator/';
 const data={outer,workspace,route,indexable:true,outerHTML:'<link rel="canonical" href="'+outer.origin+route+'"><iframe sandbox="allow-scripts allow-same-origin allow-downloads" src="'+workspace.origin+route+'"></iframe>',workspaceHTML:'<script type="module" src="/editor.mjs"></script>',outerHeaders:new Headers({'content-security-policy':'frame-src '+workspace.origin}),workspaceHeaders:new Headers({'content-security-policy':"connect-src 'none'; frame-ancestors "+outer.origin,'x-robots-tag':'noindex'})};
 verifyRouteHTML(data);
 assert.throws(()=>verifyRouteHTML({...data,outerHTML:data.outerHTML+'<script src="/editor.mjs"></script>'}),/leaked/);
 assert.throws(()=>verifyRouteHTML({...data,outerHTML:data.outerHTML+'<meta name="robots" content="noindex,follow">'}),/Index directive mismatch/);
 assert.throws(()=>verifyRouteHTML({...data,workspaceHeaders:new Headers()}));
});

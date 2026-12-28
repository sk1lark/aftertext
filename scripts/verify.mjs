import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handle } from '../dist/server/index.js';
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../drizzle/0000_inquiries.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('../drizzle/0001_notification_state.sql',import.meta.url),'utf8'));
const DB={prepare(sql){return{bind(...args){return{run:async()=>db.prepare(sql).run(...args)}},all:async()=>({results:db.prepare(sql).all()})}}};
const origin='https://aftertext.example', ownerEmail='owner@example.com',owner={subject:'test-owner',email:ownerEmail,emailVerified:true},env={DB,STUDIO_OWNER_EMAIL:ownerEmail};const request=(path,opts={},identity=null)=>handle(new Request(origin+path,opts),env,identity);
const pages=['/','/practice','/pricing','/evaluations','/benchmark','/example','/about','/contact','/join','/standards','/feedback'];const expected=['We edit scientific papers.','Manuscript diagnostic','Up to 2,500 words','Interactive rubric','Scientific writing<br>benchmark.','Illustrative case study','About the<br>studio.','id="inquiry-form"','Expression','Standards &amp;','Private feedback'];
for(let i=0;i<pages.length;i++)test('page '+pages[i]+' is a separate navigable HTML document',async()=>{const r=await request(pages[i]);assert.equal(r.status,200);const h=await r.text();assert.ok(h.includes(expected[i]));assert.match(h,/<title>[^<]+ \| Aftertext<\/title>/);assert.ok(h.includes('href="/style.css?v='));for(const p of pages)assert.ok(h.includes('href="'+p+'"'));for(const [,href] of h.matchAll(/href="(\/[^"#?]*)/g)){const res=await request(href);assert.equal(res.status,200,href);}});
test('practice retains every stage and all starting prices',async()=>{const t=await(await request('/practice')).text();assert.equal((t.match(/class="method-stage"/g)||[]).length,6);for(const price of ['From $350','From $800','From $1,000'])assert.ok(t.includes(price));});
test('example retains all six stages, original evidence and handoff',async()=>{const t=await(await request('/example')).text();assert.equal((t.match(/class="case-block"/g)||[]).length,6);for(const x of ['68/120','83/120','12.5 percentage points','no significance test','Author response','HANDOFF PACKAGE'])assert.ok(t.toLowerCase().includes(x.toLowerCase()),x);assert.ok(!t.includes('data-inquiry'));});
test('all embedded image and font routes deliver correct bytes',async()=>{for(const [p,mime,signature] of [['/assets/fibres.webp','image/webp','RIFF'],['/assets/silk.webp','image/webp','RIFF'],['/assets/nanocrystals.webp','image/webp','RIFF'],['/fonts/BricolageGrotesque-Variable.woff2','font/woff2','wOF2'],['/fonts/HankenGrotesk-Variable.woff2','font/woff2','wOF2'],['/fonts/Newsreader-Variable.woff2','font/woff2','wOF2']]){const r=await request(p),b=Buffer.from(await r.arrayBuffer());assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),mime);assert.ok(b.length>20000);if(signature)assert.equal(b.subarray(0,4).toString(),signature);}});
test('mobile CSS and reduced motion supported',async()=>{const t=await(await request('/style.css')).text();assert.ok(t.includes('max-width:760px'));assert.ok(t.includes('prefers-reduced-motion:reduce'));assert.ok(t.includes('.optical-lens'));});
test('unknown route and API GET rejected',async()=>{assert.equal((await request('/missing')).status,404);assert.equal((await request('/api/inquiries')).status,405);});
const payload={name:'QA Test',email:'qa@example.com',organization:'Test Organization',service:'diagnostic',deadline:'January',details:'Synthetic QA inquiry for private database only.'};
const post=(p=payload,headers={},path='/api/inquiries')=>request(path,{method:'POST',headers:{'content-type':'application/json',origin,...headers},body:JSON.stringify(p)});
test('valid JSON inquiry stored in SQLite with actual bound insertion',async()=>{const r=await post();assert.equal(r.status,201);const b=await r.json();assert.equal(b.ok,true);assert.match(b.reference,/^[a-f0-9]{8}$/);assert.ok(!JSON.stringify(b).includes(payload.email));const row=db.prepare('SELECT * FROM inquiries WHERE id LIKE ?').get(b.reference+'%');assert.equal(row.details,payload.details);assert.equal(row.email,payload.email);});
for(const [label,data] of [['missing name',{name:''}],['bad email',{email:'nope'}],['invalid service',{service:'unknown'}],['short details',{details:'short'}],['long details',{details:'a'.repeat(4001)}],['long name',{name:'a'.repeat(101)}],['robot trap',{website:'spam'}],['long organization',{organization:'a'.repeat(151)}],['long deadline',{deadline:'a'.repeat(101)}]])test(label+' rejected',async()=>assert.equal((await post({...payload,...data})).status,400));
test('cross origin rejected',async()=>assert.equal((await post(payload,{origin:'https://unrelated.example'})).status,403));
test('bad JSON rejected',async()=>assert.equal((await request('/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:'{'})).status,400));
test('oversized request rejected',async()=>assert.equal((await post({...payload,details:'x'.repeat(17000)})).status,400));
test('no DB reports temporary failure',async()=>assert.equal((await handle(new Request(origin+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),{})).status,503));
test('insertion failure is not reported as success',async()=>{const broken={DB:{prepare(){return{bind(){return{run(){throw Error('failure')}}}}}}};assert.equal((await handle(new Request(origin+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),broken)).status,503);});
test('anonymous inbox fails closed without a configured authentication adapter',async()=>{const r=await request('/studio/inquiries');assert.equal(r.status,401);assert.ok(!(await r.text()).includes(payload.email));});
test('configured sign-in link is same-origin',async()=>{const r=await handle(new Request(origin+'/studio/inquiries'),{...env,STUDIO_SIGN_IN_PATH:'/auth/sign-in'});assert.equal(r.status,302);assert.equal(r.headers.get('location'),origin+'/auth/sign-in');for(const path of ['//other.example','https://other.example'])assert.equal((await handle(new Request(origin+'/studio/inquiries'),{...env,STUDIO_SIGN_IN_PATH:path})).status,401);});
test('client identity headers cannot authenticate a request',async()=>{const r=await request('/studio/inquiries',{headers:{'x-user-id':'test-owner','x-user-email':ownerEmail,'x-verified-email':'true'}});assert.equal(r.status,401);});
test('unverified owner identity cannot access private data',async()=>{const r=await request('/studio/inquiries',{}, {...owner,emailVerified:false});assert.equal(r.status,403);});
test('authenticated non-owner cannot read inquiries',async()=>{const r=await request('/studio/inquiries',{}, {subject:'example-user',email:'someone@example.com',emailVerified:true});assert.equal(r.status,403);assert.ok(!(await r.text()).includes(payload.email));});
test('owner inbox can read saved inquiry and escapes values',async()=>{await post({...payload,name:'<script>bad</script>'});const r=await request('/studio/inquiries',{},owner);assert.equal(r.status,200);const t=await r.text();assert.ok(t.includes('qa@example.com'));assert.ok(t.includes('&lt;script&gt;bad&lt;/script&gt;'));assert.ok(!t.includes('<script>bad</script>'));assert.equal(r.headers.get('cache-control'),'no-store');});
test('native HTML form fallback works',async()=>{const r=await request('/api/inquiries',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(payload).toString()});assert.equal(r.status,200);assert.match(await r.text(),/Inquiry received/);});
test('home editorial story retains three scenes and source-checked evidence',async()=>{const r=await request('/'),html=await r.text();assert.match(html,/id="editorial-sequence"/);assert.equal((html.match(/data-story-step="[012]"/g)||[]).length,3);assert.match(html,/8.91 ± 0.9/);assert.match(html,/9.44 ± 0.5/);assert.match(html,/Authors' preferred result/);assert.match(html,/doi.org\/10.3390\/ma11112142/);assert.doesNotMatch(html,/12\.5 percentage points|68 of 120/);});
test('editorial sequence exposes three buttons, static no-JS fallback and reduced motion',async()=>{const h=await(await request('/')).text(),js=await(await request('/site.js')).text(),css=await(await request('/style.css')).text();assert.equal((h.match(/data-film-step="[012]"/g)||[]).length,3);assert.match(h,/class="film-controls" role="group"/);assert.match(js,/scene.hidden=i!==index/);assert.match(js,/filmStage.dataset.active/);assert.match(js,/!reduced.matches/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/film-scene\[hidden\]/);assert.match(js,/storyLayout=matchMedia/);assert.match(css,/film-scroll \.film-stage\{position:sticky/);assert.match(js,/window.scrollTo/);});

const collaboration={name:'Synthetic Collaborator QA',email:'collaborator@example.com',organization:'QA',service:'collaboration',area:'editing',portfolio:'https://example.com/',availability:'ET',details:'Synthetic expression of interest to verify private storage.'};
const feedback={name:'Synthetic Feedback QA',email:'feedback@example.com',service:'feedback',basis:'public',quote_permission:'yes',details:'Synthetic private review of public materials.'};
test('collaboration submission stores a labeled record with no public disclosure',async()=>{const r=await post(collaboration);assert.equal(r.status,201);const b=await r.json();const row=db.prepare('SELECT * FROM inquiries WHERE id LIKE ?').get(b.reference+'%');assert.equal(row.service,'collaboration');assert.match(row.details,/Research and technical editing/);assert.match(row.details,/https:\/\/example.com/);assert.ok(!JSON.stringify(b).includes(collaboration.email));});
test('feedback explicitly records basis and separate quote approval requirement',async()=>{const r=await post(feedback);assert.equal(r.status,201);const b=await r.json();const row=db.prepare('SELECT * FROM inquiries WHERE id LIKE ?').get(b.reference+'%');assert.equal(row.service,'feedback');assert.match(row.details,/Reviewed public materials only/);assert.match(row.details,/separate publication approval required/);const home=await(await request('/')).text();assert.ok(!home.includes(feedback.details));});
test('feedback without checkbox stays private only',async()=>{const {quote_permission,...p}=feedback;const r=await post(p);const b=await r.json();const row=db.prepare('SELECT * FROM inquiries WHERE id LIKE ?').get(b.reference+'%');assert.match(row.details,/Private only; no quote permission/);});
test('new application and feedback fields are validated',async()=>{for(const p of [{...collaboration,area:'invalid'},{...collaboration,portfolio:'javascript:alert(1)'},{...feedback,basis:'unknown'},{...feedback,quote_permission:'publish-now'}])assert.equal((await post(p)).status,400);});
test('partner and press inquiry categories are accepted',async()=>{for(const service of ['partner','media'])assert.equal((await post({...payload,service})).status,201);});
test('owner inbox filters collaborators and feedback without exposing them publicly',async()=>{const r=await request('/studio/inquiries?kind=collaboration',{},owner);assert.equal(r.status,200);const h=await r.text();assert.match(h,/Synthetic Collaborator QA/);assert.ok(!h.includes('Synthetic Feedback QA'));assert.match(h,/Private feedback/);const f=await request('/studio/inquiries?kind=feedback',{},owner);assert.match(await f.text(),/Synthetic Feedback QA/);assert.equal((await request('/studio/inquiries?kind=feedback')).status,401);});
test('native HTML submission fallback also works for new forms',async()=>{const r=await request('/api/inquiries',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(collaboration).toString()});assert.match(await r.text(),/Expression of interest received/);const f=await request('/api/inquiries',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(feedback).toString()});assert.match(await f.text(),/Feedback received/);});

test('public pages and scripts do not disclose founder identity',async()=>{for(const path of [...pages,'/site.js','/style.css']){const body=await(await request(path)).text();assert.doesNotMatch(body,/owner@example\.com|test-owner|STUDIO_OWNER_EMAIL/i,path);}});

test('all valid form types send a minimized private notification after storage',async()=>{
 const original=globalThis.fetch,notices=[];
 try{
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'https://formspree.io/f/TESTONLY');
   assert.equal(options.method,'POST');
   const n=JSON.parse(options.body);notices.push(n);
   assert.ok(db.prepare('SELECT id FROM inquiries WHERE id LIKE ?').get(n.reference+'%'),'saved before external send');
   return Response.json({ok:true});
  };
  for(const record of [payload,collaboration,feedback,{...payload,service:'partner'}]){
   const r=await handle(new Request(origin+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(record)}),{DB,STUDIO_PUBLIC_ORIGIN:origin,INQUIRY_NOTIFICATION_ENDPOINT:'https://formspree.io/f/TESTONLY'});
   assert.equal(r.status,201);
   const receipt=await r.json(),n=notices.at(-1),row=db.prepare('SELECT * FROM inquiries WHERE id LIKE ?').get(receipt.reference+'%');
   assert.equal(row.notification_state,'accepted');
   assert.equal(n.reference,receipt.reference);
   assert.match(n.private_inbox,/^https:\/\/aftertext\.example\/studio\/inquiries\?kind=/);
   assert.ok(!JSON.stringify(n).includes(record.email));
   assert.ok(!JSON.stringify(n).includes(record.name));
   assert.ok(!JSON.stringify(n).includes(record.details));
   assert.ok(!JSON.stringify(receipt).includes('formspree'));
  }
  assert.equal(notices.length,4);
  const bad=await handle(new Request(origin+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...payload,email:'bad'})}),{DB,STUDIO_PUBLIC_ORIGIN:origin,INQUIRY_NOTIFICATION_ENDPOINT:'https://formspree.io/f/TESTONLY'});
  assert.equal(bad.status,400);assert.equal(notices.length,4);
 }finally{globalThis.fetch=original;}
});
test('notification outage preserves the inquiry and records unsuccessful delivery',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>Response.json({ok:false},{status:503});
  const r=await handle(new Request(origin+'/api/inquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),{DB,STUDIO_PUBLIC_ORIGIN:origin,INQUIRY_NOTIFICATION_ENDPOINT:'https://formspree.io/f/TESTONLY'});
  assert.equal(r.status,201);const receipt=await r.json();
  assert.equal(db.prepare('SELECT notification_state FROM inquiries WHERE id LIKE ?').get(receipt.reference+'%').notification_state,'failed');
 }finally{globalThis.fetch=original;}
});
test('inbox reports notification status only to the authenticated owner',async()=>{
 
 const r=await request('/studio/inquiries',{},owner);const h=await r.text();
 assert.match(h,/Email notification accepted/);assert.match(h,/Email notification not confirmed/);
 for(const p of [...pages,'/site.js','/style.css']){const h=await(await request(p)).text();assert.doesNotMatch(h,/owner@example\.com|formspree\.io\/f\/|INQUIRY_NOTIFICATION_ENDPOINT/i);}
});

test('paired design flags missing joint outcomes and keeps Q5 open without claiming an observed p-value',async()=>{
 const h=await(await request('/example')).text();
 assert.match(h,/id="query-q5"/);
 assert.match(h,/two-sided exact/);
 assert.match(h,/McNemar test/);
 assert.match(h,/0\.000061 and 0\.1374/);
 assert.match(h,/hypothetical values consistent with the margins/);
 assert.match(h,/OPEN \/ Paired outcomes/);
 assert.match(h,/12\.5 percentage-point difference descriptively/);
 const js=await(await request('/site.js')).text();
 assert.match(h,/case-appendix/);
 assert.doesNotMatch(js,/Q5 \/ Paired results/);
 const exact=(b,c)=>{let n=b+c,coefficient=1,sum=1;for(let k=1;k<=b;k++){coefficient=coefficient*(n-k+1)/k;sum+=coefficient;}return Math.min(1,2*sum/2**n);};
 const possible=Array.from({length:38},(_,b)=>exact(b,b+15));
 assert.ok(Math.abs(Math.min(...possible)-0.00006103515625)<1e-12);
 assert.ok(Math.abs(Math.max(...possible)-0.137367971355652)<1e-12);
});

test('pricing is a dedicated route and scope/fees match Practice',async()=>{
 const a=await(await request('/pricing')).text(),b=await(await request('/practice')).text();
 for(const v of ['From $350','From $800','From $1,000','Up to 2,500 words','Up to 4,000 words','Up to 30 outputs','3 business days','7–10 business days','5–7 business days']){assert.ok(a.includes(v),v);assert.ok(b.includes(v),v)}
 const h=await(await request('/')).text();const nav=h.match(/<nav id="main-nav"[^>]*>(.*?)<\/nav>/s)[1];assert.match(nav,/href="\/pricing"/);assert.doesNotMatch(nav,/href="\/join"/);
});
test('six method and example stage labels match; pending author approval',async()=>{
 const p=await(await request('/practice')).text(),e=await(await request('/example')).text();
 const stages=[...p.matchAll(/class="stage-index"><span>0[1-6]<\/span><small>([^<]+)<\/small>/g)].map(m=>m[1]);
 const cases=[...e.matchAll(/STAGE 0[1-6] \/ ([^<]+)/g)].map(m=>m[1]);assert.deepEqual(stages,cases);
 assert.deepEqual(stages,['INTAKE','SOURCE DRAFT','DIAGNOSTIC','AUTHOR QUERIES','REVISED DRAFT','DELIVERY']);
 assert.match(e,/Final approval is pending; Q5 remains open/);assert.doesNotMatch(e,/Human authors reviewed and approved the final report/);
});
test('real pilot is separately presented and results accurately scoped',async()=>{
 const b=await(await request('/benchmark')).text(),h=await(await request('/')).text(),e=await(await request('/evaluations')).text();
 for(const x of ['original pilot outputs','90 fresh generations','+25.5','+0.053','0.031','0.010','Machine annotation','not independent human ratings','Ten frozen packets','147'])assert.ok(b.toLowerCase().includes(x.toLowerCase()),x);
 assert.match(b,/not establish quality rankings/);assert.match(b,/not preregistered or peer reviewed/);assert.match(h,/href="\/benchmark"/);assert.match(e,/href="\/benchmark"/);assert.doesNotMatch(h,/<figure class="evidence-graphic\b/);assert.match(h,/“Lowest” was the wrong word/);
});
test('Geist webfonts, pinned rubric and ASCII type treatment are present',async()=>{
 for(const path of ['/fonts/Geist-Variable-Latin.woff2','/fonts/Geist-Variable-LatinExt.woff2']){const r=await request(path);assert.equal(r.status,200);assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,4).toString(),'wOF2')}
 const l=await(await request('/fonts/OFL-Geist.txt')).text();assert.match(l,/SIL OPEN FONT LICENSE/i);
 const css=await(await request('/style.css')).text();assert.match(css,/\.evidence-panel\{position:sticky/);assert.match(css,/--sans:"Geist"/);assert.match(css,/\.ascii-transition\.ascii-ready canvas/);
 const h=await(await request('/')).text();assert.match(h,/data-ascii="Evidence"/);assert.match(h,/stroke-width="2.25"/);assert.doesNotMatch(h,/Share the material, intended publication/);
});

test('footer has coherent sections, actual brand mark, contact and all public destinations',async()=>{
 const h=await(await request('/')).text(), f=h.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/)[1];
 assert.match(f,/aria-label="Aftertext home"/);assert.equal((f.match(/<ellipse /g)||[]).length,5);
 assert.match(f,/Contact the studio/);
 assert.equal((f.match(/class="footer-column"/g)||[]).length,3);
 for(const p of [...pages,'/about#photography'])assert.ok(f.includes('href="'+p+'"'),p);
 const css=await(await request('/style.css')).text();
 assert.match(css,/\.site-footer \.footer-top \.footer-links\{[\s\S]*?grid-template-columns:1fr 1fr 1\.15fr/);
 assert.match(css,/@media\(max-width:560px\)[\s\S]*?grid-template-columns:1fr 1fr/);
 assert.match(css,/\.site-footer a:focus-visible/);
});

test('customer-facing metrics explain vocabulary variation, and illustrative results are distinctly labelled',async()=>{const h=await(await request('/')).text(),b=await(await request('/benchmark')).text(),e=await(await request('/example')).text();for(const x of ['9.44','8.91','correct number but misrepresented its meaning'])assert.ok(h.includes(x),x);assert.doesNotMatch(h,/MATTR|style-list words|31.5%|280 rotated/);assert.match(b,/2.7 more distinct words/);assert.match(b,/Why vocabulary variety is not a quality measure/);assert.match(e,/numerical results are constructed/);assert.doesNotMatch(h,/Fictional/i);});

test('hero uses a cinematic actual macro, and retrieval example explains contextual passages',async()=>{const h=await(await request('/')).text(),js=await(await request('/site.js')).text(),css=await(await request('/style.css')).text();assert.match(h,/class="studio-spread-figure"/);assert.match(h,/src="\/assets\/fibres.webp"/);assert.match(h,/The number is in the paper/);assert.match(h,/The lowest value was not the preferred result/);assert.match(css,/hero-type-enter/);assert.match(css,/hero-photo-open/);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(js,/span\(\)\*\(\(index\+\.5\)\/3\)/);});

test('extended benchmark explains style clustering, position-bias validation and two source-checked examples',async()=>{const h=await(await request('/')).text(),b=await(await request('/benchmark')).text();for(const x of ['31.5%','1.278','1.867','0.685','8.12%','0.92%','280 forced-letter judgments','A, 40/40','A, 30/30','A, 27/30','37 of 40','28 of 30','no stable source preference','0.856','0.838','0.800','0.770','not a test of plagiarism','not 280 independent observations'])assert.ok(b.toLowerCase().includes(x.toLowerCase()),x);assert.doesNotMatch(h,/31.5%/);assert.match(b,/independent blinded editorial comparison/);assert.match(b,/9,512 ÷ \(50 × 227\)/);});

test('new editorial introduction preserves the animated opening and reduced motion fallback',async()=>{const h=await(await request('/')).text(),c=await(await request('/style.css')).text(),j=await(await request('/site.js')).text();assert.match(h,/class="studio-intro"/);assert.match(h,/class="studio-spread-figure"/);assert.match(h,/data-ascii="Evidence"/);assert.match(h,/class="opening-scene"/);for(const a of ['hero-specimen-focus','hero-inspection-sweep','hero-proof-arrival','hero-strike-draw','hero-query-arrival'])assert.ok(c.includes(a));assert.match(c,/prefers-reduced-motion:reduce/);assert.match(j,/--photo-drift/);});


test('ASCII opening is scroll-scrubbed, reversible, and reveals the editorial introduction',async()=>{const h=await(await request('/')).text(),c=await(await request('/style.css')).text(),j=await(await request('/site.js')).text();assert.match(h,/data-opening/);assert.match(h,/opening-glyphs/);assert.match(h,/Read against<br>the evidence\./);assert.match(h,/href="#studio-intro"/);assert.match(c,/opening-pinned \.opening-stage\{position:sticky/);assert.match(c,/--opening-left/);assert.match(j,/--opening-unfold/);assert.match(j,/getImageData/);assert.match(j,/drawImage\(atlas/);assert.match(j,/root.offsetHeight-stage.offsetHeight/);assert.match(j,/opening-dismissed/);assert.match(j,/scene.inert/);assert.match(c,/opening-runway\.opening-ready \.opening-scene\{display:none!important/);assert.match(h,/id="studio-intro" class="studio-intro"/);});

test('homepage keeps technical statistics in the research report and describes manuscript editing at a glance',async()=>{const h=await(await request('/')).text(),j=await(await request('/site.js')).text(),b=await(await request('/benchmark')).text(),e=await(await request('/example')).text(),c=await(await request('/style.css')).text();assert.match(h,/We edit scientific papers/);assert.match(h,/AI-assisted drafts/);assert.match(h,/Sample manuscript edit/);assert.match(c,/#sample\.demo-section h2\{font-size:clamp\(35px,3.8vw,64px\)/);assert.doesNotMatch(h,/MATTR|style-list words|12.5 percentage points|68\s*\/\s*120|83\s*\/\s*120/);assert.match(j,/The authors considered 9.44/);assert.match(j,/5.93 ± 0.3/);assert.match(b,/31.5%/);assert.match(b,/MATTR-50/);assert.match(b,/280 forced-letter judgments/);assert.match(e,/actual-audit/);assert.match(e,/case-appendix/);assert.match(e,/not Aftertext benchmark data/);});

test('post-opening spread avoids the duplicate quote card, links to the actual audit and uses a credited macro',async()=>{const h=await(await request('/')).text(),c=await(await request('/style.css')).text(),j=await(await request('/site.js')).text();assert.match(h,/studio-spread-head/);assert.match(h,/studio-spread-body/);assert.match(h,/src="\/assets\/pulp.webp"/);assert.match(h,/href="\/example#actual-audit"/);assert.doesNotMatch(h,/studio-proof-page/);assert.match(c,/studio-spread-figure img/);assert.match(j,/--studio-reveal/);});

test('shared masthead gives the brand mark and wordmark breathing room; favicon is white and green',async()=>{
 const h=await(await request('/')).text(), css=await(await request('/style.css')).text();
 assert.match(h,/class="wordmark"[^>]*><svg viewBox="-2 -2 70 38"/);
 assert.match(h,/href="\/assets\/mark\.svg\?v=2"/);
 assert.match(css,/\.site-header \.wordmark\{[^}]*padding-block:4px;overflow:visible/);
 assert.match(css,/\.site-header \.wordmark span\{[^}]*line-height:1\.2/);
 const favicon=await(await request('/assets/mark.svg?v=2')).text();
 assert.match(favicon,/<rect width="80" height="80" fill="#fff"\/>/);
 assert.match(favicon,/stroke="#173628"/);
 assert.equal((favicon.match(/<ellipse /g)||[]).length,5);
});

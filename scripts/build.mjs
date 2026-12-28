import { readFile, mkdir, rm, writeFile, cp, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const root=resolve(fileURLToPath(new URL('..',import.meta.url))),web=resolve(root,'web'),dist=resolve(root,'dist');
const read=async name=>readFile(resolve(web,name),'utf8');
const template=await read('layout.html'),method=(await read('method-fragment.html')).replace('href="#case-study"','href="/example"');
const pricing=await read('pricing-fragment.html');
const example=(await read('example-fragment.html')).replaceAll(/<button class="cta" data-inquiry>(.*?)<\/button>/g,'<a class="button" href="/contact">$1</a>');
const pages=[
 ['/', 'home','Read against the evidence','Aftertext edits technical reports and checks how faithfully AI systems describe research findings.'],
 ['/pricing','pricing','Pricing','Starting scopes, fees and delivery estimates for manuscript editing and model evaluation.'],
 ['/benchmark','benchmark','Scientific Writing Benchmark 001','Exploratory pilot findings from 120 genuine AI abstracts and revisions across ten source papers.'],
 ['/practice','practice','Editorial practice','Manuscript diagnostics, publication editing and model writing evaluations.'],
 ['/evaluations','evaluations','Model writing evaluation','An interactive editorial scoring rubric for illustrative model summaries.'],
 ['/example','example','A paper in review','A complete illustrative editorial engagement from intake to delivery.'],
 ['/about','about','About the studio','Aftertext is an independent research editorial practice.'],
 ['/contact','contact','Contact','Contact Aftertext to discuss a research writing or evaluation project.'],
 ['/join','join','Join the team','Expressions of interest for future independent editorial and evaluation collaboration.'],
 ['/standards','standards','Standards and confidentiality','Aftertext editorial practice, confidentiality, AI use and contact information.'],
 ['/feedback','feedback','Feedback and recommendations','Share honest private feedback or a professional recommendation.']
];
const assets=Object.create(null);
const cssHash=createHash('sha256').update(await read('style.css')).digest('hex').slice(0,10),scriptHash=createHash('sha256').update(await read('site.js')).digest('hex').slice(0,10);
for(const [path,page,title,description] of pages){
 let body=(await read(page+'.html')).replace('{{METHOD}}',method).replace('{{CASE}}',example).replace('{{PRICING}}',pricing);
 const nav=['practice','evaluations','benchmark','example','about','pricing'].map(id=>pages.find(x=>x[1]===id)).map(([href,key])=>'<a href="'+href+'"'+(key===page?' aria-current="page"':'')+'>'+key[0].toUpperCase()+key.slice(1)+'</a>').join('');
 const html=template.replace('{{TITLE}}',title).replace('{{DESCRIPTION}}',description).replace('{{PAGE}}',page).replace('{{NAV}}',nav).replace('{{CURRENT_CONTACT}}',page==='contact'?'aria-current="page"':'').replace('{{CONTENT}}',body).replace('href="/style.css"','href="/style.css?v='+cssHash+'"').replace('src="/site.js"','src="/site.js?v='+scriptHash+'"');
 assert(!html.includes('{{'),'unresolved template variable: '+page);
 assets[path]={type:'text/html; charset=utf-8',text:html};
}
for(const [file,type] of [['style.css','text/css; charset=utf-8'],['site.js','text/javascript; charset=utf-8'],['assets/mark.svg','image/svg+xml']])assets['/'+file]={type,text:await read(file)};
for(const file of ['assets/darkfield.webp','assets/fibres.webp','assets/silk.webp','assets/pulp.webp','assets/yucca.webp','assets/cattail.webp','assets/nanocrystals.webp','fonts/BricolageGrotesque-Variable.woff2','fonts/HankenGrotesk-Variable.woff2','fonts/Newsreader-Variable.woff2','fonts/Geist-Variable-Latin.woff2','fonts/Geist-Variable-LatinExt.woff2'])assets['/'+file]={type:file.endsWith('.webp')?'image/webp':'font/woff2',base64:(await readFile(resolve(web,file))).toString('base64')};
for(const name of ['OFL-BricolageGrotesque.txt','OFL-HankenGrotesk.txt','OFL-Newsreader.txt','OFL-Geist.txt'])assets['/fonts/'+name]={type:'text/plain; charset=utf-8',text:await read('fonts/'+name)};
const runtime=await readFile(resolve(root,'worker/runtime.mjs'),'utf8');
await rm(dist,{recursive:true,force:true});await mkdir(resolve(dist,'server'),{recursive:true});
await writeFile(resolve(dist,'server/index.js'),'const ASSETS='+JSON.stringify(assets)+';\n'+runtime);
await cp(resolve(root,'drizzle'),resolve(dist,'drizzle'),{recursive:true});
console.log('Built Aftertext Worker:',Object.keys(assets).length,'routes/assets; embedded binary artwork and fonts.');

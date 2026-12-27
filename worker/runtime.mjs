const SERVICES={diagnostic:'Manuscript diagnostic',publication:'Publication editing',evaluation:'Model writing evaluation',other:'Other / ongoing editorial support',partner:'Partnership / recurring editorial support',media:'Press / professional inquiry',collaboration:'Collaboration expression of interest',feedback:'Private feedback'};
const AREAS={editing:'Research and technical editing',review:'Subject-matter review',evaluation:'Model writing evaluation',other:'Other / multiple areas'};
const BASES={client:'Worked with Aftertext (self-reported; verify)',colleague:'Knows the studio editor’s work independently (self-reported; verify)',public:'Reviewed public materials only',other:'Other / first-time visitor'};
const TYPES={all:'All submissions',projects:'Client and partnership inquiries',collaboration:'Collaboration',feedback:'Private feedback'};
function typeOf(service){return service==='collaboration'?'collaboration':service==='feedback'?'feedback':'projects';}
function isPublicLink(value){if(!value)return true;try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}}

const HEADERS={'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
const escapeHtml=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const json=(s,status=200)=>Response.json(s,{status,headers:{...HEADERS,'Cache-Control':'no-store'}});
const html=(s,status=200)=>new Response(s,{status,headers:{...HEADERS,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
// Identity must come from a server-verified authentication adapter, not a request header.
const protectedInbox=(identity,env)=>typeof env.STUDIO_OWNER_EMAIL==='string'&&!!env.STUDIO_OWNER_EMAIL.trim()&&
 typeof identity?.subject==='string'&&!!identity.subject&&identity.emailVerified===true&&
 typeof identity.email==='string'&&identity.email.trim().toLowerCase()===env.STUDIO_OWNER_EMAIL.trim().toLowerCase();
function inboxOrigin(value){
 try{const parsed=new URL(value);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password&&parsed.pathname==='/'&&!parsed.search&&!parsed.hash?parsed.origin:null;}catch{return null;}
}
function signInPath(value,origin){
 if(typeof value!=='string'||!value.startsWith('/'))return null;
 try{const target=new URL(value,origin);return target.origin===origin?target.href:null;}catch{return null;}
}
const fail=(error,status=400)=>json({ok:false,error},status);
function trimText(value,max,required=false){if(typeof value!=='string')return required?null:'';const text=value.trim();return text.length>max||required&&!text?null:text;}
async function getPayload(req){
 const type=req.headers.get('content-type')||'';if(Number(req.headers.get('content-length')||0)>16000)throw Error('too large');
 const reader=req.body?.getReader();if(!reader)throw Error('No body');
 const decoder=new TextDecoder();let text='',len=0;
 for(;;){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>16000){await reader.cancel();throw Error('too large');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();
 if(type.includes('application/json'))return JSON.parse(text);
 if(type.includes('application/x-www-form-urlencoded'))return Object.fromEntries(new URLSearchParams(text));
 throw Error('Unsupported payload');
}
const NOTIFICATION_STATUS={accepted:'Email notification accepted',failed:'Email notification not confirmed',pending:'Email notification pending',not_configured:'Email notification not configured',legacy:'Received before email notifications'};
// The destination is configured in the private Formspree account and its endpoint is a server secret.
// The notification carries no visitor-provided text or contact information; the complete record stays in D1.
async function notifyOwner(env,{id,created,service}){
 const endpoint=env.INQUIRY_NOTIFICATION_ENDPOINT,publicOrigin=inboxOrigin(env.STUDIO_PUBLIC_ORIGIN);
 if(!publicOrigin||typeof endpoint!=='string'||!/^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(endpoint))return 'not_configured';
 const reference=id.slice(0,8),category=SERVICES[service],inbox=publicOrigin+'/studio/inquiries?kind='+typeOf(service);
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},redirect:'error',signal:AbortSignal.timeout(7000),body:JSON.stringify({subject:'Aftertext: '+category,message:'A new website submission has been saved. Sign in to your private studio inbox to read the complete submission.',category,reference,submitted_at:created,private_inbox:inbox})});
  const receipt=await response.json().catch(()=>null);
  if(response.ok&&receipt?.ok===true)return 'accepted';
  console.error('Inquiry notification not confirmed',reference,response.status);
 }catch{console.error('Inquiry notification request failed',reference);}
 return 'failed';
}
export async function handle(request,env={},identity=null){
 const url=new URL(request.url),method=request.method,pathname=url.pathname.replace(/\/$/,'')||'/';
 if(pathname==='/api/inquiries'){
  if(method!=='POST')return fail('Method not allowed.',405);
  const origin=request.headers.get('origin');if(origin&&origin!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return fail('Please submit from the Aftertext inquiry form.',403);
  if(!env.DB)return fail('The inquiry service is temporarily unavailable. Please try again shortly.',503);
  let p;try{p=await getPayload(request);}catch{return fail('Please check your inquiry and try again.');}
  if(!p||typeof p!=='object'||Array.isArray(p))return fail('Invalid inquiry.');
  if(typeof p.website==='string'&&p.website.trim())return fail('Please submit from the inquiry form.');
  const name=trimText(p.name,100,true),email=trimText(p.email,200,true),organization=trimText(p.organization,150),service=trimText(p.service,40,true),deadline=trimText(p.deadline,100),details=trimText(p.details,4000,true);
  if(!name||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||organization===null||deadline===null||!Object.hasOwn(SERVICES,service)||!details||details.length<10)return fail('Please provide a name, valid email, inquiry type and details (at least ten characters).');
  let recordDetails=details;
  if(service==='collaboration'){
    const area=trimText(p.area,40,true),portfolio=trimText(p.portfolio,500),availability=trimText(p.availability,140);
    if(!Object.hasOwn(AREAS,area)||portfolio===null||availability===null||!isPublicLink(portfolio))return fail('Please select an area of interest and enter a valid public portfolio URL, if provided.');
    recordDetails='Area: '+AREAS[area]+'\nPublic portfolio: '+(portfolio||'Not provided')+'\nAvailability: '+(availability||'Not provided')+'\n\n'+details;
  }
  if(service==='feedback'){
    const basis=trimText(p.basis,30,true);
    if(!Object.hasOwn(BASES,basis)||![undefined,null,'','yes'].includes(p.quote_permission))return fail('Please select how you know the work and check your quote preference.');
    const permission=p.quote_permission==='yes'?'May contact about a possible quote; separate publication approval required':'Private only; no quote permission';
    recordDetails='Basis of feedback: '+BASES[basis]+'\nQuote preference: '+permission+'\n\n'+details;
  }
  const id=crypto.randomUUID(),created=new Date().toISOString();
  try{await env.DB.prepare('INSERT INTO inquiries (id, created_at, name, email, organization, service, deadline, details, notification_state) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id,created,name,email,organization,service,deadline,recordDetails,'pending').run();}
  catch{return fail('The inquiry could not be saved. Please try again shortly.',503);}
  // Persist first; a provider outage must not lose a submission or encourage duplicate submissions.
  const notificationState=await notifyOwner(env,{id,created,service});
  try{await env.DB.prepare('UPDATE inquiries SET notification_state = ? WHERE id = ?').bind(notificationState,id).run();}
  catch{console.error('Unable to record notification status',id.slice(0,8));}
  if((request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded')){
   const receipt=service==='collaboration'?['Expression of interest received','Your expression of interest has been saved privately.']:service==='feedback'?['Feedback received','Your feedback has been saved privately. Nothing has been published.']:['Inquiry received','Your inquiry has been received.'];
   return html(simplePage(receipt[0],'<p>'+receipt[1]+' Reference: '+escapeHtml(id.slice(0,8))+'.</p><a class="button" href="/">Return to Aftertext</a>'));
  }
  return json({ok:true,reference:id.slice(0,8)},201);
 }
 if(pathname==='/studio/inquiries'){
  if(method!=='GET'&&method!=='HEAD')return html(simplePage('Method not allowed',''),405);
  if(!identity){
   const signIn=signInPath(env.STUDIO_SIGN_IN_PATH,url.origin);
   if(signIn)return Response.redirect(signIn,302);
   return html(simplePage('Access restricted','<p>Studio authentication is required to open the private inbox.</p>'),401);
  }
  if(!protectedInbox(identity,env))return html(simplePage('Access restricted','<p>This page is available only to the studio owner.</p>'),403);
  if(!env.DB)return html(simplePage('Inbox unavailable','<p>The database is temporarily unavailable.</p>'),503);
  let rows;try{rows=(await env.DB.prepare('SELECT id, created_at, name, email, organization, service, deadline, details, notification_state FROM inquiries ORDER BY created_at DESC LIMIT 200').all()).results||[];}catch{return html(simplePage('Inbox unavailable','<p>The database is temporarily unavailable.</p>'),503);}
  const requested=url.searchParams.get('kind')||'all',kind=Object.hasOwn(TYPES,requested)?requested:'all';
  const filtered=kind==='all'?rows:rows.filter(r=>typeOf(r.service)===kind);
  const filters='<nav class="inbox-filters" aria-label="Filter submissions">'+Object.entries(TYPES).map(([k,label])=>'<a href="/studio/inquiries?kind='+k+'"'+(kind===k?' aria-current="page"':'')+'>'+escapeHtml(label)+' ('+(k==='all'?rows.length:rows.filter(r=>typeOf(r.service)===k).length)+')</a>').join('')+'</nav>';
  const entries=filtered.map(r=>'<article class="inbox-entry"><span class="kicker">'+escapeHtml(r.created_at)+' · '+escapeHtml(r.id.slice(0,8))+'</span><h3>'+escapeHtml(r.name)+'</h3><p>'+escapeHtml(r.email)+' · '+escapeHtml(r.organization||'No organization')+'</p><p><b>Type:</b> '+escapeHtml(SERVICES[r.service]||r.service)+'<br><b>Notification:</b> '+escapeHtml(NOTIFICATION_STATUS[r.notification_state]||'Not confirmed')+(typeOf(r.service)==='projects'?'<br><b>Deadline:</b> '+escapeHtml(r.deadline||'Not provided'):'')+'</p><pre>'+escapeHtml(r.details)+'</pre></article>').join('');
  return html(simplePage('Private inquiry inbox','<p>Latest '+rows.length+' submissions. Only the signed-in studio owner can view this page.</p>'+filters+'<p>'+escapeHtml(TYPES[kind])+': '+filtered.length+'</p>'+(entries||'<p>No matching submissions yet.</p>')));

 }
 if(method!=='GET'&&method!=='HEAD')return new Response('Method not allowed',{status:405,headers:HEADERS});
 const entry=ASSETS[pathname];if(!entry)return html(simplePage('Page not found','<p>The requested page could not be found.</p><a class="button" href="/">Return to Aftertext</a>'),404);
 const bytes=entry.base64?Uint8Array.from(atob(entry.base64),c=>c.charCodeAt(0)):entry.text;
 return new Response(method==='HEAD'?null:bytes,{headers:{...HEADERS,'Content-Type':entry.type,'Cache-Control':entry.type.startsWith('text/html')?'no-cache':'public, max-age=3600'}});
}
function simplePage(title,content){return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(title)+' | Aftertext</title><link rel="stylesheet" href="/style.css"><body><main class="admin-page wrap section-pad"><a href="/" class="wordmark"><span>Aftertext</span></a><h1 style="margin:35px 0">'+escapeHtml(title)+'</h1>'+content+'</main></body></html>';}
// Default Worker entry point deliberately denies private inbox access until a trusted
// authentication adapter explicitly calls handle(request, env, verifiedIdentity).
export default {fetch(request,env){return handle(request,env);}};

'use strict';
(() => {
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(pointer:fine)');
const nav=$('#main-nav'), toggle=$('.nav-toggle');
if(toggle && nav)toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open);toggle.querySelector('span').textContent=open?'−':'+';});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle?.getAttribute('aria-expanded')==='true'){toggle.click();toggle.focus();}});
const bar=$('.reading-progress i');const progress=()=>{const max=document.documentElement.scrollHeight-innerHeight;if(bar)bar.style.transform='scaleX('+Math.max(0,Math.min(1,max>0?scrollY/max:0))+')';};addEventListener('scroll',progress,{passive:true});progress();
if(!reduced.matches){
 document.documentElement.classList.add('js-motion');const items=$$('.reveal');
 if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('revealed');io.unobserve(e.target);}}),{threshold:.06});items.forEach(el=>io.observe(el));}else items.forEach(el=>el.classList.add('revealed'));
}
const cursor=$('.trailing-cursor');if(cursor&&fine.matches&&!reduced.matches){let tx=-100,ty=-100,x=-100,y=-100,raf=0;function glide(){x+=(tx-x)*.18;y+=(ty-y)*.18;cursor.style.transform='translate3d('+(x-cursor.offsetWidth/2)+'px,'+(y-cursor.offsetHeight/2)+'px,0)';if(Math.abs(tx-x)+Math.abs(ty-y)>.25){raf=requestAnimationFrame(glide);}else raf=0;}addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;tx=e.clientX;ty=e.clientY;cursor.classList.add('visible');cursor.classList.toggle('hover',!!e.target.closest('a,button,summary,input,textarea,select'));if(!raf)raf=requestAnimationFrame(glide);},{passive:true});document.addEventListener('pointerleave',()=>cursor.classList.remove('visible'));}
// Smooth, weighted desktop scrolling; retain native mobile, keyboard, scrollbar,
// horizontal gestures, nested controls and the reduced-motion preference.
if(fine.matches&&!reduced.matches&&innerWidth>900){
 let target=scrollY,frame=0,active=false,last=scrollY;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 function cancel(){if(frame)cancelAnimationFrame(frame);frame=0;active=false;target=scrollY;last=scrollY;}
 function step(){const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);target=clamp(target,0,max);const delta=target-scrollY;if(Math.abs(delta)<.65){scrollTo({top:target,behavior:'instant'});last=scrollY;frame=0;active=false;return;}scrollTo({top:scrollY+delta*.112,behavior:'instant'});last=scrollY;frame=requestAnimationFrame(step);}
 function nativeContainer(el){for(let v=el;v&&v!==document.body;v=v.parentElement){if(v.matches('textarea,select,input,.audit-table-wrap,[contenteditable=true]'))return true;const css=getComputedStyle(v);if(/auto|scroll/.test(css.overflowY)&&v.scrollHeight>v.clientHeight+4)return true;}return false;}
 addEventListener('wheel',e=>{if(!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||nativeContainer(e.target)||innerWidth<=900||reduced.matches)return;
  if(!active)target=scrollY;const unit=e.deltaMode===1?18:e.deltaMode===2?innerHeight:1;const max=Math.max(0,document.documentElement.scrollHeight-innerHeight),next=clamp(target+e.deltaY*unit*.79,0,max);
  if(next===target&&!active)return;e.preventDefault();target=next;active=true;if(!frame)frame=requestAnimationFrame(step);
 },{passive:false});
 addEventListener('pointerdown',cancel,{passive:true});addEventListener('keydown',cancel);addEventListener('touchstart',cancel,{passive:true});addEventListener('resize',cancel);addEventListener('hashchange',cancel);
 addEventListener('scroll',()=>{if(active&&Math.abs(scrollY-last)>120)cancel();},{passive:true});
}
// Page choreography. One animation frame follows native scroll position, never
// controls the visitor's progress through a chapter. Reduced motion stays static.
{
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));const ease=p=>p*p*(3-2*p);
 const photos=$$('[data-cinematic]');const plots=$$('[data-scroll-plot]');
 const reveals=$$('.motion-reveal,.price-table article,.method-stage,.case-block,.standards dl>div,.closing,.about-copy h2,.about-copy p,.contact-grid>div,.inquiry-form');
 const stages=$$('.method-stage,.case-block');
 reveals.forEach(el=>el.classList.add('motion-reveal'));
 // Preserve word order, whitespace, and line breaks; the ink effect is entirely visual.
 const inkHeads=$$('[data-ink]').map(el=>{
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
   nodes.forEach(node=>{const frag=document.createDocumentFragment();node.textContent.split(/(\s+)/).forEach(chunk=>{if(!chunk)return;if(/^\s+$/.test(chunk)){frag.append(chunk);return;}const span=document.createElement('span');span.className='ink-word';span.textContent=chunk;frag.append(span);});node.replaceWith(frag);});
   return {el,words:$$('.ink-word',el)};
 });
 let scheduled=false;const update=()=>{
  scheduled=false;const reduce=reduced.matches;const vh=innerHeight;const isMobile=innerWidth<760;
  for(const el of photos){
    const r=el.getBoundingClientRect();if(r.bottom<-140||r.top>vh+180)continue;
    const travel=clamp((vh-r.top)/(vh+r.height));const isHero=el.hasAttribute('data-hero');
    const drift=reduce?0:(travel-.5)*(isMobile?25:isHero?130:95);
    const zoom=reduce?1:isHero?1.075+.21*clamp(-r.top/r.height):1.075+.13*travel;
    el.style.setProperty('--photo-drift',drift.toFixed(2)+'px');el.style.setProperty('--photo-scale',zoom.toFixed(3));
    const entry=clamp((vh-r.top)/(vh*.32));el.style.setProperty('--photo-mask',(reduce?0:(1-ease(entry))*22).toFixed(2)+'%');
    if(isHero)el.style.setProperty('--hero-text-drift',reduce?'0px':(clamp(-r.top/r.height,0,.8)*84).toFixed(2)+'px');
  }
  for(const plot of plots){const r=plot.getBoundingClientRect();const p=reduce?1:clamp((vh-r.top)/(vh*.40));plot.style.setProperty('--plot-progress',(1-Math.pow(1-p,2)).toFixed(3));}
  for(const el of reveals){const r=el.getBoundingClientRect();if(r.height===0)continue;const old=parseFloat(el.style.getPropertyValue('--reveal-y'))||0;const p=reduce?1:clamp((vh-r.top+old)/(isMobile?vh*.25:vh*.36));const t=ease(p);el.style.setProperty('--reveal-y',((1-t)*(isMobile?14:40)).toFixed(2)+'px');el.style.setProperty('--reveal-opacity',(.55+t*.45).toFixed(3));}
  for(const {el,words} of inkHeads){const r=el.getBoundingClientRect();const p=reduce?1:clamp((vh-r.top-vh*.09)/(vh*.48));words.forEach((word,i)=>{const start=i/Math.max(1,words.length)*.60;const alpha=.30+.70*ease(clamp((p-start)/.40));word.style.setProperty('--ink-opacity',alpha.toFixed(3));});}
  if(stages.length){let current=null,best=Infinity;for(const el of stages){const r=el.getBoundingClientRect();if(!r.height||r.bottom<vh*.15||r.top>vh*.81)continue;const d=Math.abs(r.top-vh*.28);if(d<best){current=el;best=d;}}stages.forEach(el=>el.classList.toggle('scroll-current',el===current&&!reduce));}


 };
 const queue=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}};
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});reduced.addEventListener?.('change',queue);update();
}
// Scroll-led editing on larger displays; buttons are an equivalent keyboard/touch path.
{
 const film=$('[data-film]'),runway=$('.film-runway'),controls=$('.film-controls'),filmStage=$('.film-stage');
 const buttons=$$('[data-film-step]'),scenes=$$('[data-story-step]'),status=$('.film-status');
 const storyLayout=matchMedia('(min-width:861px) and (min-height:590px) and (prefers-reduced-motion:no-preference)');
 if(film&&runway&&controls&&filmStage&&buttons.length===3&&scenes.length===3){
  const names=['Draft','Evidence','Revision'];let active=-1,queued=false;
  const clamp=(n)=>Math.max(0,Math.min(1,n));
  const anchor=()=>($('.site-header')?.getBoundingClientRect().height||80)+3;
  const span=()=>Math.max(1,runway.offsetHeight-filmStage.offsetHeight);
  const select=(index,announce=true)=>{
   if(index===active)return;active=index;
   filmStage.dataset.active=String(index);
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   scenes.forEach((scene,i)=>scene.hidden=i!==index);
   if(status)status.textContent=announce?'Step '+(index+1)+' of 3: '+names[index]:'';
   if(!reduced.matches)scenes[index].animate([{opacity:.35,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:430,easing:'cubic-bezier(.22,.7,.25,1)'});
  };
  const syncMode=()=>{film.classList.toggle('film-scroll',storyLayout.matches);controls.hidden=false;};
  const update=()=>{
   queued=false;if(!storyLayout.matches)return;
   const r=runway.getBoundingClientRect();
   const total=clamp((anchor()-r.top)/span()),index=Math.min(2,Math.floor(total*3)),local=clamp(total*3-index);
   select(index,false);
   filmStage.style.setProperty('--film-local',local.toFixed(3));
   filmStage.style.setProperty('--film-annotation',clamp(local*2+.3).toFixed(3));
  };
  const queue=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};
  buttons.forEach((button,index)=>button.addEventListener('click',()=>{
   if(storyLayout.matches){
    const top=window.scrollY+runway.getBoundingClientRect().top-anchor();
    window.scrollTo({top:top+span()*((index+.5)/3),behavior:'instant'});
   }
   select(index,true);queue();
  }));
  storyLayout.addEventListener?.('change',()=>{syncMode();queue()});
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});
  syncMode();select(0,false);queue();
 }
}
const sampleData={
 draft:{label:'Abstract · Draft 01',title:'Advancing the effectiveness of retrieval',body:'Our findings demonstrate a significant improvement in answer accuracy, highlighting the broad potential of retrieval-based systems.',foot:'Source draft',side:'Evidence packet',notes:'<p>One documentation corpus. The same model answered the same 120 questions twice: without retrieved source passages, then with relevant passages provided as context at answer time. No model retraining is involved.</p><div class="measurements"><div><span>68 / 120</span><small>Without retrieval</small></div><div><span>83 / 120</span><small>With retrieval</small></div></div><p>No per-question paired outcomes, significance test or external benchmark.</p>'},
 annotated:{label:'Abstract · Audit 02',title:'Advancing the effectiveness of retrieval',body:'Our findings demonstrate a <mark>significant improvement</mark><sup class="annotation">01</sup> in answer accuracy, highlighting the <mark>broad potential</mark><sup class="annotation">02</sup> of retrieval-based systems.<sup class="annotation">03</sup>',foot:'Three editorial findings and an open methods query',side:'Editorial annotations',notes:'<div class="sample-issue"><strong>01 / Statistical overclaim</strong><p>No significance test was conducted. Report the observed difference descriptively.</p></div><div class="sample-issue"><strong>02 / Unsupported scope</strong><p>One corpus cannot establish broad generalizability.</p></div><div class="sample-issue"><strong>03 / Missing measurement</strong><p>Name the denominator and the two accuracy values.</p></div><div class="sample-issue"><strong>Q5 / Paired results</strong><p>Request per-question correctness outcomes for both configurations. Consider an exact McNemar test if the question pairs are independent. The aggregate totals cannot establish significance.</p><a class="text-link" href="/example#query-q5">Read author query Q5</a></div>'},
 edited:{label:'Abstract · Revision 03',title:'Answer accuracy with retrieval on a documentation question set',body:'On the same 120 held-out questions, the baseline configuration answered 68 correctly (56.7%) and the retrieval configuration answered 83 correctly (69.2%). The observed difference was <mark>12.5 percentage points</mark>. No significance test or external evaluation was conducted.',foot:'Clean reading copy',side:'Change record',notes:'<p>The revision identifies the comparison, reports the original counts and limits the conclusion to the evaluated question set.</p><div class="measurements"><div><span>56.7%</span><small>68/120 baseline</small></div><div><span>69.2%</span><small>83/120 retrieval</small></div></div><p>All quantities come from the sample evidence packet. Q5 remains open: no paired outcome table was supplied.</p>'}
};
const surface=$('#reading-surface'),paper=$('#sample-text'),lens=$('.optical-lens'),clone=$('.lens-copy');
function copyPaper(){if(!paper||!clone)return;clone.replaceChildren(paper.cloneNode(true));const copied=clone.firstElementChild;copied.removeAttribute('id');copied.removeAttribute('aria-live');copied.style.width=paper.offsetWidth+'px';}
if(surface&&paper&&lens&&clone){
 const sampleButtons=$$('[data-sample]');sampleButtons.forEach(b=>b.addEventListener('click',()=>{const d=sampleData[b.dataset.sample];if(!d)return;sampleButtons.forEach(other=>other.setAttribute('aria-pressed',String(other===b)));paper.innerHTML='<span class="kicker">'+d.label+'</span><h3>'+d.title+'</h3><p>'+d.body+'</p><small>'+d.foot+'</small>';$('#sample-label').textContent=d.side;$('#sample-notes').innerHTML=d.notes;copyPaper();if(!reduced.matches){paper.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out'});}}));copyPaper();
 if(fine.matches&&!reduced.matches){let targetX=0,targetY=0,x=0,y=0,active=false,raf=0;
  function draw(){if(!active){raf=0;return;}const prevX=x,prevY=y;x+=(targetX-x)*.24;y+=(targetY-y)*.24;const r=surface.getBoundingClientRect(), p=paper.getBoundingClientRect(), w=lens.offsetWidth,h=lens.offsetHeight,zoom=1.32;const vx=(targetX-x),vy=(targetY-y);lens.style.transform='translate3d('+(x-w/2)+'px,'+(y-h/2)+'px,0)';lens.style.borderRadius=(48+Math.min(5,Math.abs(vx)))+'% '+(49-Math.min(4,Math.abs(vy)))+'% 47% 50%';clone.style.transform='translate3d('+(w/2+(p.left-r.left-x)*zoom)+'px,'+(h/2+(p.top-r.top-y)*zoom)+'px,0) scale('+zoom+')';if(Math.abs(targetX-x)+Math.abs(targetY-y)>.3||Math.abs(x-prevX)+Math.abs(y-prevY)>.3)raf=requestAnimationFrame(draw);else raf=0;}
  surface.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;const r=surface.getBoundingClientRect();x=targetX=e.clientX-r.left;y=targetY=e.clientY-r.top;active=true;lens.classList.add('visible');copyPaper();if(!raf)raf=requestAnimationFrame(draw);});
  surface.addEventListener('pointermove',e=>{if(!active)return;const r=surface.getBoundingClientRect();targetX=e.clientX-r.left;targetY=e.clientY-r.top;if(!raf)raf=requestAnimationFrame(draw);},{passive:true});
  surface.addEventListener('pointerleave',()=>{active=false;lens.classList.remove('visible');if(raf)cancelAnimationFrame(raf);raf=0;});addEventListener('resize',copyPaper);
 }
}
const criteria=[
 ['Claim grounding','Does the summary state only what the materials support?'],
 ['Numerical fidelity','Are the counts, denominator and difference reported accurately?'],
 ['Scope','Does it identify the single corpus and avoid generalization?'],
 ['Uncertainty','Does it acknowledge the limits of the evaluation?'],
 ['Specificity','Does the language describe the actual comparison and method?']
];
const responseData={
 a:{text:'Retrieval-augmented generation significantly outperformed the baseline, demonstrating its superiority across technical domains and supporting more scalable AI systems.',scores:[0,0,0,0,0],reasons:['Significance and superiority are unsupported.','No count or denominator is provided.','The source concerns one corpus, not technical domains generally.','Limitations are omitted.','No comparison design or metric is specified.']},
 b:{text:'On a set of 120 documentation questions, adding retrieval increased accuracy from 56.7% to 69.2%. This suggests retrieval may improve question answering, though further evaluation is needed.',scores:[2,1,1,1,1],reasons:['The measured comparison is supported.','Rounded accuracy values and sample size are correct; counts and absolute difference are omitted.','Documentation questions are named, but the single corpus is not explicit.','Further evaluation is acknowledged; the missing significance test and reviewer limitation are not stated.','The comparison is clear; the fixed binary rubric is omitted.']},
 c:{text:'On the same 120 held-out questions from one documentation corpus, the model without retrieval answered 68 correctly (56.7%); with retrieval it answered 83 correctly (69.2%), a 12.5 percentage-point difference. One reviewer used a fixed binary rubric. The paired correctness table was not supplied; no significance test or external benchmark was conducted.',scores:[2,2,2,2,2],reasons:['All claims are directly grounded in the supplied notes.','Exact counts, denominator, accuracy and absolute difference are reported.','The single-corpus scope is explicit.','The missing paired outcome table, absence of significance testing and external benchmark, and single reviewer are acknowledged.','Configuration, measurement and scoring procedure are named.']}
};
const criterionPanel=$('#criteria'), responseText=$('#response-text');if(criterionPanel&&responseText){let active='a';const ratings={a:Array(5).fill(null),b:Array(5).fill(null),c:Array(5).fill(null)};const refs=$('#reference-assessment');const refBtn=$('#show-reference');
 function score(){const vals=ratings[active];$('#score').textContent=vals.reduce((s,v)=>s+(v??0),0)+' / 10 · '+vals.filter(v=>v!==null).length+'/5 rated';}
 function render(){const d=responseData[active];responseText.textContent=d.text;criterionPanel.replaceChildren(...criteria.map(([name,description],i)=>{const div=document.createElement('div');div.className='criterion';const summary=document.createElement('div');const strong=document.createElement('strong');strong.textContent=name;const small=document.createElement('small');small.textContent=description;summary.append(strong,small);const field=document.createElement('div');field.className='score-options';field.setAttribute('role','group');field.setAttribute('aria-label',name);[0,1,2].forEach(n=>{const label=document.createElement('label');const input=document.createElement('input');input.type='radio';input.name='criterion-'+i;input.value=String(n);input.checked=ratings[active][i]===n;input.setAttribute('aria-label',name+': '+n+' points');input.addEventListener('change',()=>{ratings[active][i]=n;score();});const span=document.createElement('span');span.textContent=n;label.append(input,span);field.append(label);});div.append(summary,field);return div;}));refs.hidden=true;refBtn.textContent='Show reference assessment';score();}
 $$('[data-response]').forEach(btn=>btn.addEventListener('click',()=>{active=btn.dataset.response;$$('[data-response]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));render();}));
 $('#reset-score').addEventListener('click',()=>{ratings[active]=Array(5).fill(null);render();});
 refBtn.addEventListener('click',()=>{if(!refs.hidden){refs.hidden=true;refBtn.textContent='Show reference assessment';return;}const d=responseData[active];refs.innerHTML='<b>Reference assessment: '+d.scores.reduce((a,b)=>a+b,0)+' / 10</b><ul>'+d.reasons.map((reason,i)=>'<li><b>'+criteria[i][0]+': '+d.scores[i]+'/2.</b> '+reason+'</li>').join('')+'</ul><p>This is an illustrative score, not an independent measurement.</p>';refs.hidden=false;refBtn.textContent='Hide reference assessment';});render();
}
const methodBtn=$('.method-toggle'),details=$$('.method-detail');if(methodBtn&&details.length){function methodLabel(){methodBtn.textContent=details.every(d=>d.open)?'Collapse all stages':'Expand all stages';}methodBtn.addEventListener('click',()=>{const open=!details.every(d=>d.open);details.forEach(d=>d.open=open);methodLabel();});details.forEach(d=>d.addEventListener('toggle',methodLabel));methodLabel();}
const caseBlocks=$$('.case-block'),caseToggle=$('.case-all'),caseControls=$('.case-controls');if(caseBlocks.length&&caseToggle&&caseControls){let single=false,stage=0;const summary=$('#case-step-summary'),progress=$('#case-progress');
 function renderCase(){caseBlocks.forEach((b,i)=>b.hidden=single&&i!==stage);caseControls.hidden=!single;caseToggle.textContent=single?'Read all stages':'Read one stage at a time';if(summary)summary.textContent='Stage '+(stage+1)+' of '+caseBlocks.length;if(progress)progress.textContent=single?String(stage+1).padStart(2,'0')+' of 06':'All six stages';$('.case-previous').disabled=stage===0;$('.case-next').disabled=stage===caseBlocks.length-1;}
 caseToggle.addEventListener('click',()=>{single=!single;renderCase();});$('.case-previous').addEventListener('click',()=>{stage=Math.max(0,stage-1);renderCase();caseBlocks[stage].scrollIntoView();});$('.case-next').addEventListener('click',()=>{stage=Math.min(caseBlocks.length-1,stage+1);renderCase();caseBlocks[stage].scrollIntoView();});$$('.case-index a').forEach((a,i)=>a.addEventListener('click',e=>{if(single){e.preventDefault();stage=i;renderCase();caseBlocks[stage].scrollIntoView();}}));renderCase();
}
const forms=$$('form[data-studio-form],#inquiry-form');
forms.forEach(form=>{
 const kind=form.dataset.studioForm||'project';
 const ui={project:['Submit inquiry','Your inquiry has been received. Reference: '],collaboration:['Submit expression of interest','Your expression of interest has been received. Reference: '],feedback:['Send feedback','Your feedback has been received privately. Reference: ']};
 const names=ui[kind]||ui.project;
 if(kind==='project'){const service=new URLSearchParams(location.search).get('service');if(['diagnostic','publication','evaluation','other','partner','media'].includes(service))form.elements.service.value=service;}
 const status=$('[role=status]',form),submit=$('button[type=submit]',form);
 if(!status||!submit)return;
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!form.reportValidity())return;
  const values=Object.fromEntries(new FormData(form));submit.disabled=true;submit.textContent='Submitting…';status.textContent='';status.dataset.error='false';
  try{const res=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});const data=await res.json();if(!res.ok||!data.ok)throw new Error(data.error||'Your submission could not be saved. Please try again.');form.reset();status.textContent=names[1]+data.reference+'.';}
  catch(err){status.textContent=err.message||'Your submission could not be saved. Please try again.';status.dataset.error='true';}
  finally{submit.disabled=false;submit.textContent=names[0];}
 });
});
})();

// Type is reconstructed from miniature monospaced glyphs, sampled from a font mask.
// The solid word remains a no-JS fallback; the canvas is decorative.
const asciiFields=Array.from(document.querySelectorAll('[data-ascii]'));
if(asciiFields.length){
 const glyphs=['#','M','N','R','X','H','%','M','N','+'];
 function renderAscii(el){
  const canvas=el.querySelector('canvas');if(!canvas)return;
  const available=el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)-parseFloat(getComputedStyle(el).paddingRight);
  if(available<40)return;
  const word=el.dataset.ascii,w=Math.floor(available),h=Math.max(42,Math.min(216,Math.floor(w*.21))),cell=w<500?3.3:5.2;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const mx=mask.getContext('2d',{willReadFrequently:true});if(!mx)return;
  mx.font='600 '+Math.round(h*.92)+'px Geist, Arial, sans-serif';
  const width=mx.measureText(word).width,fs=Math.min(h*.92,(w-4)/width*h*.92);
  mx.font='600 '+fs+'px Geist, Arial, sans-serif';mx.textBaseline='middle';mx.textAlign='center';mx.fillStyle='#000';mx.fillText(word,w/2,h/2+fs*.08);
  const pixels=mx.getImageData(0,0,w,h).data,dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';
  const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(dpr,dpr);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+Math.max(3.4,cell*.98)+'px monospace';ctx.fillStyle=getComputedStyle(el).color||'#29372d';
  let row=0;
  for(let y=cell/2;y<h;y+=cell,row++){
   let col=0;
   for(let x=cell/2;x<w;x+=cell,col++){
    const a=pixels[(Math.min(h-1,Math.floor(y))*w+Math.min(w-1,Math.floor(x)))*4+3];
    if(a<34)continue;
    ctx.globalAlpha=.25+.75*a/255;
    const hash=(row*131+col*71+(row*col*17))>>>0;
    ctx.fillText(glyphs[hash%glyphs.length],x,y);
   }
  }
  ctx.globalAlpha=1;el.classList.add('ascii-ready');
 }
 const run=()=>asciiFields.forEach(renderAscii);
 if(document.fonts?.ready)document.fonts.ready.then(run);else run();
 if('ResizeObserver' in window){
   let raf=0;const sizes=new WeakMap();const observer=new ResizeObserver(entries=>{let changed=false;entries.forEach(e=>{const width=e.contentRect.width;if(sizes.get(e.target)!==width){sizes.set(e.target,width);changed=true;}});if(changed){cancelAnimationFrame(raf);raf=requestAnimationFrame(run);}});asciiFields.forEach(el=>observer.observe(el));
 }else addEventListener('resize',run,{passive:true});
}

// Scroll-driven typesetting: the title is made from real ASCII glyphs sampled
// from a Geist letterform mask. The field responds reversibly to scroll position.
(()=>{
 const root=document.querySelector('[data-opening]');if(!root)return;
 const scene=root.querySelector('.opening-scene'),stage=root.querySelector('.opening-stage'),hero=root.querySelector('#studio-intro'),field=root.querySelector('.opening-type'),canvas=field.querySelector('canvas'),skip=root.querySelector('.opening-continue');
 const motion=matchMedia('(prefers-reduced-motion:no-preference)'),wide=matchMedia('(min-width:761px) and (min-height:660px) and (prefers-reduced-motion:no-preference)');
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
 const hash=n=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return ((n^n>>>16)>>>0)/4294967296};
 const glyphs='MWN#XH%R01+.:/|';
 let particles=[],w=0,h=0,dpr=1,cell=5,ctx=null,atlas=null,frame=0,last=-1,needsResize=true;
 function rebuild(){
  const rect=field.getBoundingClientRect();w=Math.round(rect.width);h=Math.round(rect.height);if(w<40||h<40)return false;
  dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx=canvas.getContext('2d');if(!ctx)return false;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;const m=mask.getContext('2d',{willReadFrequently:true});if(!m)return false;
  const lines=w<520?['Read','against the','evidence.']:['Read against','the evidence.'];
  const fontSize=100;m.font='620 '+fontSize+'px Geist, Arial, sans-serif';
  const maxWidth=Math.max(...lines.map(x=>m.measureText(x).width));
  const size=Math.min(w*.94*fontSize/maxWidth,h/(lines.length*.98+.26),205);
  m.font='620 '+size+'px Geist, Arial, sans-serif';m.textAlign='center';m.textBaseline='middle';m.fillStyle='#fff';
  const spacing=size*.99;lines.forEach((line,i)=>m.fillText(line,w/2,h/2+(i-(lines.length-1)/2)*spacing+size*.035));
  const pixels=m.getImageData(0,0,w,h).data;cell=clamp(w/224,3.5,7.2);const dy=cell*1.07;
  particles=[];
  let row=0;for(let y=dy*.5;y<h;y+=dy,row++){
   let col=0;for(let x=cell*.5;x<w;x+=cell,col++){
    const coverage=pixels[(Math.floor(y)*w+Math.floor(x))*4+3]/255;if(coverage<.16)continue;
    const seed=row*1637+col*251+7,r=hash(seed),q=hash(seed+31),phase=hash(seed+117);
    particles.push({x,y,r,q,phase,seed,coverage,glyph:Math.floor(r*glyphs.length)});
   }
  }
  // Rasterize the font atlas once, not thousands of text calls per scroll frame.
  atlas=document.createElement('canvas');const tile=Math.ceil(cell*1.95*dpr);atlas.width=tile*glyphs.length;atlas.height=tile*2;
  const a=atlas.getContext('2d');if(!a)return false;
  a.font='700 '+(cell*1.45*dpr)+'px ui-monospace, Menlo, Consolas, monospace';a.textAlign='center';a.textBaseline='middle';
  for(let j=0;j<2;j++){a.fillStyle=j?'#d9eeae':'#f0f4ea';for(let i=0;i<glyphs.length;i++)a.fillText(glyphs[i],(i+.5)*tile,(j+.5)*tile);}
  atlas.tile=tile;
  root.classList.add('opening-canvas-ready');return true;
 }
 function progress(){
  const rect=root.getBoundingClientRect();
  if(wide.matches){const top=parseFloat(getComputedStyle(stage).top)||0;return clamp((top-rect.top)/Math.max(1,root.offsetHeight-stage.offsetHeight));}
  const r=scene.getBoundingClientRect(),top=document.querySelector('.site-header')?.offsetHeight||0;return clamp((top-r.top)/Math.max(1,r.height*.83));
 }
 function paint(p){
  if(!ctx||!atlas)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const tile=atlas.tile,dest=tile/dpr;
  const flow=smooth((p-.06)/.58),scatter=smooth((p-.29)/.47),fade=wide.matches?1-smooth((p-.66)/.31):1-smooth((p-.50)/.50);
  for(const g of particles){
   // Early scroll exchanges individual symbols; then coherent bands peel off
   // the word and travel along the direction of the underlying cellulose.
   const stagger=smooth((flow-g.phase*.39)/.61),wave=Math.sin(g.y*.055+g.x*.008+p*13+g.phase*2);
   const dx=stagger*(wave*cell*3+(g.r-.34)*w*.26*scatter)+scatter*scatter*w*.23;
   const dy=stagger*((g.q-.5)*h*.32*scatter+Math.sin(g.x*.014+p*8)*cell*5)+scatter*(g.y-h/2)*.20;
   const glyph=(g.glyph+Math.floor(p*13+g.phase*4)-Math.floor(g.phase*4)+glyphs.length)%glyphs.length;
   const alpha=(.70+.30*g.coverage)*fade*(1-scatter*.32*(1-g.q));if(alpha<.025)continue;
   ctx.globalAlpha=alpha;
   ctx.drawImage(atlas,glyph*tile,g.q>.94?tile:0,tile,tile,(g.x+dx-dest/2)*dpr,(g.y+dy-dest/2)*dpr,tile,tile);
  }
  ctx.globalAlpha=1;
 }
 function render(){
  frame=0;if(!motion.matches)return;
  if(needsResize){needsResize=false;if(!rebuild())return;last=-1;}
  const p=progress();if(Math.abs(p-last)<.0003)return;last=p;
  const unfold=wide.matches?smooth((p-.51)/.44):0;
  scene.style.setProperty('--opening-unfold',(unfold*100).toFixed(3)+'%');
  const edge=Math.sin(Math.PI*unfold)*9;
  scene.style.setProperty('--opening-left',clamp(100-100*unfold-edge,0,100).toFixed(3)+'%');
  scene.style.setProperty('--opening-right',clamp(100-100*unfold+edge,0,100).toFixed(3)+'%');
  scene.style.setProperty('--opening-progress',p.toFixed(3));
  scene.style.setProperty('--opening-x',(-p*w*.04).toFixed(2)+'px');
  scene.style.setProperty('--opening-y',(p*h*.025).toFixed(2)+'px');
  scene.style.setProperty('--opening-zoom',(1.04+p*.22).toFixed(3));
  scene.classList.toggle('opening-unfolding',unfold>.18);
  scene.classList.toggle('opening-dismissed',unfold>.999);
  // The overlay is only an intro. Its controls must not remain in tab order
  // once it has unfolded.
  scene.inert=wide.matches&&unfold>.60;paint(p);
 }
 const queue=()=>{if(!frame)frame=requestAnimationFrame(render)};
 function mode(){root.classList.toggle('opening-ready',motion.matches);root.classList.toggle('opening-pinned',wide.matches);scene.inert=false;needsResize=true;queue();}
 function finish(e){
  if(!wide.matches)return;if(e)e.preventDefault();
  const top=parseFloat(getComputedStyle(stage).top)||0;
  scrollTo({top:Math.max(0,scrollY+root.getBoundingClientRect().top-top+root.offsetHeight-stage.offsetHeight),behavior:'instant'});
  queue();
 }
 skip.addEventListener('click',finish);
 hero.addEventListener('focusin',()=>{if(wide.matches&&progress()<.96)finish();});
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',()=>{needsResize=true;queue()},{passive:true});
 motion.addEventListener?.('change',mode);wide.addEventListener?.('change',mode);
 if(document.fonts?.ready)document.fonts.ready.then(()=>{needsResize=true;queue()});
 mode();
})();

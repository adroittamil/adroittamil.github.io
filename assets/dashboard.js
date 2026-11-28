'use strict';
const root=document.documentElement;
const tabs=[...document.querySelectorAll('[role=tab]')],panels=[...document.querySelectorAll('[role=tabpanel]')];
const aliases={notes:'medium','wallet-resources':'medium',credentials:'certifications',about:'overview',home:'overview'};
function show(id,{focus=false,update=false}={}){
 id=aliases[id]||id;if(!panels.some(p=>p.id===id))id='overview';
 tabs.forEach(t=>{const active=t.getAttribute('aria-controls')===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;if(active&&focus)t.focus({preventScroll:true});});
 panels.forEach(p=>p.hidden=p.id!==id);
 if(id!=='medium')document.querySelectorAll('video').forEach(v=>v.pause());
 if(update&&location.hash!=='#'+id)history.pushState(null,'','#'+id);
}
function route(){show(location.hash.slice(1),{update:false});}
root.classList.add('enhanced');
tabs.forEach(t=>t.addEventListener('click',event=>{event.preventDefault();show(t.getAttribute('aria-controls'),{focus:true,update:true});}));
document.querySelector('#tabs').addEventListener('keydown',event=>{const i=tabs.indexOf(document.activeElement);if(i<0)return;let n;if(event.key==='ArrowRight'||event.key==='ArrowDown')n=(i+1)%tabs.length;else if(event.key==='ArrowLeft'||event.key==='ArrowUp')n=(i+tabs.length-1)%tabs.length;else if(event.key==='Home')n=0;else if(event.key==='End')n=tabs.length-1;else if(event.key===' '){event.preventDefault();show(tabs[i].getAttribute('aria-controls'),{focus:true,update:true});return;}else return;event.preventDefault();show(tabs[n].getAttribute('aria-controls'),{focus:true,update:true});});
document.querySelectorAll('[data-go]').forEach(a=>a.addEventListener('click',event=>{event.preventDefault();show(a.dataset.go,{focus:true,update:true});}));
window.addEventListener('hashchange',route);window.addEventListener('popstate',route);route();
const themeBtn=document.querySelector('#theme');
function setTheme(t){root.dataset.theme=t;themeBtn.textContent=t==='dark'?'☀':'☾';themeBtn.setAttribute('aria-label',t==='dark'?'Switch to light theme':'Switch to dark theme');}
try{setTheme(localStorage.getItem('portfolio-theme')==='dark'?'dark':'light');}catch(_){setTheme('light');}
themeBtn.addEventListener('click',()=>{const t=root.dataset.theme==='dark'?'light':'dark';setTheme(t);try{localStorage.setItem('portfolio-theme',t)}catch(_){}});
document.querySelector('#filters').addEventListener('click',event=>{const b=event.target.closest('[data-filter]');if(!b)return;document.querySelectorAll('.filter').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const cards=[...document.querySelectorAll('.cert')];let n=0;cards.forEach(c=>{c.hidden=b.dataset.filter!=='All'&&c.dataset.category!==b.dataset.filter;if(!c.hidden)n++});document.querySelector('#credential-count').textContent=n+' of '+cards.length+' earned credentials';});
document.querySelector('#print').addEventListener('click',()=>location.assign('resume.html'));

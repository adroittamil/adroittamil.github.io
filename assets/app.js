const root=document.documentElement;
const themeButton=document.getElementById('theme');
let stored; try {stored=localStorage.getItem('portfolio-theme');} catch (_) {}
function setTheme(theme){root.dataset.theme=theme;if(themeButton){themeButton.textContent=theme==='dark'?'☀':'☾';themeButton.setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');}}
setTheme(stored==='light'||stored==='dark'?stored:(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));
if(themeButton)themeButton.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';setTheme(next);try{localStorage.setItem('portfolio-theme',next)}catch(_){}});
document.getElementById('print')?.addEventListener('click',()=>window.print());

const refresh=document.getElementById('refresh-repos');
if(refresh)refresh.addEventListener('click',async()=>{
 const status=document.getElementById('repo-status'),grid=document.getElementById('repo-grid');
 refresh.disabled=true;status.textContent='Loading public repositories…';
 try{
  const response=await fetch('https://api.github.com/users/adroittamil/repos?sort=pushed&direction=desc&per_page=12',{headers:{Accept:'application/vnd.github+json'}});
  if(!response.ok)throw new Error('GitHub unavailable');
  const repos=await response.json();if(!Array.isArray(repos))throw new Error('Invalid response');
  const cards=repos.filter(r=>r.private===false&&r.owner?.login==='adroittamil'&&/^[-\w.]+$/.test(r.name)).slice(0,6).map(r=>{
   const card=document.createElement('article');card.className='tile skill';
   const h=document.createElement('h3'),a=document.createElement('a');a.href='https://github.com/adroittamil/'+encodeURIComponent(r.name);a.textContent=r.name;h.append(a);
   const p=document.createElement('p');p.className='muted';p.textContent=r.description||'Public GitHub repository';
   const small=document.createElement('p');small.className='muted';small.textContent=(r.language||'Language not specified')+' · '+(r.stargazers_count||0)+' stars · Updated '+(r.pushed_at||'').slice(0,10);
   card.append(h,p,small);return card;
  });
  if(!cards.length)throw new Error('No public repositories');
  grid.replaceChildren(...cards);status.textContent='Public activity refreshed.';
 }catch(e){status.textContent='Unable to refresh. Existing links are still available.'}finally{refresh.disabled=false;}
});

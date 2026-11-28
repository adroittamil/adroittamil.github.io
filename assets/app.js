const root=document.documentElement;
const themeButton=document.getElementById('theme');
let stored; try {stored=localStorage.getItem('portfolio-theme');} catch (_) {}
function setTheme(theme){root.dataset.theme=theme;if(themeButton){themeButton.textContent=theme==='dark'?'☀':'☾';themeButton.setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');}}
setTheme(stored==='light'||stored==='dark'?stored:(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));
if(themeButton)themeButton.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';setTheme(next);try{localStorage.setItem('portfolio-theme',next)}catch(_){}});
document.getElementById('print')?.addEventListener('click',()=>window.print());

const certFilter=document.getElementById('cert-filter');
if(certFilter){
 const cards=[...document.querySelectorAll('#certifications .cert-card')];
 const count=document.getElementById('cert-count');
 certFilter.addEventListener('change',()=>{
   let visible=0;
   for(const card of cards){card.hidden=certFilter.value!=='all'&&card.dataset.category!==certFilter.value;if(!card.hidden)visible++;}
   count.textContent=visible+' of '+cards.length+' credentials';
 });
}

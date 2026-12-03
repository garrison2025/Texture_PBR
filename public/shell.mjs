import {material,shadeSphere} from './engine.mjs';
const root=document.documentElement,theme=document.querySelector('#theme');
function applyTheme(value){root.dataset.theme=value==='light'?'light':'dark';theme?.setAttribute('aria-pressed',String(root.dataset.theme==='light'));theme?.setAttribute('title',root.dataset.theme==='dark'?'Switch to light theme':'Switch to dark theme')}
try{applyTheme(localStorage.getItem('theme'))}catch{applyTheme('dark')}
theme?.addEventListener('click',()=>{applyTheme(root.dataset.theme==='dark'?'light':'dark');try{localStorage.setItem('theme',root.dataset.theme)}catch{}});
const toolSearch=document.querySelector('#search');
if(toolSearch){
 const groups=[...document.querySelectorAll('[data-tool-group]')].map(section=>({
  section,
  count:section.querySelector('[data-tool-count]'),
  cards:[...section.querySelectorAll('.toolcard')].map(card=>({card,searchText:card.textContent.toLowerCase()}))
 }));
 const status=document.querySelector('#tool-search-status');
 function filterTools(){
  const terms=toolSearch.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let total=0;
  for(const {section,count,cards} of groups){
   let matches=0;
   for(const {card,searchText} of cards){
    card.hidden=!terms.every(term=>searchText.includes(term));
    if(!card.hidden)matches++;
   }
   section.hidden=matches===0;
   count.textContent=matches===1?'1 tool':matches+' tools';
   total+=matches;
  }
  status.textContent=!terms.length?'':total===0?'No tools found. Try a shorter search.':total===1?'1 tool found':total+' tools found';
 }
 toolSearch.addEventListener('input',filterTools);
 filterTools();
}
function show(canvas,data){canvas.getContext('2d').putImageData(new ImageData(data.data,data.width,data.height),0,0)}
for(const canvas of document.querySelectorAll('[data-material]'))show(canvas,material(canvas.dataset.material,canvas.width,canvas.height,42,0));
const hero=document.querySelector('#hero-surface');if(hero){const img=material('brick',256,256,42,0);show(hero,shadeSphere(img,hero.width,hero.height,.4,.6))}

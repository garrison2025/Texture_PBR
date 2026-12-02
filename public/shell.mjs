import {material,shadeSphere} from './engine.mjs';
const root=document.documentElement;try{root.dataset.theme=localStorage.getItem('theme')||'dark'}catch{}
document.querySelector('#theme')?.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',root.dataset.theme)}catch{}});
document.querySelector('#search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('.toolcard').forEach(c=>{c.hidden=!c.textContent.toLowerCase().includes(q)})});
function show(canvas,data){canvas.getContext('2d').putImageData(new ImageData(data.data,data.width,data.height),0,0)}
for(const canvas of document.querySelectorAll('[data-material]'))show(canvas,material(canvas.dataset.material,canvas.width,canvas.height,42,0));
const hero=document.querySelector('#hero-surface');if(hero){const img=material('brick',256,256,42,0);show(hero,shadeSphere(img,hero.width,hero.height,.4,.6))}

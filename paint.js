// Puts a card together in the Bookcloth frames, 600 x 891. Used by ../zenith/print.js for the game and by the card maker on
// the website, so both look the same. Needs letters.js, press.js and the font Belfry on the page.
const CardPaint=(()=>{
const W=600,H=891,mythic=c=>c.rarity==='Mythic';
const pic=async u=>{const i=new Image();i.src=u;await i.decode();return i};
const sheet=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})]};
const m=document.createElement('canvas').getContext('2d');
// the size at which the letters are CAP high, or the largest that stays within WIDE
const size=(s,cap,wide,ref)=>{m.font='200px Belfry';const a=m.measureText(ref).actualBoundingBoxAscent,w=m.measureText(s).width;return Math.min(cap/a,wide/w)*200};
// prices, each in a cell of 80 x 90 with a clear ground
function prices(list){
  const [,x]=sheet(80*list.length,90),two=Math.min(...[...Array(12).keys()].map(i=>size(String(i+10),60,70,'1')));x.textAlign='center';x.fillStyle='#f9d97f';
  list.forEach((n,i)=>{x.font=(n>9?Math.min(two,size(String(n),60,70,'1')):size(String(n),60,70,'1'))+'px Belfry';x.fillText(n,80*i+40,71)});return x.getImageData(0,0,80*list.length,90);
}
const svgPic=async s=>{const u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml'}));try{return await pic(u)}finally{URL.revokeObjectURL(u)}};
function parts(card,hand,boundary){
  const e=drawFace(card,hand,boundary),svg=new DOMParser().parseFromString(e.svg,'image/svg+xml').documentElement;svg.setAttribute('width',W);svg.setAttribute('height',H);
  return {e,svg,g:[...svg.children].find(x=>x.tagName==='g'&&x.getAttribute('clip-path'))};
}
// Everything that is written on the card, without its price: rules from the card press, the name in Belfry.
// font: the address of Belfry as data. top: where the price stands, if that is settled already.
async function type(card,font,hand,top){
  const my=mythic(card),{e,svg,g}=parts(card,hand,top?Math.round((top+70.5)/1.5-(my?102:93)):0);top=Math.floor((e.boundary+(my?102:93))*1.5-70.5);
  const kids=[...g.children],role=x=>x.getAttribute('data-role'),at=r=>kids.findIndex(x=>role(x)===r),n=at('name'),t=at('target'),q=at('rarity');
  kids.forEach((x,i)=>{if(x.tagName==='defs')return;if(i<=n||role(x)==='mana'||i>q+1)x.remove();else if(i>t)x.setAttribute('transform','translate(0 -3.3333) '+(x.getAttribute('transform')||''))});
  const make=(tag,s,o={})=>{const w=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in o)w.setAttribute(k,o[k]);w.textContent=s;return w};
  g.append(make('text',card.name,{x:my?200:235,y:e.boundary+(my?84:71),'text-anchor':'middle','font-family':'Belfry','font-size':size(card.name,my?39:46,my?366:408,'E')/1.5,fill:'#fff3dc'}));
  svg.prepend(make('style',`@font-face{font-family:Belfry;src:url(${font})}`));
  const [,x]=sheet();x.drawImage(await svgPic(svg),0,0);return {top,words:x.getImageData(0,0,W,H)};
}
// the seal of the frame stands at this height; on a Mythic it moves with the writing
const SEAL=c=>mythic(c)?({Briar:312,Balance:312}[c.school]||360):418;
const write=(x,words)=>{const [l,z]=sheet();z.putImageData(words,0,0);x.drawImage(l,0,0)};
// a Mythic: the frame's navy ground and bronze line, moved so that the seal stands above the writing
function panel(f,top,words,card){
  const [c,x]=sheet(),[a,y]=sheet(),seal=top-90,d=SEAL(card)-seal;y.drawImage(f,0,0);
  if(d>0){y.clearRect(24,60,552,740);y.drawImage(f,24,60+d,552,740-d,24,60,552,740-d);y.drawImage(f,24,800-d,552,d,24,800-d,552,d)}else if(d<0){y.clearRect(24,60,552,740);y.drawImage(f,24,60,552,740+d,24,60-d,552,740+d)}
  x.save();x.beginPath();x.rect(20,seal-78,561,866-(seal-78));x.clip();x.drawImage(a,0,0);x.restore();write(x,words);return c;
}
function face(f,words){const [c,x]=sheet();x.drawImage(f,0,0);write(x,words);return c}
// the school's mark holds the place until there is a painting
async function blank(card,top){
  const my=mythic(card),{svg,g}=parts(card,false,Math.round((top+70.5)/1.5-(my?102:93))),well=g.querySelector('#art-well');
  for(const x of [...g.children])if(x!==well&&!x.querySelector('#school'))x.remove();
  well.querySelector('path').setAttribute('d','M0 0H400V330H0Z');return svgPic(svg);
}
return {W,H,mythic,pic,sheet,size,prices,type,panel,face,blank};
})();

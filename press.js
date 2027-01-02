// Draws a card face. This follows cardpress.py from the card kit step by step, so both make the same face.
const PALETTE={Ember:['#a5422c','#44182a'],Tides:['#087887','#082d44'],Lightning:['#946120','#403245'],Blood:['#952944','#36182f'],Void:['#694096','#201938'],Briar:['#457344','#0d3837'],Balance:['#876037','#382c41']};
// What players read. The ids Ember and Briar stay, see City/Content/school_names.gd.
const SHOWN={Ember:'Cinders',Briar:'Roots'},schoolName=s=>SHOWN[s]||s;
const RANKS=['Unranked','Starter','Common','Uncommon','Rare','Epic','Mythic'],TYPES=['Spell','Summon','Enchantment'];
const GOLD='#f9d785',CREAM='#fff3d9',LINE='#d5ad65';
const need=(ok,msg)=>{if(!ok)throw new Error(msg)};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const trim0=s=>s.includes('.')?s.replace(/0+$/,'').replace(/\.$/,''):s;
const g=n=>trim0(Number(n.toPrecision(6)).toString()),fmt=n=>trim0(n.toFixed(4));
const move=(x,y,what,k=1)=>`<g transform="translate(${g(x)} ${g(y)}) scale(${g(k)})">${what}</g>`;
const line=(x,y,x2,y2,col=LINE,n=1.3)=>`<path d="M${g(x)} ${g(y)} L${g(x2)} ${g(y2)}" fill="none" stroke="${col}" stroke-width="${n}"/>`;
const gem=(x,y,r=3.5,col=GOLD)=>`<path d="M${g(x)} ${g(y-r)} l${g(r)} ${g(r)} -${g(r)} ${g(r)} -${g(r)} -${g(r)}Z" fill="${col}"/>`;
const normal=s=>s.trim().split(/\s+/).join(' ');
function glyph(f,ch){
  const c=LETTERS[f].chars[ch];
  need(c,`The card lettering has no “${ch}”. Use plain English letters and punctuation.`);
  return [c[0]/LETTERS[f].units,c[1]];
}
function run(s,font,hl){
  const seq=[];
  for(const word of hl?s.split(/(\u2060\w+|[+−-]?\d+%?|\bhalf\b)/):[s]){
    const key=word[0]==='\u2060',strong=hl&&/^(?:[+−-]?\d+%?|half)$/.test(word),f=strong||key?'B':font,k=strong?1.08:1;
    for(const ch of key?word.slice(1):word)seq.push([ch,f,k,glyph(f,ch)[0]*k,key?'key':strong]);
  }
  return seq;
}
const measure=(s,sz,font='I',sp=0,hl=false)=>run(s,font,hl).reduce((a,t)=>a+t[3],0)*sz+sp*Math.max(0,[...s].length-1);
function fit(s,maxw,top,floor,font,sp=0){
  const z=Math.min(top,(maxw-sp*([...s].length-1))/Math.max(measure(s,1,font),.01));
  need(z>=floor,`“${s}” is too long for the card. Shorten it.`);
  return z;
}
// Balance the lines rather than leaving a lonely last word.
function wrap(s,sz,maxw,font,limit){
  const words=normal(s).split(' '),n=words.length,wid=words.map(w=>measure(w,sz,font,0,true)),space=measure(' ',sz,font);
  if(Math.max(...wid)>maxw)return null;
  const cum=[0];for(const w of wid)cum.push(cum.at(-1)+w+space);
  const seen=new Map(),sticky=['a','an','the','to','of','for','summon','up','at','each','per','your','and','its'];
  const find=(i,k)=>{const key=i*10+k;if(!seen.has(key))seen.set(key,calc(i,k));return seen.get(key)};
  const calc=(i,k)=>{
    if(n-i<k||cum[n]-cum[i]>k*(maxw+space)+.0001)return [Infinity,[]];
    if(k===1)return i===n?[0,[]]:[(maxw-(cum[n]-cum[i]-space))**2,[words.slice(i).join(' ')]];
    let best=[Infinity,[]];
    for(let j=i+1;j<n-k+2;j++){
      const width=cum[j]-cum[i]-space;
      if(width>maxw+.0001)break;
      const [c,tail]=find(j,k-1);let cost=c+(maxw-width)**2;const last=words[j-1];
      if(/[.?!]$/.test(last))cost-=2100;
      if(sticky.includes(last.replace('\u2060','').toLowerCase())||/^\d+$/.test(last))cost+=2700;
      if(/^\u2060(Summon|Burn|Weaken|Flow)$/.test(last)&&/^(\d|that|the)/.test(words[j]))cost+=40000; // a keyword and its number stay together
      if(cost<best[0])best=[cost,[words.slice(i,j).join(' '),...tail]];
    }
    return best;
  };
  for(let k=1;k<=limit;k++){const a=find(0,k)[1];if(a.length&&a.join(' ')===words.join(' '))return a}
  return null;
}
// Keywords are printed in gold.
const keyed=s=>s.replace(/\bSummon(?= \d| that\b| the rest\b)|\bBurn\b|\bWeaken(ed)?\b|\bFlow(?= \d)|\bTangled?\b|\bEbb(?= \d)|\bHemorrhage\b|\bLightning Rod\b|\bBalanced\b/g,'\u2060$&');
function drawFace(c,hand=false,boundary=0){
  c={...c,face:keyed(c.face),passiveFace:keyed(c.passiveFace||'')};
  const my=c.rarity==='Mythic',eq=my&&!hand,rank=SPIRES.style[['Unranked','Starter'].includes(c.rarity)?'Common':c.rarity],sch=SPIRES.schools[c.school],tint=sch.tag;
  const glyphs={},out=[],put=s=>out.push(s),mark=()=>sch.path.replaceAll('__TONE__',tint);
  const label=(x,y,s,z,{color=CREAM,f='I',sp=0,hl=false,role='label',maxw=355,anchor='middle'}={})=>{
    s=normal(s);const width=measure(s,z,f,sp,hl),left=x-{start:0,middle:.5,end:1}[anchor]*width;
    need(width<=maxw+.2&&left>12&&left+width<388,`“${s}” runs off the card. Shorten it.`);
    const nodes=[];let px=left;
    for(const [ch,font,k,adv,bright] of run(s,f,hl)){
      const shape=glyph(font,ch)[1];
      if(shape){
        const id='c'+font+ch.codePointAt(0),scale=z*k/LETTERS[font].units;glyphs[id]=shape;
        nodes.push(`<use xlink:href="#${id}" fill="${bright==='key'?GOLD:bright?tint:color}" transform="translate(${fmt(px)} ${fmt(y)}) scale(${scale.toFixed(8)} ${(-scale).toFixed(8)})"/>`);
      }
      px+=adv*z+sp;
    }
    put(`<g aria-label="${esc(s.replaceAll('\u2060',''))}" data-role="${role}">${nodes.join('')}</g>`);
  };
  // On a Mythic, name and type stand in the middle under the seal, with free ground (air) below the type. At rest that ground is the foot of the card.
  const center=my?200:235,wide=my?244:277,air=my?20:0;
  let y=my?245:291,p=null,off=0;
  const plan=o=>{
    const base=y-o+(my?112:99)+air;
    if(eq){
      for(let step=40;step>31;step--){
        const z=step/2,lead=z*1.16,a=wrap(c.face,z,346,'I',5),b=wrap(c.passiveFace,z,346,'I',5);
        if(a&&b&&50+lead*(a.length+b.length)+7<=506-base)return [z,lead,[['Passive  ·  '+c.passiveName,b],['Active  ·  '+c.active,a]]];
      }
    }else if(!my){
      // Every card has the same box: one size of lettering, up to five lines. Only longer writing gets smaller.
      for(const z of [21.5,20,18.5,17,16]){
        const rows=wrap(c.face,z,348,z>20?'B':'I',6),lead=Math.min(z*1.24,118/(rows||[]).length);
        if(rows&&lead>=z*1.09)return [z,lead,[['',rows]]];
      }
    }else for(let step=64;step>32;step--){
      const z=step/2,lead=z*1.24;
      if(z>26&&c.type!=='Spell')continue;
      const rows=wrap(c.face,z,345,z>=21?'B':'I',6);
      if(rows&&lead*rows.length+(my?28:0)<=506-base)return [z,lead,[[my?'Active  ·  '+c.active:'',rows]]];
    }
    return null;
  };
  for(off of boundary?[y-boundary]:c.offs||[0,16,32,48,64,80,96]){p=plan(off);if(p&&(!my||p[0]>=(eq?17.5:18)||off>=64))break}
  need(p,my?'There is too much writing for the card. Shorten the card wording of the active or the passive.':'There is too much writing for the card. Shorten the card wording. The full rule can stay long.');
  y-=off;const [z,lead,groups]=p;
  put('<rect width="400" height="594" fill="url(#panel)"/>');
  // The picture window. The school mark holds the place until the painting is made.
  const [a,b]=PALETTE[c.school],curve=`M0 ${y-18}Q200 ${y+18} 400 ${y-18}`,mid=(y-24)/2,size=(y-70)*.383;
  put(`<defs><radialGradient id="school" cx=".5" cy=".42" r=".7"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>`);
  put(`<g id="art-well" data-art="deferred"><path d="${curve}V0H0Z" fill="url(#school)"/>`);
  put(move(200,mid,`<circle r="${size}" fill="none" stroke="${tint}" stroke-width=".8" opacity=".53"/><circle r="${size-6}" fill="none" stroke="${tint}" stroke-width="1.4" opacity=".5"/>`));
  for(const d of [-1,1]){
    put(gem(200+d*(size+3),mid,4.25,tint)+line(200+d*(size+12),mid,200+d*141,mid,tint,.8)+gem(200+d*146,mid,2.25,tint));
    put(gem(200,mid+d*size,4.4,tint));
  }
  put(move(200,mid,mark(),size/32)+'</g>');
  put(`<path d="${curve}" fill="none" stroke="#865820" stroke-width="5"/><path d="${curve}" fill="none" stroke="#edce92" stroke-width="2.65"/>`);
  put(move(0,y-5,rank.band));
  const name=y+(my?84:71),typ=name+28,pin=y+(my?85:76),title=c.type.toUpperCase(),w=measure(title,20.4,'B',2.4),cost=String(c.mana);
  label(center,name,c.name,fit(c.name,wide,my?38.5:46,my?18:22,'E'),{f:'E',role:'name',maxw:wide+1});
  label(center,typ,title,20.4,{color:GOLD,f:'B',sp:2.4,role:'type',maxw:235});
  for(const d of [-1,1])put(line(center+d*(w/2+8),typ-7,center+d*(w/2+26),typ-7)+gem(center+d*(w/2+28),typ-7,2.9));
  label(47,pin+17,cost,fit(cost,54,56,31,'F'),{color:GOLD,f:'F',role:'mana',maxw:55});
  if(!my)put(move(0,pin,SPIRES.pin));
  const block=groups.reduce((n,[t,l])=>n+lead*l.length+(t?25:0),0)+(eq?7:0);
  let pos=typ+air+((my?510:509)-typ-air-block)*.5+1;
  groups.forEach(([t,l],k)=>{
    if(k)pos+=7;
    if(t){label(200,pos+20,t,fit(t,348,21.5,14.2,'B'),{color:tint,f:'B',role:'ability'});pos+=25}
    for(const s of l){pos+=lead;label(200,pos-3,s,z,{f:(my?z>=21&&!eq:z>20)?'B':'I',hl:true,role:'rules'})}
  });
  const goal=c.target+(eq&&!c.again?' · Once per fight':'');
  label(200,my?527:530,goal,fit(goal,348,my?19:20.5,13,'B'),{color:tint,f:'B',role:'target'});
  const su=schoolName(c.school).toUpperCase(),ru=c.rarity.toUpperCase(),x=su.length>6?68:94;
  put(line(76,542,324,542)+move(x,561,mark(),.69));
  label(x+20,568,su,fit(su,187-(x+20),17.8,13,'B',.85),{color:tint,f:'B',sp:.85,role:'school',anchor:'start'});
  label(218,568,ru,fit(ru,112,17.4,13,'B',1.04),{color:my?GOLD:CREAM,f:'B',sp:1.04,role:'rarity',anchor:'start'});
  put(gem(200,561,4.5,LINE)+rank.frame);
  const defs=Object.entries(glyphs).map(([k,d])=>`<path id="${k}" d="${d}"/>`).join('');
  const detail=(eq?`Passive · ${c.passiveName} — ${c.passive} `:'')+(my?c.active+' — ':'')+c.text;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="800" height="1188" viewBox="0 0 400 594" role="img">'
    +`<title>${esc(c.name+' • '+c.mana+' mana • '+c.type)}</title><desc>${esc(detail)}</desc>${SPIRES.shared}<defs>${defs}</defs><g clip-path="url(#edge)">${out.join('')}</g></svg>`;
  return {svg,boundary:y,size:z};
}

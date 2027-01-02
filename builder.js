// The card maker.
(()=>{
const IDEAS={
 Ember:['Fire that burns later','Spend the Burn for a big hit now, or leave it to keep burning?'],
 Tides:['Protection and delay','Use your protection now, or carry it into the next turn?'],
 Lightning:['Many cards in one turn','Take the sure hit, or try to chain more cards?'],
 Blood:['Power for a price in HP','How much of your own HP is it worth?'],
 Void:['Bending what enemies are about to do','Which enemy attack matters most right now?'],
 Briar:['Growing, and hitting back when hit','Let it grow, or use it now?'],
 Balance:['Helping every school work together','Who should get the help next?']};
const TIPS={Spell:'A Spell acts at once: damage, healing, drawing.',Summon:'A Summon protects a mage: “Summon 12” gives 12 Summon Health.',Enchantment:'An Enchantment lasts for some turns or changes another card.'};
const TEXTS={name:'name',decision:'decision',active:'active',text:'text',face:'face_',target:'target',passiveName:'passiveName',passive:'passive',passiveFace:'passiveFace',ruling:'ruling',source:'source',note:'note'};
const $=i=>document.getElementById(i),KEY='bellwake-card-builder';
const key=s=>String(s).toLowerCase().replaceAll('’',"'").trim().split(/\s+/).join(' ');
const byId=Object.fromEntries(BOOK.map(c=>[c.id,c]));
const blank=(school='Ember',source='')=>({name:'',school,type:'Spell',rarity:'Unranked',mana:1,version:1,target:'One enemy',face:'',text:'',ruling:'',decision:'',active:'',passiveName:'',passive:'',passiveFace:'',source,note:''});
const sample=()=>({...blank('Ember'),name:'Banked Coals',type:'Enchantment',mana:1,target:'One enemy · 2 turns',
 face:'Next turn, Burn 6. If you do not attack this enemy this turn, Burn 12 instead.',text:'Choose an enemy. At the start of your next turn, Burn 6 on it. If you did not attack that enemy this turn, Burn 12 instead.',
 ruling:'Damage from Burn is not an attack. If the enemy falls first, nothing happens. Two copies on one enemy both work, for up to 24 Burn.',decision:'Attack now, or hold back for twice the Burn?',note:'This is a sample.'});
let S={cards:[sample()],at:0},hand=false,drawn=null,downloads=null,ready=true;
// The sample as it was before the gold keywords. A visitor's untouched copy of it is still a sample.
const oldSample=()=>({...sample(),face:'Put 6 Burn on an enemy next turn. If you do not attack it this turn, put 12 on it instead.',text:'Choose an enemy. At the start of your next turn, put 6 Burn on it. If you did not attack that enemy this turn, put 12 Burn on it instead.'});
const SAMPLES=[sample(),oldSample()].map(c=>JSON.stringify(c)),untouched=c=>SAMPLES.includes(JSON.stringify(c));
const card=()=>S.cards[S.at],mythic=c=>c.rarity==='Mythic';
// The school of Waves is called Tides now. Cards saved before that still open.
const tides=c=>{if(c.school==='Waves')c.school='Tides';if(c.id)c.id=c.id.replace(/^(BW-)?Waves-/,'$1Tides-');return c};
const clean=old=>{const c=tides({...old});return {...blank(),...Object.fromEntries(Object.entries(c||{}).filter(([k,v])=>['string','number'].includes(typeof v))),
 school:PALETTE[c?.school]?c.school:'Ember',type:TYPES.includes(c?.type)?c.type:'Spell',rarity:RANKS.includes(c?.rarity)?c.rarity:'Unranked',mana:Number.isInteger(c?.mana)?c.mana:1,version:Number.isInteger(c?.version)&&c.version>0?c.version:1,...(c?.again===true?{again:true}:{})}};
const accept=d=>{window.DeckBook.restore(d?.decks);if(!d||!Array.isArray(d.cards)||!d.cards.length)return false;S={cards:d.cards.map(clean),at:Math.min(Math.max(0,d.at|0),d.cards.length-1)};return true};

// ---- checking ----
const newId=c=>('BW-'+c.school+'-'+c.name.normalize('NFD').replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join('')).slice(0,72);
const idOf=c=>c.id||newId(c);
function problems(c){
  const out=[],my=mythic(c),names={name:'a name',text:'the full rule',face:'the wording on the card',target:'who or what it targets',ruling:'the tricky part',decision:'the choice'};
  if(my)Object.assign(names,{active:'a name for the active',passiveName:'a name for the passive',passive:'the full rule of the passive',passiveFace:'the card wording of the passive'});
  const missing=Object.keys(names).filter(k=>!String(c[k]).trim()).map(k=>names[k]);
  if(missing.length)out.push('Still to write: '+missing.join(', ')+'.');
  if(!Number.isInteger(c.mana)||c.mana<0||c.mana>99)out.push('Mana must be a whole number from 0 to 99.');
  for(const k of ['name','target','text','face','ruling',...(my?['active','passiveName','passive','passiveFace']:[])])if(/\bblocks?\b/i.test(c[k])){out.push('Write “Summon 12”, not “block”.');break}
  for(const k of ['name','target','face',...(my?['passiveName','passiveFace','active']:[])])if(/once per fight|commander|zenith/i.test(c[k])){out.push('Leave “once per fight” and “Zenith” off the printed wording. The card adds that by itself.');break}
  const old=BOOK.find(b=>key(b.name)===key(c.name)&&b.id!==c.id);
  if(c.name.trim()&&old)out.push(`There is already a card called ${old.name}.`);
  const twin=S.cards.find(o=>o!==c&&c.name.trim()&&(key(o.name)===key(c.name)||idOf(o).toLowerCase()===idOf(c).toLowerCase()));
  if(twin)out.push('Two of your cards have the same name.');
  if(c.name.trim()&&!/^[A-Za-z][A-Za-z0-9_-]{0,71}$/.test(idOf(c)))out.push('The name needs at least one plain letter or number.');
  return out;
}
const numbers=s=>new Set((s.match(/\d+/g)||[]));
function advice(c){
  const out=[],my=mythic(c);
  const pair=(a,b,what)=>{
    if(!a.trim()||!b.trim())return;
    const words={one:1,once:1,two:2,twice:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12},full=numbers(b.toLowerCase().replace(/[a-z]+/g,w=>words[w]??w));
    const lost=[...numbers(a)].filter(n=>!full.has(n));
    if(lost.length)out.push(`The card says ${lost.join(' and ')}, but the full rule${what} does not. Check they match.`);
    if(/up to|at most|no more than/i.test(b)&&!/up to|at most|max|no more than/i.test(a))out.push(`The full rule${what} has a limit. The card wording should show it too.`);
    if(/you may/i.test(b)&&!/may|can|choose|up to/i.test(a))out.push(`The full rule${what} says “you may”. The card should show it is a choice.`);
  };
  pair(c.face,c.text,'');if(my)pair(c.passiveFace,c.passive,' of the passive');
  if(c.mana>3)out.push('Our approved cards cost 0 to 3 mana. A higher cost needs a very good reason.');
  if(c.mana===0&&/\bdraw|gain \d+ (extra |temporary )?mana/i.test(c.text))out.push('It is free and gives cards or mana. Check it cannot be repeated forever.');
  if(c.type!=='Summon'&&!my&&/^(summon \d+|(grant|give) [^.]*summon health)/i.test(c.text))out.push('A card that simply gives Summon Health is normally a Summon.');
  if(c.school==='Void'&&/\bsummon (\d|health)/i.test([c.text,c.face,my?c.passive:''].join(' ')))out.push('Void cards give no Summon Health at the moment. Try another effect, or another school.');
  if(/\b\d+ (burn|weaken|summon)\b/i.test([c.face,my?c.passiveFace:''].join(' ')))out.push('Put the number after the keyword: “Burn 6”, “Summon 12”.');
  if(c.type==='Enchantment'&&!/turn|next|until/i.test(c.text+c.target))out.push('Say how long the Enchantment lasts.');
  if(c.decision.trim()&&!c.decision.includes('?'))out.push('Write the choice as a question.');
  return out;
}

// ---- drawing ----
// The same frames, lettering and ink as the printed cards (paint.js, maker/). Everything is fetched once.
const once=f=>{let p;return ()=>p??=f().catch(e=>{p=null;throw e})};
const tools=once(async()=>{
  const data=await(await fetch('fonts/Bellwake-Belfry.ttf')).blob(),font=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(data)});
  await document.fonts.load('40px Belfry');
  const g=await CardPaint.pic('maker/grain.webp'),[,x]=CardPaint.sheet(1024,1024);x.drawImage(g,0,0);const d=x.getImageData(0,0,1024,1024).data;
  return {font,grain:Uint8Array.from({length:1048576},(_,i)=>d[i*4])};
});
const frames={},frame=n=>frames[n]??=CardPaint.pic(n+'.webp').catch(e=>{delete frames[n];throw e});
// Draws a card with the school's mark in place of its painting. c comes from printable().
async function paint(c,inHand){
  const {font,grain}=await tools(),my=mythic(c),{W,H}=CardPaint,ink=(d,w,h,o)=>new ImageData(BookclothInk.apply(d.data,w,h,grain,o),w,h);
  const first=await CardPaint.type(c,font,false),{top,words}=my&&inHand?await CardPaint.type(c,font,true,first.top):first;
  const under=await frame('maker/'+c.school+(my?'':['Starter','Uncommon'].includes(c.rarity)?'-'+c.rarity:'-Common')),text=ink(words,W,H,{role:'card',manaTop:top}),[card,x]=CardPaint.sheet();
  x.save();x.beginPath();x.roundRect(12,12,576,my?860:500,18);x.clip();x.drawImage(await CardPaint.blank(c,top),0,0);x.restore();
  x.drawImage(my?CardPaint.panel(under,top,text,c):CardPaint.face(under,text),0,0);if(my)x.drawImage(await frame(`faces/${c.school}-ring`),0,0);
  const [cell,y]=CardPaint.sheet(80,90);y.putImageData(ink(CardPaint.prices([c.mana]),80,90,{role:'mana'}),0,0);x.drawImage(cell,30,top);
  return card;
}
let turn=0,job=null;
function preview(p,inHand){ // typing may be faster than drawing: only the newest card counts
  const mine=++turn;drawn=null;job=(job||Promise.resolve()).then(async()=>{if(mine!==turn)return;
    try{const c=await paint(p,inHand);if(mine===turn){drawn=c;$('face').src=c.toDataURL('image/webp',.95);$('png').disabled=false}}
    catch(e){console.error(e);if(mine===turn)toast('The card picture did not load. Check your connection.')}});
}
function printable(c){const f=k=>String(c[k]).trim()||'…';return {...c,mana:Number.isInteger(c.mana)&&c.mana>=0&&c.mana<100?c.mana:0,name:c.name.trim()||'New card',face:f('face'),target:f('target'),active:f('active'),passiveName:f('passiveName'),passiveFace:f('passiveFace')}}
function list(el,head,items){el.textContent='';if(!items.length)return;const b=document.createElement('strong'),u=document.createElement('ul');b.textContent=head;for(const t of items){const l=document.createElement('li');l.textContent=t;u.append(l)}el.append(b,u)}
function fitErrors(c){try{const p=printable(c),e=drawFace(p);if(mythic(c))drawFace(p,true,e.boundary);return []}catch(e){return [e.message]}}
function draw(){
  const c=card(),bad=problems(c);let misfit='';
  try{const p=printable(c),e=drawFace(p);if(mythic(c))drawFace(p,true,e.boundary);preview(p,hand);$('face').className=''}
  catch(e){misfit=e.message;turn++;drawn=null;$('face').className='old'}
  $('face').alt=`${c.name||'New card'}, ${c.mana} mana ${schoolName(c.school)} ${c.type}. ${c.face}`;
  if(misfit)bad.unshift(misfit);
  $('state').className=misfit?'bad':'';
  if(bad.length)list($('state'),misfit?'The writing does not fit':'Not finished yet',bad);
  else{const old=byId[c.id];$('state').textContent=untouched(c)?'This is a sample. Change it, or press New card.':old?`Ready. This is version ${c.version} of ${old.name}.`:'Ready. It fits the card and nothing is missing.'}
  list($('hints'),'Worth a look',advice(c));
  $('roles').hidden=!mythic(c);
  for(const b of document.querySelectorAll('[data-send]'))b.disabled=sending;
  for(const b of $('roles').children)b.setAttribute('aria-pressed',String(!!+b.dataset.role===hand)),b.className=!!+b.dataset.role===hand?'main':'dark';
  $('png').disabled=!drawn;
}
const chips=(id,opts,now,pick)=>{const box=$(id),had=box.contains(document.activeElement)?document.activeElement.dataset.v:null;box.textContent='';for(const [v,t,col] of opts){const b=document.createElement('button');b.type='button';b.dataset.v=v;b.setAttribute('aria-pressed',String(v===now));if(col){const s=document.createElement('span');s.className='swatch';s.style.setProperty('--c',col);b.append(s)}b.append(t);b.onclick=()=>pick(v);box.append(b);if(v===had)b.focus()}};
function side(){
  const c=card(),my=mythic(c);
  chips('school',Object.entries(PALETTE).map(([s,p])=>[s,schoolName(s),p[0]]),c.school,v=>set('school',v));
  chips('type',TYPES.map(t=>[t,t]),c.type,v=>set('type',v));
  chips('rank',[['Unranked','Normal'],['Mythic','Mythic']],my?'Mythic':'Unranked',v=>{hand=false;set('rarity',v)});
  $('idea').textContent='';const b=document.createElement('strong');b.textContent=IDEAS[c.school][0]+'. ';$('idea').append(b,IDEAS[c.school][1]);
  $('typeTip').textContent=TIPS[c.type]+(my?' A Mythic is used in two ways: equipped, with a passive and one use per fight, or played from hand.':'');
  $('price').textContent=Number.isInteger(c.mana)?`${c.mana} mana for a ${schoolName(c.school)} mage, ${c.mana+1} for everyone else. Up to ${my?2:4} copies in a deck.`:'';
  $('doHead').textContent=my?'Its active':'What it does';
  for(const e of document.querySelectorAll('.my'))e.hidden=!my;
  const nav=$('mine');nav.textContent='';S.cards.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o.name.trim()||'New card';b.setAttribute('aria-pressed',String(i===S.at));b.onclick=()=>go(i);nav.append(b)});
}
function fill(){const c=card();for(const [k,i] of Object.entries(TEXTS))$(i).value=c[k];$('mana').value=c.mana}
function keep(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}drawSent()}
function show(){fill();side();draw();keep()}
function set(k,v){card()[k]=v;side();draw();keep()}
const go=i=>{S.at=i;hand=false;show()};
for(const [k,i] of Object.entries(TEXTS))$(i).addEventListener('input',e=>{card()[k]=e.target.value;if(k==='name')side();draw();keep()});
$('mana').addEventListener('input',e=>set('mana',e.target.value===''?null:Number(e.target.value)));
let timer;const toast=(t,label,act)=>{clearTimeout(timer);$('toast').hidden=false;$('toast').firstChild.textContent=t;const b=$('toast').lastChild;b.hidden=!label;b.textContent=label||'';b.onclick=()=>{$('toast').hidden=true;act()};timer=setTimeout(()=>$('toast').hidden=true,label?9000:4000)};
const add=c=>{S.cards.push(c);go(S.cards.length-1)};
$('new').onclick=()=>{add(blank(card().school,card().source));$('name').focus()};
$('copycard').onclick=()=>{const c={...card(),name:'',version:1};for(const k of ['id','uid','sent'])delete c[k];add(c);$('name').focus();toast('Copied. Give it a new name.')};
$('drop').onclick=()=>{const i=S.at,[gone]=S.cards.splice(i,1),filler=!S.cards.length;if(filler)S.cards.push(blank());go(Math.min(i,S.cards.length-1));toast(`Deleted ${gone.name||'the card'}.`,'Undo',()=>{if(filler&&S.cards.length===1&&!S.cards[0].name)S.cards=[];S.cards.splice(i,0,gone);go(i)})};
for(const b of $('roles').children)b.onclick=()=>{hand=!!+b.dataset.role;draw()};
$('peek').onclick=()=>$('stage').scrollIntoView();
const eye=new IntersectionObserver(([e])=>$('peek').hidden=e.isIntersecting);eye.observe($('face'));

// ---- one click: the card goes to the team ----
// Inside Claude each card is one entry in the page's store. Anywhere else it goes to the form in inbox.js,
// where saving again adds a row, and the newest row with the same uid counts.
let sending=false,store;
const wait=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),ms))]);
const inbox=()=>store??=window.claude?.use?window.claude.use('db').catch(()=>null):Promise.resolve(null);
// The form answers without saying what it did, so an error here means the card never left.
async function post(entry){
  if(!INBOX.form||!INBOX.field)throw new Error('no inbox');
  await wait(fetch(INBOX.form,{method:'POST',mode:'no-cors',body:new URLSearchParams({[INBOX.field]:JSON.stringify(entry)})}),15000);
}
const filled=c=>JSON.stringify(record(c));
function drawSent(){const c=card();$('sent').textContent=!c.sent?'':c.sent===filled(c)?'Saved. The team has this card.':'Changed since you last saved it.'}
// Whoever types the next card over one that was saved means a second card, not a newer version of the first.
// The first goes back into the list as it was saved, and the new one counts for itself.
const other=(c,was)=>!c.id&&key(was.name)!==key(c.name)&&was.face!==String(c.face).trim();
function part(c,was){
  const first={...clean(was),uid:c.uid,sent:JSON.stringify(was)};if(!c.id)delete first.id;
  S.cards.splice(S.cards.indexOf(c),0,first);S.at=S.cards.indexOf(c);delete c.uid;delete c.sent;
}
async function send(){
  const c=card();
  if(untouched(c)){toast('This is only the sample. Press New card to make your own.');return}
  if(!c.name.trim()){$('name').focus();toast('Give the card a name first.');return}
  if(sending)return;
  const was=c.sent?JSON.parse(c.sent):null,second=was&&other(c,was);if(second){part(c,was);side()}
  sending=true;draw();
  const missing=[...fitErrors(c),...problems(c)],now=filled(c),uid=c.uid||'c-'+Array.from(crypto.getRandomValues(new Uint8Array(9)),b=>b.toString(36).padStart(2,'0')).join('');
  try{
    const entry={uid,card:JSON.parse(now),by:c.source.trim(),missing,savedAt:new Date().toISOString()},db=await wait(inbox(),12000);
    if(db)await wait(db.doc('cards/'+uid).set(entry),15000);else await post(entry);
    c.uid=uid;c.sent=now;keep();
    // the same name with other words can be either, so the maker says which
    if(was&&!second&&!c.id&&was.face!==c.face.trim())toast(`Saved as a newer version of ${c.name.trim()}. The one before is replaced.`,'Keep both',()=>{part(c,was);show();send()});
    else toast(second?`Saved as a card of its own. ${was.name} is still there too.`:missing.length?'Saved. It is not finished yet, so you can come back and save it again.':'Saved. The team has this card now.','New card',()=>$('new').click());
  }catch{store=undefined;sheet(JSON.stringify({cards:[JSON.parse(now)]},null,2)+'\n','The card could not be saved just now. Try again in a moment, or copy it and send it to the team. Your work stays in this browser.')}
  sending=false;draw();
}
for(const b of document.querySelectorAll('[data-send]'))b.onclick=send;

// ---- files ----
function record(c){
  const my=mythic(c),t=k=>String(c[k]).trim(),r={id:idOf(c),name:normal(c.name),school:c.school,type:c.type,rarity:c.rarity,status:'Proposed',version:c.version,mana:c.mana,base:c.mana+1,copyLimit:my?2:4,target:t('target'),face:t('face'),text:t('text'),ruling:t('ruling'),decision:t('decision')};
  if(my)for(const k of ['active','passiveName','passive','passiveFace'])r[k]=t(k);
  if(c.again)r.again=true;if(!untouched(c)&&c.note==='This is a sample.')c={...c,note:''};
  for(const k of ['source','note','parent'])if(c[k]&&t(k))r[k]=t(k);
  return r;
}
async function save(name,blob){
  if(downloads){await downloads.save({filename:name,data:blob});return}
  if(window.claude)throw new Error('no downloads here');
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function sheet(text,why){$('raw').value=text;$('boxNote').textContent=why;$('box').showModal()}
$('save').onclick=async()=>{
  const own=S.cards.filter(c=>!untouched(c));
  if(!own.length){toast('This is only the sample. Press New card to make your own.');return}
  const stuck=own.map(c=>[c,S.cards.indexOf(c),[...fitErrors(c),...problems(c)]]).filter(x=>x[2].length);
  const good=own.filter(c=>!stuck.some(x=>x[0]===c));
  if(!good.length){go(stuck[0][1]);$('stage').scrollIntoView();toast('This card is not finished yet. See the list by the card.');return}
  const text=JSON.stringify({cards:good.map(record)},null,2)+'\n',who=(good.find(c=>c.source)?.source||'').normalize('NFD').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const left=stuck.length?` ${stuck.length} unfinished ${stuck.length>1?'cards were':'card was'} left out.`:'';
  try{await save(`Bellwake-cards${who?'-'+who:''}.json`,new Blob([text],{type:'application/json'}));toast(`${good.length} ${good.length>1?'cards':'card'} saved to a file. Send that file to the team.${left}`)}
  catch{sheet(text,`Copy this and send it to the team.${left}`)}
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('raw').value);toast('Copied.')}catch{$('raw').select();toast('Select all and copy.')}};
$('shut').onclick=()=>$('box').close();
$('png').onclick=async()=>{
  const c=card();try{
    const blob=await new Promise(r=>drawn.toBlob(r,'image/png'));await save((c.name.trim().replace(/[^A-Za-z0-9]+/g,'-')||'card')+(mythic(c)&&hand?'-hand':'')+'.png',blob);toast('Picture saved.');
  }catch{toast('The picture could not be saved here. A screenshot works too.')}
};
$('open').onclick=()=>$('file').click();
async function read(f){
  try{
    const d=JSON.parse(await f.text()),rows=(Array.isArray(d)?d:Array.isArray(d.cards)?d.cards:[d]).filter(c=>c&&typeof c.name==='string'&&typeof c.school==='string');
    if(!rows.length)throw 0;
    S.cards=S.cards.filter(c=>!untouched(c));
    const same=(a,b)=>a.name.trim()&&JSON.stringify(record(a))===JSON.stringify(record(b));
    for(const r of rows){const c=clean(r),old=byId[c.id];if(old&&c.version<=old.version)c.version=old.version+1;if(!S.cards.some(o=>same(o,c)))S.cards.push(c)}
    go(S.cards.length-1);toast(`Opened ${rows.length} ${rows.length>1?'cards':'card'}.`);
  }catch{toast('That is not a card file. Look for one ending in .json.')}
}
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)read(f)};
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{if(e.dataTransfer.files[0]){e.preventDefault();read(e.dataTransfer.files[0])}});

// ---- the cards we have ----
$('where').innerHTML='<option value="">All schools</option>'+Object.keys(PALETTE).map(s=>`<option value="${s}">${schoolName(s)}</option>`).join('');
function shelf(){
  const q=key($('find').value),w=$('where').value,hits=BOOK.filter(c=>(!w||c.school===w)&&(!q||key([c.name,c.type,c.rarity,c.text,c.passive||''].join(' ')).includes(q)));
  $('book').innerHTML=hits.map(c=>`<article><h3>${esc(c.name)}</h3><span>${c.mana} mana, ${schoolName(c.school)} ${c.type}${c.rarity==='Mythic'?', Mythic':''}${c.rework?', being reworked':''}</span><span>${esc(c.text)}</span>${c.passive?`<span><b>Passive.</b> ${esc(c.passive)}</span>`:''}<div class="row"><button data-start="${c.id}">Start a new card from this</button><button data-fix="${c.id}">Suggest a change to it</button></div></article>`).join('')||'<p>No card matches. Try another word.</p>';
}
$('find').oninput=$('where').onchange=shelf;$('lib').ontoggle=()=>{if($('lib').open)shelf()};
$('book').onclick=e=>{
  const a=e.target.dataset.start,b=e.target.dataset.fix;if(!a&&!b)return;
  const old=byId[a||b],who=card().source,c=clean({...old,source:who,note:''});
  if(a){delete c.id;delete c.again;c.name='';c.version=1;c.note='Started from '+old.name+'.'}
  else{const at=S.cards.findIndex(o=>o.id===old.id);if(at>=0){go(at);$('stage').scrollIntoView();return}c.version=old.version+1}
  if(a&&c.rarity!=='Mythic')c.rarity='Unranked'; // a new card has no rank yet, a change keeps it
  add(c);$('stage').scrollIntoView();toast(a?'Now give it a new name and change it.':`Change what you like, and say why under “Anything still open?”`);
};

// For the team's review: the same checks and the same printed card that the person saw.
window.CardMaker={async review(row){
  const c=clean(row),mine=S.cards,pics=[];let wrong,look;S.cards=[c];
  try{wrong=[...fitErrors(c),...problems(c)];look=advice(c)}finally{S.cards=mine}
  if(!fitErrors(c).length)for(const h of mythic(c)?[false,true]:[false])pics.push(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="891"><image width="600" height="891" href="${(await paint(printable(c),h)).toDataURL('image/webp',.95)}"/></svg>`);
  return {wrong,look,pics};
}};

const start=d=>{let old=null;try{old=JSON.parse(localStorage.getItem(KEY))}catch{}accept(d)||accept(old);show()};
// The date is set when the notes go up, and shown as the day it is where the reader lives.
$('notes').innerHTML=NOTES.map(n=>`<article class="sheet"><time datetime="${n.time}">${new Date(n.time).toLocaleDateString('en-US',{dateStyle:'long'})}</time><h2>${n.title}</h2>${n.html}</article>`).join('');
const showPage=()=>{const page={'#collection':'toDecks','#notes':'toNotes'}[location.hash]||'toMake',decks=page==='toDecks';
  $('make').hidden=page!=='toMake';$('notes').hidden=page!=='toNotes';$('peek').style.visibility=page==='toMake'?'':'hidden';
  for(const id of ['toMake','toDecks','toNotes'])$(id).toggleAttribute('aria-current',id===page);window.DeckBook.show(decks);scrollTo(0,0)};
addEventListener('hashchange',showPage);
start(null);showPage();
window.claude?.hot?.snapshot(()=>({...S,decks:window.DeckBook.state()}));
if(window.claude?.hot?.ready)window.claude.hot.ready(start);
if(window.claude?.use)window.claude.use('downloads').then(d=>downloads=d,()=>{});
})();

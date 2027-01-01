// The collection and deck builder, as in the game (City/Combat/DeckBook).
// Positions are the game's own, on a page of 1920 x 1080. Decks last while the page is open.
(()=>{
const SCHOOLS=['Ember','Tides','Lightning','Blood','Void','Briar','Balance'],SORTS=['Featured','Name','Mana','School'];
const FEATURED=['Ember-chief','Tides-guard','Undertow','Blood-chief','Void-guard','Briar-chief','PrismaticShift','StaticCharge'];
const INK={Ember:'#c4431f',Tides:'#0f6f80',Lightning:'#935f00',Blood:'#a81f36',Void:'#6a3da8',Briar:'#3f7a2c',Balance:'#8a5a2c'};
const FOCUS={HighTide:.42};
const WORDS={Summon:'Gives this much Summon Health. It takes damage before HP and goes away at end of turn.',Burn:'The enemy takes this much damage after enemies attack.',
 Weaken:'The enemy’s attack loses this much power.',Balanced:'You played a Spell card, a Summon card and an Enchantment card this turn.'};
// New shows the batch with the highest number.
const NEWEST=Math.max(...CARDS.map(c=>c.batch)),DECK_MIN=12,MYTHICS=3,PER_PAGE=8;
const by=Object.fromEntries(CARDS.map(c=>[c.id,c])),mythic=id=>by[id].rarity==='Mythic',chiefOf=s=>s+'-chief';
const tint=s=>CARDS.find(c=>c.school===s).tag;
const html=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const times=(list,id)=>list.filter(x=>x===id).length,copy=o=>JSON.parse(JSON.stringify(o)),low=s=>s.trim().toLowerCase();
const root=document.getElementById('decks');

// ---- the player ----
let me={cls:'Ember',second:'Tides'},books={},serial=0;
try{const old=JSON.parse(localStorage.getItem('bellwake-player'));if(SCHOOLS.includes(old?.cls)&&SCHOOLS.includes(old?.second)&&old.cls!==old.second)me={cls:old.cls,second:old.second}}catch{}
const book=()=>books[me.cls]??={decks:[{id:++serial,...starter()}],selected:0,drafts:[]};
const starter=()=>({name:schoolName(me.cls)+' starter',chief:chiefOf(me.cls),list:[...STARTERS[me.cls]]});
const cost=id=>Math.max(0,by[id].base-(by[id].school===me.cls?1:0));

// ---- the rules (Combat/engine.gd) ----
const limit=id=>mythic(id)?2:4,owned=limit;
const zenithSchools=()=>[...new Set([me.cls,me.second,'Balance'])];
function zenithError(id){
  if(zenithSchools().includes(by[id].school))return '';
  const n=zenithSchools().map(schoolName);return `Your Zenith must be ${n.slice(0,-1).join(', ')} or ${n.at(-1)}.`;
}
const copyError=(id,n)=>n<=limit(id)?'':mythic(id)?`Use at most 2 copies of ${by[id].name}. Your Zenith counts.`:`Use at most 4 copies of ${by[id].name}.`;
const pileMythics=list=>list.filter(mythic).length;
function validate(d,partial=false){
  if(!d.name.trim()||d.name.length>32)return 'Name your deck in 1–32 characters.';
  const z=zenithError(d.chief);if(z)return z;
  for(const id of new Set(d.list)){const e=copyError(id,times(d.list,id)+(d.chief===id));if(e)return e}
  if(pileMythics(d.list)>MYTHICS)return `Use at most ${MYTHICS} Mythics in the draw pile. Your Zenith is separate.`;
  if(d.list.length<DECK_MIN&&!partial)return `Use at least ${DECK_MIN} cards and one separate Zenith.`;
  return '';
}
const named=d=>({...d,name:'Deck'});
function mend(d){ // a deck led by a Zenith the player may not use gets one that they may
  if(!zenithError(d.chief))return d;
  for(const s of zenithSchools()){const m={...d,chief:chiefOf(s)};if(!validate(named(m),true))return m}
  return null;
}

// ---- the decks ----
let editing=null,opened='',chosen=null;
const same=(a,b)=>JSON.stringify([a.name,a.chief,a.list])===JSON.stringify([b.name,b.chief,b.list]);
function entries(){
  const b=book(),out=b.decks.map((d,i)=>({index:i,deck:d,draft:b.drafts.find(x=>x.of===d.id)||null,equipped:i===b.selected}));
  const loose=b.drafts.filter(x=>x.of===null).reverse().map(x=>({index:-1,deck:x.deck,draft:x,equipped:false}));
  return [...out.filter(e=>e.equipped),...loose,...out.filter(e=>!e.equipped)];
}
const keyOf=e=>e.index>=0?'d'+e.deck.id:'n'+e.draft.id;
function freeName(wish){
  const taken=entries().map(e=>low(e.deck.name));let name=wish,n=1;
  while(taken.includes(low(name)))name=`${wish.slice(0,28)} ${++n}`;
  return name;
}
const newDraft=(of,deck)=>({id:++serial,of,deck:copy({name:deck.name,chief:deck.chief,list:deck.list})});
function openDeck(e){editing=e.draft?copy(e.draft):newDraft(e.index<0?null:e.deck.id,e.deck);opened=JSON.stringify(editing.deck)}
const dirty=()=>editing&&JSON.stringify(editing.deck)!==opened;
function broken(d=editing.deck){const e=validate(named(d),true);return e&&e===zenithError(d.chief)?'Change your Zenith first. '+e:e}
function addError(id,asZenith=false){
  const d=editing.deck,c=by[id];
  if(asZenith&&!mythic(id))return 'Only a Mythic can be your Zenith.';
  if(asZenith&&d.chief===id)return c.name+' is already your Zenith.';
  if(asZenith&&zenithError(id))return zenithError(id);
  const e=copyError(id,times(d.list,id)+(d.chief===id)+1);if(e)return e;
  if(!asZenith&&mythic(id)&&pileMythics(d.list)>=MYTHICS)return `Use at most ${MYTHICS} Mythics in the draw pile. Your Zenith is separate.`;
  if(asZenith)return broken()?'':broken({...d,chief:id});
  return broken({...d,list:[...d.list,id]});
}
const change=(why,act)=>{if(why){notify(why);return}act();refresh()};
const add=id=>change(addError(id),()=>editing.deck.list.push(id));
const remove=id=>change('',()=>{const at=editing.deck.list.lastIndexOf(id);if(at>=0)editing.deck.list.splice(at,1)});
const appoint=id=>{const why=addError(id,true);change(why,()=>{editing.deck.chief=id;if(choosing)choosing=false,resetView(false),tab='deck',viewing=''})};
const equippedOpen=()=>editing.of!==null&&book().decks[book().selected].id===editing.of;
function deckError(){
  const e=validate(editing.deck);if(e)return e;
  return book().decks.some(d=>d.id!==editing.of&&low(d.name)===low(editing.deck.name))?'That deck name is already in use.':'';
}
function status(){
  const e=deckError(),short=DECK_MIN-editing.deck.list.length;
  if(!e)return {ok:true,text:equippedOpen()&&!dirty()?'Equipped':'Ready to equip'};
  return {ok:false,text:e.startsWith('Use at least')?`Add ${short} card${short===1?'':'s'} to finish`:e};
}
function keepDraft(){
  if(!editing.deck.name.trim())editing.deck.name=freeName('New deck');
  const b=book(),at=b.drafts.findIndex(d=>d.id===editing.id);
  if(at<0)b.drafts.push(copy(editing));else b.drafts[at]=copy(editing);
}
const dropDraft=id=>{const b=book();b.drafts=b.drafts.filter(d=>d.id!==id)};
function leaveEditor(){
  const kept=dirty(),name=editing.deck.name;
  if(kept)keepDraft();
  chosen=editing.of!==null?'d'+editing.of:kept||book().drafts.some(d=>d.id===editing.id)?'n'+editing.id:null;
  editing=null;return kept?`“${name}” kept as a draft`:'';
}
function save(){
  if(!status().ok){const n=editing.deck.name;keepDraft();opened=JSON.stringify(editing.deck);leaveEditor();resetView();notify(`${n} saved as a draft`,true);return}
  const b=book(),d=editing.deck;d.name=d.name.trim();
  let at=b.decks.findIndex(x=>x.id===editing.of);
  if(at<0){b.decks.push({id:++serial});at=b.decks.length-1}
  b.decks[at]={id:b.decks[at].id,...copy(d)};b.selected=at;dropDraft(editing.id);
  editing=null;chosen=null;choosing=false;viewing='';tab='deck';resetView();notify(`${d.name} saved and equipped`,true);
}
function deleteError(e){
  if(e.draft)return '';
  if(e.equipped)return 'Equip another deck before deleting this one.';
  return book().decks.length<2?'Keep at least one deck.':'';
}

// ---- what the book shows ----
let q,page=0,choosing=false,viewing='';
// On phones the cards and the deck are two screens, and the cards scroll instead of turning pages.
let tab='cards';const phone=()=>stage.classList.contains('tall');
const fresh=()=>({school:'',type:'',rarity:'',ownership:'',mana:-1,newest:false,text:'',sort:'Featured',first:editing?me.cls:''});
q=fresh();
const words=c=>[c.name,schoolName(c.school),c.type,c.rarity,c.target,c.active||'',c.passive||'',...(c.lines||[]),...(c.pl||[]),...(c.al||[])].join(' ').toLowerCase().replaceAll('’',"'");
const place=Object.fromEntries(CARDS.map((c,i)=>[c.id,i+FEATURED.length]));FEATURED.forEach((id,i)=>place[id]=i);
function run(q){
  const t=q.text.trim().toLowerCase().replaceAll('’',"'"),seat=c=>q.first?CARDS.indexOf(c)+(c.school===q.first?0:CARDS.length):place[c.id];
  const found=CARDS.filter(c=>(!q.newest||c.batch===NEWEST)&&(!q.school||c.school===q.school)&&(!q.type||c.type===q.type)&&(!q.rarity||c.rarity===q.rarity)&&q.ownership!=='Missing'&&(q.mana<0||cost(c.id)===q.mana)&&(!t||words(c).includes(t)));
  const order={Name:(a,b)=>a.name<b.name?-1:1,Mana:(a,b)=>cost(a.id)-cost(b.id)||seat(a)-seat(b),School:(a,b)=>SCHOOLS.indexOf(a.school)-SCHOOLS.indexOf(b.school)||seat(a)-seat(b)};
  return found.sort(order[q.sort]||((a,b)=>seat(a)-seat(b)));
}
const filterCount=q=>!!q.type+!!q.rarity+!!q.ownership+(phone()?(q.mana>=0)+(q.sort!=='Featured'):0);
function resetView(draw=true){q=fresh();page=0;if(draw)refresh()}
const firstPage=()=>{page=0;refresh();toTop()};
const toTop=()=>{if(!phone()||tab!=='cards')return;const y=root.querySelector('.pages').getBoundingClientRect().top+scrollY;if(scrollY>y)scrollTo(0,y)};
function goTab(to){tab=to;refresh();const y=root.querySelector('.table').getBoundingClientRect().top+scrollY;scrollTo(0,Math.min(scrollY,y))}

// ---- drawing ----
const box=(l,t,r,b)=>`style="--l:${l};--t:${t};--w:${r-l};--h:${b-t}"`;
const icon=(name,color)=>`<i class="icon" style="--i:url(art/${name||'emblem'}.svg)${color?`;color:${color}`:''}"></i>`;
const rule=(l,t,w,cls='')=>`<i class="at rule ${cls}" ${box(l,t,l+w,t+8)}></i>`;
// A price that differs from the printed one covers it: the bare ground first, then the number. A Zenith's price is always drawn.
const GROUNDS=CARDS.filter(c=>!c.zenith).length,at=(n,cells)=>n/(cells-1)*100+'%';
function price(id){
  const c=by[id],n=cost(id);if(n===c.fee&&!c.zenith)return '';
  const rows=Math.ceil(GROUNDS/16),top=c.zenith?c.zenith[0]:c.manaTop;
  return `<i class="price" style="top:${top/8.91}%;--n:${at(n,22)} 0${c.zenith?'':`;--g:${at(c.ground%16,16)} ${at(c.ground>>4,rows)};--gs:1600% ${rows*100}%`}"></i>`;
}
// A Zenith is its full painting with the text lowered. Pointing at it lifts the text (decks.css, .zen).
function face(id,lazy){
  const c=by[id],img=(f,alt='',cls='')=>`<img${cls} src="faces/${f}.webp" alt="${alt}" draggable="false"${lazy?' loading="lazy"':''}>`;
  if(!c.zenith)return img(id,html(c.name))+price(id);
  const [,drop,rest,up]=c.zenith;
  return `<span class="zen" style="--drop:${drop/8.91}%;--rest:${-rest*100}%;--up:${-up*100}%"><span class="well">${img(id+'-art')}</span><span class="sill"><span class="sash">${img(id+'-panel',html(c.name))}${price(id)}</span></span>${img(c.school+'-ring')}</span>`;
}
const pictures=c=>c.zenith?[c.id+'-art',c.id+'-panel']:[c.id];
function strip(id,w,h,cls){ // a wide piece of the card's painting
  const own=by[id].zenith,focus=FOCUS[id]??.5,tall=544*h/w,y=30+Math.max(0,365-tall)*focus;
  return `<i class="strip ${cls}" style="background-image:url(faces/${id}${own?'-strip':''}.webp);background-size:${own?'cover':600/544*100+'% auto'};background-position:50% ${own?50:y/(891-tall)*100}%"></i>`;
}
const slot=i=>`<button class="slot" data-slot="${i}"></button>`,schoolTab=s=>`<button data-school="${s}" aria-label="${schoolName(s)||'All schools'}">${icon(s,s&&INK[s])}<span>${schoolName(s)||'All<i> schools</i>'}</span></button>`;
const option=(s,now)=>`<option${s===now?' selected':''}>${s}</option>`;

root.innerHTML=`
<div class="player"><span id="playAs"></span><button id="mySchool" data-school-pick>Change school</button></div>
<div class="table"><div class="spread" id="bookStage">
 <img class="cover" src="art/book.webp" alt=""><img class="at corner" id="cornerL" alt="" ${box(60,533.3,513.3,952)}><img class="at corner flip" id="cornerR" alt="" ${box(842,533.3,1295.3,952)}>
 <div class="pages">
  <div class="at heading" ${box(236,72,712,148)}><h2 id="bookTitle"></h2><span id="bookSub"></span></div>
  <div class="grid" id="grid"><div class="top">
   <label class="at search" ${box(719,82,1049,136)}>${icon('search')}<input id="cardSearch" type="search" maxlength="60" placeholder="Search cards and effects" aria-label="Search cards and effects" autocomplete="off" enterkeyhint="search"></label>
   <button class="at teal" id="filters" ${box(1065,82,1223,139)}></button><button class="at teal" id="newOnly" title="Show only the newest cards" ${box(1064,890,1160,943)}>New</button>
   <div class="tabs"><div class="at" ${box(96,160,668,212)}>${['',...SCHOOLS.slice(0,3)].map(schoolTab).join('')}</div><div class="at" ${box(712,160,1244,212)}>${SCHOOLS.slice(3).map(schoolTab).join('')}</div></div></div>
   <div class="phonecards" id="phoneCards"></div>
   <div class="cards"><div class="at" ${box(130,238,607,870)}>${[0,1,2,3].map(slot).join('')}</div><div class="at" ${box(744,238,1221,870)}>${[4,5,6,7].map(slot).join('')}</div></div>
   <div class="at empty" id="empty" ${box(180,420,620,640)} hidden>${icon('')}<b>No cards match</b><button class="plain" id="clearAll">Clear search and filters</button></div>
   <div class="at manas" ${box(325,892,690,944)}><b>Mana</b><span id="manas"></span></div>
   <div class="pager"><button class="at plain" id="prev" aria-label="Page back" ${box(692,896,736,940)}>${icon('prev')}</button><b class="at" id="pageNo" ${box(736,892,842,944)}></b><button class="at plain" id="next" aria-label="Page forward" ${box(842,896,886,940)}>${icon('next')}</button>
   <select class="at" id="sort" aria-label="Order" ${box(900,896,1050,940)}>${SORTS.map(s=>option(s)).join('')}</select></div>
  </div>

 </div>
 <div class="details" id="details" role="region" aria-label="Card details" hidden></div>
 <aside id="side"><div class="list" id="deckList">
   <h2 class="at" ${box(1411,94,1850,166)}>My Decks</h2>${rule(1438,181,163)}${rule(1660,181,163)}<span class="at mark" ${box(1608,161,1654,207)}>${icon('')}</span>
   <div class="at scroll tiles" id="tiles" ${box(1407,224,1859,814)}></div>
   <button class="at quiet" id="equip" ${box(1438,818,1588,852)}></button><button class="at quiet" id="delete" ${box(1674,818,1824,852)}></button>
   <button class="at red" id="newDeck" ${box(1438,858,1824,930)}>+&nbsp; New Deck</button></div>
  <div class="editor" id="editor" hidden>
   <button class="at sign" id="back" aria-label="Back to My Decks" title="Back to My Decks" ${box(1411,104,1459,152)}>${icon('back')}</button>
   <input class="at name" id="deckName" maxlength="32" aria-label="Deck name" autocomplete="off" ${box(1464,98,1800,160)}>
   <button class="at sign" id="rename" aria-label="Rename" title="Rename" ${box(1804,106,1848,150)}>${icon('edit')}</button>${rule(1416,167,428)}
   <b class="at caps" ${box(1417,186,1717,216)}>ZENITH</b><button class="at tile zenith" id="zenith" title="Choose another Zenith" ${box(1411,226,1848,327)}></button>
   <b class="at caps" ${box(1417,355,1637,389)}>DRAW PILE</b><b class="at count" id="pileCount" ${box(1640,346,1843,394)}></b>
   <div class="at scroll pile" id="pile" ${box(1412,398,1852,764)}></div><p class="at soft hint" id="pileHint" ${box(1440,520,1820,610)}>Select cards in the book to fill your draw pile.</p>
   <b class="at soft" ${box(1417,774,1657,810)}>Mythics in draw pile</b><b class="at mythics" id="mythics" ${box(1640,774,1843,810)}></b>${rule(1416,820,428)}
   <b class="at status" id="status" role="status" ${box(1411,832,1848,884)}></b><button class="at red" id="saveDeck" ${box(1438,890,1824,962)}></button></div></aside>
 <button class="at foot" id="hint" ${box(82,1000,602,1048)}></button><span class="at foot right" id="hintRight" ${box(773,1000,1288,1048)}></span>
 <span class="at foot close" ${box(1600,1000,1782,1048)}>Close</span><button class="at key" id="closeBook" ${box(1794,1004,1858,1044)}>Esc</button>
 <div class="notice" id="notice" role="status" hidden></div>
 <div class="peek" id="bigCard" hidden></div><div class="wordbox" id="words" hidden></div>
 <div class="shade" id="shade" hidden><div class="panel" id="filterBox" role="dialog" aria-label="Collection filters" hidden></div><div class="panel" id="schoolBox" role="dialog" aria-label="Choose your school" hidden></div><div class="panel small" id="askBox" role="dialog" aria-label="Are you sure?" hidden></div></div>
 <button class="zoom" id="zoom" aria-label="Close the big card" hidden></button>
</div></div>
<nav class="phonebar" id="phonebar" aria-label="Cards or deck"><button data-tab="cards">${icon('search')}<span>Cards</span></button><button data-tab="deck">${icon('')}<span id="deckTab"></span></button></nav>`;
const $=i=>document.getElementById(i),stage=$('bookStage'),slots=[...root.querySelectorAll('.slot')];

// Lists are drawn again after a click, and the keyboard stays where it was.
function fill(el,s){
  const had=el.contains(document.activeElement)?document.activeElement.dataset.key:null,top=el.scrollTop;
  el.innerHTML=s;el.scrollTop=top;if(had)el.querySelector(`[data-key="${CSS.escape(had)}"]:not(:disabled)`)?.focus({preventScroll:true});
}
function refresh(){
  const found=run(q),pages=Math.max(1,Math.ceil(found.length/PER_PAGE));page=Math.min(Math.max(0,page),pages-1);
  $('details').hidden=!viewing;$('grid').hidden=!!viewing&&!phone();stage.classList.toggle('onDeck',tab==='deck');document.documentElement.classList.toggle('sheet-open',!!viewing&&phone()&&!root.hidden);
  $('bookTitle').textContent=viewing&&!phone()?'Card Details':choosing?'Zeniths':editing?'Deck Builder':'Collection';
  $('bookSub').hidden=!!viewing&&!phone()||choosing;
  $('bookSub').innerHTML=editing?`<button data-school-pick title="Change school">${icon(me.cls,INK[me.cls])}<b style="color:${INK[me.cls]}">${schoolName(me.cls)} mage</b>${icon('edit',INK[me.cls])}</button>`:`<b>—&nbsp; ${found.length===CARDS.length?CARDS.length+' cards':found.length+' of '+CARDS.length}</b>`;
  if(viewing)drawDetails();if(!viewing||phone())drawGrid(found,pages);
  $('deckList').hidden=!!editing;$('editor').hidden=!editing;
  if(editing)drawEditor();else drawDecks();
  const back=viewing?`Return to ${editing?'deck builder':'collection'}`:choosing?`Select a Mythic: ${zenithSchools().slice(0,-1).join(', ')} or ${zenithSchools().at(-1)}`:'';
  $('hint').innerHTML=icon(back?'prev':editing?'plus':'search')+`<span>${back||(editing?'Select a card to add it':'Select a card to inspect it')}</span>`;$('hint').disabled=!back;
  $('hintRight').innerHTML=icon('enlarge',GOLD_)+`<span>${viewing?'Select the card to enlarge it':TOUCH?'Hold a card for details':'Hold Alt for a big view &nbsp;·&nbsp; Right-click for details'}</span>`;
  const s=viewing?by[viewing].school:q.school||(editing?me.cls:'')||'All';
  for(const id of ['cornerL','cornerR'])if($(id).dataset.s!==s){$(id).dataset.s=s;$(id).src=`art/corner_${s}.webp`}
  drawBar();
}
const GOLD_='#fbd777',TOUCH=matchMedia('(hover:none)').matches;
function drawGrid(found,pages){
  for(const b of root.querySelectorAll('[data-school]'))b.setAttribute('aria-pressed',String(b.dataset.school===q.school));
  if(phone())drawPhone(found);else slots.forEach((b,i)=>{
    const c=found[page*PER_PAGE+i];b.hidden=!c;if(!c){b.dataset.card='';return}
    const why=editing?addError(c.id,choosing):'',n=editing?times(editing.deck.list,c.id)+(editing.deck.chief===c.id):0,want=c.id+cost(c.id);
    if(b.dataset.face!==want){b.dataset.face=want;b.innerHTML=`<span class="face">${face(c.id)}</span><b class="copies"></b><i class="add">${icon('plus')}</i>`}
    b.dataset.card=c.id;b.setAttribute('aria-label',`${c.name}, ${cost(c.id)} mana${n?`, ${n} in deck`:''}`);
    b.classList.toggle('dim',!!why&&!n);b.classList.toggle('can',!!editing&&!why);
    b.querySelector('.copies').textContent=n?'×'+n:'';b.querySelector('.copies').hidden=!n;
  });
  if(!phone())for(const c of found.slice((page+1)*PER_PAGE,(page+2)*PER_PAGE))for(const f of pictures(c))new Image().src=`faces/${f}.webp`;
  $('empty').hidden=!!found.length;$('pageNo').textContent=`${page+1} / ${pages}`;$('prev').disabled=!page;$('next').disabled=page>=pages-1;
  const n=filterCount(q);$('filters').innerHTML=icon('filters')+`<span><i>Filters${n?'&nbsp; ':''}</i>${n||''}</span>`;$('filters').setAttribute('aria-label',n?`Filters, ${n} on`:'Filters');$('filters').classList.toggle('on',!!n);$('newOnly').classList.toggle('on',q.newest);$('newOnly').setAttribute('aria-pressed',String(q.newest));
  if($('cardSearch').value!==q.text)$('cardSearch').value=q.text;$('sort').value=q.sort;
  const costs=[...new Set(CARDS.map(c=>cost(c.id)))].sort((a,b)=>a-b);
  fill($('manas'),[-1,...costs].map(v=>`<button class="mana" data-key="m${v}" data-mana="${v}" aria-pressed="${v===q.mana}" aria-label="${v<0?'All costs':v+' mana'}">${v<0?'All':v}</button>`).join(''));
}
// Each card keeps its place on the page while its numbers change, so nothing jumps or loads twice.
const tiles={};
function drawPhone(found){
  for(const c of found){
    const id=c.id,e=tiles[id]??=Object.assign(document.createElement('div'),{className:'ptile'}),n=editing?times(editing.deck.list,id):0,zen=!!editing&&editing.deck.chief===id;
    const mode=choosing?'z':editing?'e':'',look=cost(id)+mode;
    if(e.dataset.look0!==look){e.dataset.look0=look;const name=html(c.name);
      e.innerHTML=`<button class="look" data-look="${id}" aria-label="${name}, ${cost(id)} mana. See details"><span class="face">${face(id,true)}</span></button><b class="zmark">Zenith</b>${mode==='z'?`<button class="chip" data-appoint="${id}">Choose</button>`:mode?`<div class="step"><button data-minus="${id}" aria-label="Remove a copy of ${name}">${icon('minus')}</button><b></b><button data-plus="${id}" aria-label="Add a copy of ${name}">${icon('plus')}</button></div>`:''}`}
    const why=editing?addError(id,choosing):'';
    e.querySelector('.zmark').hidden=!zen;e.classList.toggle('dim',!!why&&!n&&!zen);e.classList.toggle('in',n>0);
    if(mode==='z')e.querySelector('.chip').disabled=!!why;
    if(mode==='e'){e.querySelector('.step b').textContent=n;e.querySelector('[data-minus]').disabled=!n;e.querySelector('[data-plus]').setAttribute('aria-disabled',String(!!why))}
  }
  const want=found.map(c=>tiles[c.id]),box=$('phoneCards');
  if(want.length!==box.children.length||want.some((e,i)=>box.children[i]!==e))box.replaceChildren(...want);
}
function drawDecks(){
  const list=entries();if(!list.some(e=>keyOf(e)===chosen))chosen=keyOf(list.find(e=>e.equipped)||list[0]);
  const now=list.find(e=>keyOf(e)===chosen);
  fill($('tiles'),list.map(e=>{
    const d=e.draft?e.draft.deck:e.deck,c=by[d.chief],k=keyOf(e),state=e.equipped?`<b class="eq">Equipped</b>${e.draft?'<b class="dr">&nbsp;·&nbsp; Draft</b>':''}`:e.draft?'<b class="dr">Draft</b>':'';
    return `<div class="tile deck${k===chosen?' chosen':''}">${strip(d.chief,435,123,'wide')}<button class="pickdeck" data-key="${k}" data-deck="${k}" aria-pressed="${k===chosen}"><strong>${html(d.name)}</strong><span style="color:${c.tag}">${icon(c.school)}<em>${html(c.name)}</em>${state?`<small>◆</small>${state}`:''}</span></button>${k===chosen?`<button class="round" data-key="e${k}" data-edit="${k}" aria-label="Edit deck" title="Edit deck">${icon('edit')}</button>`:''}</div>`}).join(''));
  $('equip').textContent=now.equipped?'Equipped':'Equip';$('equip').disabled=now.equipped||now.index<0;
  $('delete').textContent=now.draft?'Discard draft':'Delete';$('delete').disabled=!!deleteError(now);$('delete').title=deleteError(now);
}
function drawEditor(){
  const d=editing.deck,ids=[...new Set(d.list)].sort((a,b)=>{const x=by[a],y=by[b];
    if(x.school!==y.school)return x.school===me.cls?-1:y.school===me.cls?1:x.school<y.school?-1:1;return cost(a)-cost(b)||(x.name<y.name?-1:1)});
  if($('deckName').value!==d.name)$('deckName').value=d.name;
  $('zenith').innerHTML=strip(d.chief,433,97,'chief')+`<i class="medal">${icon('',GOLD_)}</i><strong>${html(by[d.chief].name)}</strong>${icon('next')}`;$('zenith').setAttribute('aria-pressed',String(choosing));$('zenith').dataset.card=d.chief;
  fill($('pile'),ids.map(id=>`<div class="line" data-card="${id}">${strip(id,436,60,'thin')}<button class="open" data-key="o${id}" data-look="${id}" title="${html(by[id].name)}"><b>${cost(id)}</b><strong>${html(by[id].name)}</strong></button><button class="sign" data-key="-${id}" data-minus="${id}" aria-label="Remove a copy of ${html(by[id].name)}">${icon('minus')}</button><b class="n">${times(d.list,id)}</b><button class="sign" data-key="+${id}" data-plus="${id}" aria-label="Add a copy of ${html(by[id].name)}"${addError(id)?' disabled':''}>${icon('plus')}</button></div>`).join(''));
  $('pileHint').hidden=!!ids.length;
  const full=d.list.length>=DECK_MIN,m=pileMythics(d.list);
  $('pileCount').textContent=full?d.list.length+' cards':`${d.list.length} / ${DECK_MIN}`;$('pileCount').classList.toggle('ready',full);
  $('mythics').textContent=`${'◆'.repeat(m)}${'◇'.repeat(MYTHICS-m)}\u2003${m} / ${MYTHICS}`;drawStatus();
}
function drawStatus(){
  const s=status(),current=equippedOpen()&&!dirty();$('status').textContent=s.text;$('status').classList.toggle('ready',s.ok);
  $('saveDeck').textContent=s.ok?current?'Equipped':'Save & Equip':'Save Draft';$('saveDeck').disabled=s.ok&&current;drawBar();
}
function drawBar(){
  for(const b of root.querySelectorAll('[data-tab]'))b.toggleAttribute('aria-current',b.dataset.tab===tab);
  $('deckTab').innerHTML=editing?`Deck <b class="${editing.deck.list.length>=DECK_MIN?'ready':''}">${editing.deck.list.length}${editing.deck.list.length<DECK_MIN?' / '+DECK_MIN:''}</b>`:'My decks';
}
const keywords=id=>{const c=by[id],t=[...(c.lines||[]),...(c.pl||[]),...(c.al||[])].join(' ');
  return Object.keys(WORDS).filter(w=>new RegExp(w==='Summon'?'\\bSummon (\\d|that|the rest)':`\\b${w}(ed)?\\b`).test(t)).map(w=>`${w}: ${WORDS[w]}`)};
function drawDetails(){
  const id=viewing,c=by[id],my='active' in c,ink=INK[c.school],one=schoolName(c.school);
  const parts=my?[[`Zenith passive &nbsp;·&nbsp; ${html(c.passive)}`,html(c.pl.join(' '))],[`Active &nbsp;·&nbsp; ${html(c.active)}`,html(c.al.join(' '))+'<br>'+html(c.target)+'.'],
    ['Played from hand',`A second copy casts ${html(c.active)}. It grants no passive and leaves your Zenith’s activation available.`]]
    :[['Effect',html(c.lines.join(' '))],['Target',html(c.target)+'.'],['Good to know',html(c.note)]];
  const long=(parts[0][1]+parts[1][1]+(my?'':parts[2][1])).length>(my?190:340),n=editing?times(editing.deck.list,id)+(editing.deck.chief===id):0,words=keywords(id);
  $('details').innerHTML=`<button class="round shut phoneshut" data-shut aria-label="Close">${icon('close')}</button><button class="at bigcard" data-zoom="${id}" data-card="${id}" ${box(155,171,580,802)}><span class="face">${face(id)}</span></button>
   <b class="at set" ${box(155,826,580,874)}>Harbor Tales</b>${rule(188,847,70,'setrule')}${rule(478,847,70,'setrule')}<b class="at own" ${box(155,872,580,906)}>${owned(id)} owned${editing?` &nbsp;·&nbsp; ${n} in deck`:''}</b>
   <b class="at kind" style="color:${ink};--l:742;--t:108;--w:495;--h:40">${icon(c.school)}<span>${schoolName(c.school).toUpperCase()}&nbsp;&nbsp; / &nbsp;&nbsp;${my?'MYTHIC ':''}${c.type.toUpperCase()}</span></b>
   <h3 class="at" ${box(742,164,1232,238)}>${html(c.name)}</h3>${rule(742,252,478)}
   <div class="at parts${long?' long':''}" ${box(742,276,1222,761)}>${parts.map(p=>`<h4 style="color:${ink}">${p[0]}</h4><p>${p[1]}</p>`).join('')}${words.length?`<div class="tallwords">${words.map(w=>`<p>${w}</p>`).join('')}</div>`:''}</div>${rule(742,767,478)}
   <b class="at cost" style="color:${ink};--l:742;--t:780;--w:490;--h:32">You pay ${cost(id)} mana &nbsp;·&nbsp; ${one} mages ${c.fee}, others ${c.base}</b>
   <b class="at limit" ${box(742,812,1122,844)}>${limit(id)} copies max${my?', Zenith included':''}.</b>
   ${editing?`<div class="at pair" ${box(742,856,1220,910)}><button class="teal" id="addThis"${addError(id)?' disabled':''}>Add to deck</button>${my?`<button class="teal" id="makeZenith"${addError(id,true)?' disabled':''}>Make Zenith</button>`:''}</div>`:''}`;
}

// ---- doing ----
const inspect=id=>{const from=document.activeElement;viewing=id;refresh();if(phone()){$('details').scrollTop=0;if(id){opener=from;$('details').querySelector('[data-shut]').focus({preventScroll:true})}else opener?.focus?.({preventScroll:true})}};
let opener=null;
const zoom=id=>{$('zoom').innerHTML=`<span class="face">${face(id)}</span>`;$('zoom').hidden=false;$('zoom').focus();$('zoom').classList.remove('up');if(TOUCH)setTimeout(()=>$('zoom').classList.add('up'),350)}; // no pointer to lift the text with
function chooseZenith(on){choosing=on;viewing='';q=fresh();if(on)q.rarity='Mythic';tab=on?'cards':'deck';firstPage()}
function pick(id){if(!editing)inspect(id);else if(choosing)appoint(id);else add(id)}
const dialogs=()=>[$('filterBox'),$('schoolBox'),$('askBox')],dialogOpen=()=>!$('shade').hidden;
function closeDialogs(){$('shade').hidden=true;for(const d of dialogs())d.hidden=true;$('zoom').hidden=true}
function closeEditor(){const m=leaveEditor();choosing=false;viewing='';resetView();if(m)notify(m)}
function back(){
  if(!$('zoom').hidden)$('zoom').hidden=true;else if(dialogOpen())closeDialogs();else if(viewing)inspect('');else if(choosing)chooseZenith(false);
  else if(q.text&&document.activeElement===$('cardSearch')){q.text='';firstPage()}else if(editing)closeEditor();else location.hash='builder';
}
const turn=n=>{if(!viewing){page+=n;refresh()}};
let quiet;function notify(t,good){const n=$('notice');n.textContent=(good?'✓\u2003':'')+t;n.hidden=false;$('hintRight').hidden=true;clearTimeout(quiet);quiet=setTimeout(()=>{n.hidden=true;$('hintRight').hidden=false},3200)}
function openBox(b,s){b.innerHTML=s;for(const d of dialogs())d.hidden=d!==b;$('shade').hidden=false;b.querySelector('button')?.focus()}
let trial;
const kinds=f=>[...new Set(CARDS.map(c=>c[f]))];
const groups=()=>phone()?[...GROUPS,['MANA','mana','',[-1,...new Set(CARDS.map(c=>cost(c.id)))].sort((a,b)=>a-b)],['ORDER','sort','',SORTS]]:GROUPS;
const GROUPS=[['TYPE','type','All types',kinds('type')],['RARITY','rarity','Any rarity',kinds('rarity')],['OWNERSHIP','ownership','All cards',['Owned','Missing']]];
function drawFilters(){
  const n=run(trial).length;
  openBox($('filterBox'),`<header>${icon('',GOLD_)}<h3>Collection Filters</h3><button class="round shut" data-key="x" data-close aria-label="Close">${icon('close')}</button></header><i class="rule"></i>${groups().map(([t,f,all,vals])=>`<b class="caps">${t}</b><div class="chips">${(all?['',...vals]:vals).map(v=>`<button class="chip${f==='mana'?' small':''}" data-f="${f}" data-v="${v}" aria-pressed="${trial[f]===v}">${v===-1?'All':v===''?all:v}</button>`).join('')}</div>`).join('')}<footer><button class="quiet" id="resetFilters">Reset filters</button><button class="red" id="applyFilters"${n?'':' disabled'}>${n?`Show ${n} Card${n===1?'':'s'}`:'No matches'}</button></footer>`);
}
// Which mage the player is: their school sets the prices, and both decide the Zeniths they may use.
let wish;
function drawSchools(){
  const chips=(f,list)=>`<div class="chips schools">${list.map(s=>`<button class="chip" data-w="${f}" data-v="${s}" aria-pressed="${wish[f]===s}">${icon(s)}<span>${schoolName(s)}</span></button>`).join('')}</div>`,same=wish.cls===me.cls&&wish.second===me.second;
  openBox($('schoolBox'),`<header>${icon('',GOLD_)}<h3>Your School</h3><button class="round shut" data-close aria-label="Close">${icon('close')}</button></header><i class="rule"></i><b class="caps">YOUR SCHOOL</b>${chips('cls',SCHOOLS)}<small>Its cards cost you 1 mana less.</small><b class="caps">SECOND SCHOOL</b>${chips('second',SCHOOLS.filter(s=>s!==wish.cls))}<small>Your Zenith can come from either school, or from Balance. Each school keeps its own decks while the page is open.</small><footer><span></span><button class="red" id="becomeThis">${same?'Keep':'Play as'} ${wish.cls}</button></footer>`);
}
function askDelete(){
  const e=entries().find(x=>keyOf(x)===chosen),d=e.draft?e.draft.deck:e.deck;
  openBox($('askBox'),`<header>${icon('',GOLD_)}<h3>${e.draft?'Discard':'Delete'} “${html(d.name)}”?</h3></header><i class="rule"></i><p>${e.draft?e.index>=0?'The saved deck underneath is kept.':'This draft has not been saved as a deck.':'This removes the deck. Your cards are kept.'}</p><footer><button class="teal" data-close>Keep It</button><button class="red" id="yes">${e.draft?'Discard':'Delete'}</button></footer>`);
  $('yes').onclick=()=>{const b=book();if(e.draft)dropDraft(e.draft.id);else{b.decks.splice(e.index,1);if(b.selected>e.index)b.selected--}closeDialogs();chosen=null;refresh();notify(`${d.name} ${e.draft?'discarded':'deleted'}`,true)};
}
root.addEventListener('click',e=>{
  if(held){held=false;return}
  const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.slot)pick(d.card);else if('school' in d){q.school=d.school;firstPage()}else if(d.mana){q.mana=+d.mana;firstPage()}
  else if(d.deck){chosen=d.deck;drawDecks()}else if(d.edit)edit(d.edit);else if(d.look)inspect(d.look);
  else if(d.plus)add(d.plus);else if(d.minus)remove(d.minus);else if(d.zoom)zoom(d.zoom);
  else if(d.f){trial[d.f]=d.f==='mana'?+d.v:d.v;const y=$('filterBox').scrollTop;drawFilters();$('filterBox').scrollTop=y;$('filterBox').querySelector(`[data-f="${d.f}"][data-v="${d.v}"]`).focus({preventScroll:true})}
  else if(d.tab)goTab(d.tab);else if('shut' in d)inspect('');else if(d.appoint)appoint(d.appoint);
  else if('schoolPick' in d){wish={...me};drawSchools()}
  else if(d.w){if(d.w==='cls'&&d.v===wish.second)wish.second=wish.cls;wish[d.w]=d.v;const y=$('schoolBox').scrollTop;drawSchools();$('schoolBox').scrollTop=y;$('schoolBox').querySelector(`[data-w="${d.w}"][data-v="${d.v}"]`).focus({preventScroll:true})}
  else if('close' in d)closeDialogs();
  else ({prev:()=>turn(-1),next:()=>turn(1),filters:()=>{trial={...q};drawFilters()},newOnly:()=>{q.newest=!q.newest;firstPage()},clearAll:()=>resetView(),resetFilters:()=>{Object.assign(trial,{type:'',rarity:'',ownership:'',...(phone()?{mana:-1,sort:'Featured'}:{})});drawFilters()},
    applyFilters:()=>{q=trial;closeDialogs();firstPage()},newDeck:()=>{editing=newDraft(null,{name:freeName('New deck'),chief:chiefOf(me.cls),list:[]});opened=JSON.stringify(editing.deck);tab='cards';resetView();toTop()},
    becomeThis:()=>{if(wish.cls===me.cls&&wish.second===me.second)closeDialogs();else become(wish.cls,wish.second)},equip:()=>{const x=entries().find(x=>keyOf(x)===chosen);if(x.index<0||validate(x.deck))return notify(validate(x.deck)||'Finish this draft before equipping it.');book().selected=x.index;refresh();notify(x.deck.name+' equipped',true)},
    delete:askDelete,back:()=>choosing||viewing?back():closeEditor(),rename:()=>{$('deckName').focus();$('deckName').select()},zenith:()=>chooseZenith(!choosing),saveDeck:save,
    addThis:()=>add(viewing),makeZenith:()=>appoint(viewing),hint:()=>{if(viewing||choosing)back()},closeBook:()=>{if(editing){const m=leaveEditor();viewing='';choosing=false;resetView();if(m)notify(m)}closeDialogs();location.hash='builder'},
    zoom:()=>$('zoom').hidden=true})[t.id]?.();
});
function edit(k){openDeck(entries().find(x=>keyOf(x)===k));tab='deck';resetView()}
root.addEventListener('dblclick',e=>{const t=e.target.closest('[data-deck]');if(t)edit(t.dataset.deck)});
$('cardSearch').oninput=e=>{q.text=e.target.value;firstPage()};$('sort').onchange=e=>{q.sort=e.target.value;firstPage()};
$('deckName').oninput=e=>{editing.deck.name=e.target.value;drawStatus()};
$('deckName').onkeydown=$('cardSearch').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};

// Hold a card, by mouse or finger, or right-click it, for its details.
let press=0,held=false,from=[0,0];
root.addEventListener('pointerdown',e=>{held=false;clearTimeout(press);const c=e.target.closest('.slot,.line .open,.zenith');if(!c||e.button||phone())return;from=[e.clientX,e.clientY];
  const id=(c.closest('[data-card]')||c).dataset.card;press=setTimeout(()=>{held=true;inspect(id);setTimeout(()=>held=false,900)},420)});
root.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-from[0],e.clientY-from[1])>8)clearTimeout(press)});
for(const n of ['pointerup','pointercancel'])addEventListener(n,()=>clearTimeout(press));
root.addEventListener('contextmenu',e=>{if(e.target.closest('input,select'))return;e.preventDefault();if(held||e.pointerType==='touch')return;const c=e.target.closest('[data-card]');
  if(c&&c.dataset.card&&!c.dataset.zoom&&!dialogOpen()&&$('zoom').hidden)inspect(c.dataset.card);else if(c?.dataset.zoom)zoom(c.dataset.zoom);else back()});

// Hold Alt over any card to see it large, away from the pointer.
let mouse=null,alt=false;
function peek(){
  const c=alt&&mouse&&!root.hidden&&!dialogOpen()&&$('zoom').hidden?document.elementFromPoint(...mouse)?.closest('#decks [data-card]'):null,id=c?.dataset.card||'';
  const p=$('bigCard'),w=$('words');p.hidden=!id;const list=id?keywords(id):[];w.hidden=!list.length;if(!id)return;
  if(p.dataset.id!==id+cost(id)){p.dataset.id=id+cost(id);p.innerHTML=face(id)}
  const r=stage.getBoundingClientRect(),right=(mouse[0]-r.left)/r.width<.5,x=right?1010:242;
  p.style.left=x+'px';w.style.left=(right?x+676:10)+'px';w.innerHTML=list.map(t=>`<p>${t}</p>`).join('');
}
addEventListener('mousemove',e=>{mouse=[e.clientX,e.clientY];if(alt!==e.altKey||alt){alt=e.altKey;peek()}});
addEventListener('blur',()=>{alt=false;peek()});
let wheel=0;$('bookStage').addEventListener('wheel',e=>{ // the wheel turns pages, as in the game
  if(phone()||e.target.closest('.scroll')||e.ctrlKey||dialogOpen())return;e.preventDefault();
  if(Date.now()-wheel<160||Math.abs(e.deltaY)<4)return;wheel=Date.now();turn(e.deltaY>0?1:-1)},{passive:false});
addEventListener('keyup',e=>{if(e.key==='Alt'){alt=false;peek()}});
addEventListener('keydown',e=>{
  if(root.hidden||document.querySelector('dialog[open]'))return;
  if(e.key==='Alt'){alt=true;peek();e.preventDefault();return}
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const at=document.activeElement,typing=at?.matches('input,select');
  if(e.key==='Escape'){if(typing&&!q.text)at.blur();else back()}
  else if(typing)return;
  else if(!$('zoom').hidden||dialogOpen())return;
  else if(e.key==='PageUp')turn(-1);else if(e.key==='PageDown')turn(1);
  else if(e.key==='/'&&!viewing)$('cardSearch').focus();
  else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!at?.closest('#decks .scroll'))turn(e.key==='ArrowLeft'?-1:1);
  else return;
  e.preventDefault();
});

// ---- class ----
function drawPlayer(){$('playAs').innerHTML=`${icon(me.cls,tint(me.cls))}<b>${schoolName(me.cls)} mage</b><span>Second school: ${schoolName(me.second)}</span>`}
function become(cls,second){
  const m=editing?leaveEditor():'';if(second===cls)second=me.cls;me={cls,second};
  try{localStorage.setItem('bellwake-player',JSON.stringify(me))}catch{}
  const b=book();b.decks=b.decks.map(d=>mend(d)||d);for(const d of b.drafts)d.deck=mend(d.deck)||d.deck;
  closeDialogs();chosen=null;choosing=false;viewing='';drawPlayer();resetView();notify(m||`You are now a ${schoolName(cls)} mage`,!m);
}

// ---- size ----
function fit(){
  if(root.hidden)return;const was=phone(),t=root.querySelector('.table'),w=t.clientWidth,h=innerHeight-t.getBoundingClientRect().top-scrollY,s=Math.min(w/1920,h/1080),tall=w<900||s<.42;
  stage.classList.toggle('tall',tall);t.classList.toggle('flat',tall);
  t.style.height=tall?'':Math.max(h,1080*s)+'px';stage.style.transform=tall?'':`translate(${(w-1920*s)/2}px,${Math.max(0,(h-1080*s)/2)}px) scale(${s})`;root.classList.toggle('phone',tall);$('cardSearch').placeholder=w<700?'Search cards':'Search cards and effects';if(was!==tall)refresh();
}
addEventListener('resize',fit);
let shown=false;
window.DeckBook={
  show(on){root.hidden=!on;if(!on){document.documentElement.classList.remove('sheet-open');return}if(!shown){shown=true;drawPlayer();refresh()}else if(viewing)refresh();fit()},
  state:()=>({me,books,serial,editing,opened}),
  restore(d){if(!SCHOOLS.includes(d?.me?.cls)||!d.books)return;({me,books,serial,editing,opened}=d);if(shown){drawPlayer();resetView()}},
  // for checks
  test:{addError,validate:()=>validate(editing.deck),entries,cost,run,fresh,get deck(){return editing?.deck},get me(){return me}}
};
})();

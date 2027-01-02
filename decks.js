// The collection and deck builder, as in the game (City/Combat/DeckBook).
// Positions are the game's own, on a page of 1920 x 1080. Decks last while the page is open.
(()=>{
const SCHOOLS=['Ember','Tides','Lightning','Blood','Void','Briar','Balance'],SORTS=['Featured','Name','Mana','School'];
const FEATURED=['Ember-chief','Tides-guard','Undertow','Blood-chief','Void-guard','Briar-chief','PrismaticShift','StaticCharge'];
const INK={Ember:'#8f3216',Tides:'#0b4e5e',Lightning:'#694406',Blood:'#82152b',Void:'#542c7d',Briar:'#29501d',Balance:'#684222'};
const FOCUS={HighTide:.42};
// New shows the batch with the highest number.
const NEWEST=Math.max(...CARDS.map(c=>c.batch)),DECK_MIN=12,MYTHICS=3,PER_PAGE=8;
const by=Object.fromEntries(CARDS.map(c=>[c.id,c])),mythic=id=>by[id].rarity==='Mythic',chiefOf=s=>s+'-chief';
const tint=s=>CARDS.find(c=>c.school===s).tag;
const html=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const times=(list,id)=>list.filter(x=>x===id).length,copy=o=>JSON.parse(JSON.stringify(o)),low=s=>s.trim().toLowerCase();
const root=document.getElementById('decks'),TOUCH=matchMedia('(hover:none)').matches;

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
  if(!e)return {ok:true,text:equippedOpen()&&!dirty()?'In use':'Ready to use'};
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
  editing=null;chosen=null;choosing=false;viewing='';tab='deck';resetView();notify(`${d.name} saved and in use`,true);
}
function deleteError(e){
  if(e.draft)return '';
  if(e.equipped)return 'Use another deck before deleting this one.';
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
const box=(l,t,r,b,more='')=>`style="--l:${l};--t:${t};--w:${r-l};--h:${b-t}${more}"`;
const icon=(name,color)=>`<i class="icon" style="--i:url(art/${name||'emblem'}.svg)${color?`;color:${color}`:''}"></i>`;
const sign=name=>`<i class="sign-pic" style="--i:url(art/decks/${name}.webp)"></i>`;
const frame=(d,open='')=>`--b:url(art/decks/${open}${by[d.chief].school}.webp)`;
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
const slot=i=>`<button class="slot" data-slot="${i}"></button>`,TABS=['',...SCHOOLS];
const cloth=s=>`--shut:url(art/tabs/${s||'All'}.webp);--open:url(art/tabs/open_${s||'All'}.webp);--c:${INK[s]||'#2a1911'}`;
const tabOf=(s,i)=>`<button class="tab" data-school="${s}" style="top:${81+88*i}px;${cloth(s)}"><span>${schoolName(s)||'All'}</span></button>`;
const ribbon=s=>`<button class="ribbon" data-school="${s}" aria-label="${schoolName(s)||'All schools'}" title="${schoolName(s)||'All schools'}" style="${cloth(s)}">${s?icon(s):icon('cards')}</button>`;
const option=(s,now)=>`<option${s===now?' selected':''}>${s}</option>`;

root.innerHTML=`
<div class="player"><span id="playAs"></span><button class="teal" id="mySchool" data-school-pick>Change school</button></div>
<div class="table"><div class="spread" id="bookStage">
 <i class="wood"></i><i class="wood l"></i><i class="wood r"></i><i class="wood u"></i><i class="wood d"></i><i class="cover"></i>
 ${TABS.map(tabOf).join('')}
 <div class="pages">
  <i class="at cloth top1" ${box(85,67,635,127)}></i><div class="at heading" id="heading" ${box(108,64,612,130)}><h2 id="bookTitle"></h2><span id="bookSub"></span></div>
  <button class="at word" id="pageBack" ${box(84,72,384,120)}></button>
  <div class="grid" id="grid"><div class="top">
   <label class="at search" ${box(722,73,984,121)}>${icon('search')}<input id="cardSearch" type="search" maxlength="60" placeholder="Search" aria-label="Search cards and effects" autocomplete="off" enterkeyhint="search"></label>
   <button class="at honey" id="filters" ${box(996,73,1132,121)}></button><button class="at honey" id="newOnly" title="Show only the newest cards" ${box(1140,73,1260,121)}>Newest</button>
   <div class="ribbons">${TABS.map(ribbon).join('')}</div></div>
   <div class="phonecards" id="phoneCards"></div>
   <div class="cards"><div class="at" ${box(93,137,628,885)}>${[0,1,2,3].map(slot).join('')}</div><div class="at" ${box(722,137,1257,885)}>${[4,5,6,7].map(slot).join('')}</div></div>
   <div class="at empty" id="empty" ${box(140,400,580,620)} hidden><h3>No cards match</h3><button class="word" id="clearAll">Clear search and filters</button></div>
   <button class="at honey hintrow" id="hint" ${box(88,895,412,935)}></button><span class="at hintrow right" id="hintRight" ${box(722,897,1256,937)}>${TOUCH?'Hold a card for details':'Hold Alt for a big view, right-click for details'}</span>
   <i class="at cloth brown" ${box(85,955,635,1013)}></i><div class="at manas" ${box(106,958,622,1010)}>Mana<span id="manas"></span></div>
   <div class="pager"><i class="at cloth" ${box(716,960,978,1008)}></i><i class="at cloth" ${box(1016,960,1260,1008)}></i><button class="at word" id="prev" aria-label="Page back" ${box(722,961,768,1007)}>${icon('prev')}</button><span class="at" id="pageNo" ${box(762,958,928,1010)}></span><button class="at word" id="next" aria-label="Next page" ${box(926,961,972,1007)}>${icon('next')}</button>
   <label class="at sortlabel" for="sort" ${box(1014,958,1094,1010)}>Sort</label><select class="at" id="sort" aria-label="Order of the cards" ${box(1100,961,1252,1007)}>${SORTS.map(s=>option(s)).join('')}</select></div>
  </div>
 </div>
 <div class="details" id="details" role="region" aria-label="Card details" hidden></div>
 <div id="leaf" aria-hidden="true"></div>
 <aside id="side"><div class="list" id="deckList">
   <h2 class="at" ${box(1478,32,1798,92)}>My decks</h2>
   <div class="at hold" ${box(1478,112,1912,970)}><div class="scroll tiles" id="tiles"></div><button id="newDeck">${sign('add')}New deck</button></div>
   <button class="at red" id="equip" ${box(1478,980,1890,1054)}></button></div>
  <div class="editor" id="editor" hidden>
   <button class="at plink" id="back" title="Back to my decks" ${box(1476,38,1712,86)}>${icon('prev')}My decks</button>
   <input class="at name" id="deckName" maxlength="32" aria-label="Deck name" autocomplete="off" ${box(1478,94,1840,152)}>
   <button class="at sign" id="rename" aria-label="Rename" title="Rename" ${box(1844,101,1890,147)}>${sign('edit')}</button>
   <button class="at zenith" id="zenith" title="Choose another Zenith" ${box(1478,164,1890,285)}></button>
   <span class="at head" ${box(1478,298,1718,342)}>Draw pile</span><span class="at count" id="pileCount" ${box(1678,298,1890,342)}></span>
   <div class="at scroll pile" id="pile" ${box(1478,346,1912,832)}></div><p class="at soft hint" id="pileHint" ${box(1508,500,1860,610)}>Select cards in the book to fill your draw pile.</p>
   <i class="at line-d" ${box(1478,844,1890,845.5)}></i><span class="at soft" ${box(1478,852,1718,892)}>Mythics</span><b class="at mythics" id="mythics" ${box(1678,852,1890,892)}></b>
   <span class="at status" id="status" role="status" ${box(1478,894,1890,970)}></span><button class="at red" id="saveDeck" ${box(1478,980,1890,1054)}></button></div></aside>
 <button class="at plink" id="closeBook" title="Close the book" ${box(1796,38,1890,86)}>Esc${icon('cross')}</button>
 <div class="at badge notice" id="notice" role="status" ${box(375,890,975,948)} hidden></div>
 <div class="peek" id="bigCard" hidden></div><div class="wordbox" id="words" hidden></div>
 <div class="shade" id="shade" hidden><div class="panel" id="filterBox" role="dialog" aria-label="Filters" hidden></div><div class="panel" id="schoolBox" role="dialog" aria-label="Choose your school" hidden></div><div class="panel small" id="askBox" role="dialog" aria-label="Are you sure?" hidden></div></div>
 <button class="zoom" id="zoom" aria-label="Close the big card" hidden></button>
</div></div>
<nav class="phonebar" id="phonebar" aria-label="Cards or deck"><button data-tab="cards">${icon('cards')}<span>Cards</span></button><button data-tab="deck">${icon('')}<span id="deckTab"></span></button></nav>`;
const $=i=>document.getElementById(i),stage=$('bookStage'),slots=[...root.querySelectorAll('.slot')];

// Lists are drawn again after a click, and the keyboard stays where it was.
function fill(el,s){
  const had=el.contains(document.activeElement)?document.activeElement.dataset.key:null,top=el.scrollTop;
  el.innerHTML=s;el.scrollTop=top;if(had)el.querySelector(`[data-key="${CSS.escape(had)}"]:not(:disabled)`)?.focus({preventScroll:true});
}
function refresh(){
  const found=run(q),pages=Math.max(1,Math.ceil(found.length/PER_PAGE));page=Math.min(Math.max(0,page),pages-1);
  const inBook=!!viewing&&!phone(),mage=!!editing&&!choosing;
  $('details').hidden=!viewing;$('grid').hidden=$('heading').hidden=inBook;$('pageBack').hidden=!inBook;stage.classList.toggle('onDeck',tab==='deck');document.documentElement.classList.toggle('sheet-open',!!viewing&&phone()&&!root.hidden);backStep();
  $('bookTitle').textContent=choosing?'Zeniths':schoolName(q.school)||'All cards';
  $('bookSub').innerHTML=mage?`<button data-school-pick title="Change school" style="color:${INK[me.cls]}">${icon(me.cls)}<span>${schoolName(me.cls)} mage</span></button>`:found.length===1?'1 card':found.length+' cards';
  for(const b of root.querySelectorAll('[data-school]'))b.setAttribute('aria-pressed',String(b.dataset.school===q.school));
  if(viewing)drawDetails();if(!inBook)drawGrid(found,pages);
  $('deckList').hidden=!!editing;$('editor').hidden=!editing;
  if(editing)drawEditor();else drawDecks();
  const may=zenithSchools().map(schoolName);
  $('pageBack').innerHTML=icon('prev')+(choosing?'Back to the Zeniths':'Back to the cards');
  $('hint').innerHTML=icon(choosing?'prev':editing?'plus':'search')+`<span>${choosing?`Select a Mythic: ${may.slice(0,-1).join(', ')} or ${may.at(-1)}`:editing?'Select a card to add it':'Select a card to read about it'}</span>`;$('hint').disabled=!choosing;
  drawBar();
}
function drawGrid(found,pages){
  if(phone())drawPhone(found);else slots.forEach((b,i)=>{
    const c=found[page*PER_PAGE+i];b.hidden=!c;if(!c){b.dataset.card='';return}
    const why=editing?addError(c.id,choosing):'',n=editing?times(editing.deck.list,c.id)+(editing.deck.chief===c.id):0,want=c.id+cost(c.id);
    if(b.dataset.face!==want){b.dataset.face=want;b.innerHTML=`<span class="face">${face(c.id)}</span><b class="badge copies"></b><i class="badge add">${icon('plus')}</i>`}
    b.dataset.card=c.id;b.setAttribute('aria-label',`${c.name}, ${cost(c.id)} mana${n?`, ${n} in deck`:''}`);
    b.classList.toggle('dim',!!why&&!n);b.classList.toggle('can',!!editing&&!why);
    b.querySelector('.copies').textContent=n?'×'+n:'';b.querySelector('.copies').hidden=!n;
  });
  if(!phone())for(const c of found.slice((page+1)*PER_PAGE,(page+2)*PER_PAGE))for(const f of pictures(c))new Image().src=`faces/${f}.webp`;
  $('empty').hidden=!!found.length;$('pageNo').textContent=`Page ${page+1} of ${pages}`;$('prev').disabled=!page;$('next').disabled=page>=pages-1;
  const n=filterCount(q);$('filters').innerHTML=`<span>Filters${n?'&nbsp; '+n:''}</span>`+icon('down');$('filters').setAttribute('aria-label',n?`Filters, ${n} on`:'Filters');$('newOnly').setAttribute('aria-pressed',String(q.newest));
  if($('cardSearch').value!==q.text)$('cardSearch').value=q.text;$('sort').value=q.sort;
  const costs=[...new Set(CARDS.map(c=>cost(c.id)))].sort((a,b)=>a-b);
  fill($('manas'),[-1,...costs].map(v=>`<button class="word mana" data-key="m${v}" data-mana="${v}" aria-pressed="${v===q.mana}" aria-label="${v<0?'All costs':v+' mana'}">${v<0?'All':v}</button>`).join(''));
}
// Each card keeps its place on the page while its numbers change, so nothing jumps or loads twice.
const tiles={};
function drawPhone(found){
  for(const c of found){
    const id=c.id,e=tiles[id]??=Object.assign(document.createElement('div'),{className:'ptile'}),n=editing?times(editing.deck.list,id):0,zen=!!editing&&editing.deck.chief===id;
    const mode=choosing?'z':editing?'e':'',look=cost(id)+mode;
    if(e.dataset.look0!==look){e.dataset.look0=look;const name=html(c.name);
      e.innerHTML=`<button class="look" data-look="${id}" aria-label="${name}, ${cost(id)} mana. See details"><span class="face">${face(id,true)}</span></button><b class="badge zmark">Zenith</b>${mode==='z'?`<button class="chip" data-appoint="${id}">Choose</button>`:mode?`<div class="framed step"><button data-minus="${id}" aria-label="Remove a copy of ${name}">${icon('minus')}</button><b></b><button data-plus="${id}" aria-label="Add a copy of ${name}">${icon('plus')}</button></div>`:''}`}
    const why=editing?addError(id,choosing):'';
    e.querySelector('.zmark').hidden=!zen;e.classList.toggle('dim',!!why&&!n&&!zen);e.classList.toggle('in',n>0);
    if(mode==='z')e.querySelector('.chip').disabled=!!why;
    if(mode==='e'){e.querySelector('.step b').textContent=n;e.querySelector('[data-minus]').disabled=!n;e.querySelector('[data-plus]').setAttribute('aria-disabled',String(!!why))}
  }
  const want=found.map(c=>tiles[c.id]),box=$('phoneCards');
  if(want.length!==box.children.length||want.some((e,i)=>box.children[i]!==e))box.replaceChildren(...want);
}
// Makes a name smaller until it fits, but not below least, the same as fit() in the game's theme.gd.
const pen=document.createElement('canvas').getContext('2d');
const pxFor=(text,px,width,least)=>{for(;px>least;px--){pen.font=`400 ${px}px Belfry,Vellum,Georgia,serif`;if(pen.measureText(text).width<=width)break}return px};
const fitName=()=>{$('deckName').style.fontSize=pxFor($('deckName').value,36,($('deckName').clientWidth||362)-8,phone()?17:24)+'px'};
function drawDecks(){
  const list=entries();if(!list.some(e=>keyOf(e)===chosen))chosen=keyOf(list.find(e=>e.equipped)||list[0]);
  const now=list.find(e=>keyOf(e)===chosen),room=($('tiles').clientWidth&&Math.min(412,$('tiles').clientWidth)||412)-50;
  fill($('tiles'),list.map(e=>{
    const d=e.draft?e.draft.deck:e.deck,k=keyOf(e),open=k===chosen,n=d.list.length,size=`${n} card${n===1?'':'s'}`,why=open&&deleteError(e);
    const state=e.equipped?e.draft?'In use, with a draft':'In use':e.draft?'Draft, '+size.toLowerCase():size;
    return `<div class="deck${open?' chosen':''}" style="${frame(d,open?'open_':'')}">${strip(d.chief,401,110,'wide')}<button class="pickdeck" data-key="${k}" data-deck="${k}" aria-pressed="${open}"><strong style="font-size:${pxFor(d.name,29,room,20)}px">${html(d.name)}</strong><span>${html(by[d.chief].name)}</span><small${e.equipped?' class="used"':''}>${e.equipped?icon('check'):''}${state}</small></button>${open?`<div class="acts"><button class="plink" data-key="e${k}" data-edit="${k}">${sign('edit')}Edit</button><button class="plink" data-key="x${k}" id="delete"${why?` disabled title="${html(why)}"`:''}>${sign('delete')}${e.draft?'Discard':'Delete'}</button></div>`:''}</div>`}).join(''));
  $('equip').textContent=now.equipped?'In use':'Use this deck';$('equip').disabled=now.equipped||now.index<0;
}
function drawEditor(){
  const d=editing.deck,ids=[...new Set(d.list)].sort((a,b)=>{const x=by[a],y=by[b];
    if(x.school!==y.school)return x.school===me.cls?-1:y.school===me.cls?1:x.school<y.school?-1:1;return cost(a)-cost(b)||(x.name<y.name?-1:1)});
  if($('deckName').value!==d.name)$('deckName').value=d.name;fitName();
  $('zenith').innerHTML=strip(d.chief,401,110,'wide')+`<span>Zenith<strong>${html(by[d.chief].name)}</strong></span>${icon('next')}`;$('zenith').style.setProperty('--b',`url(art/decks/${by[d.chief].school}.webp)`);$('zenith').setAttribute('aria-pressed',String(choosing));$('zenith').dataset.card=d.chief;
  fill($('pile'),ids.map(id=>`<div class="line" data-card="${id}">${strip(id,410,52,'thin')}<button class="open" data-key="o${id}" data-look="${id}" title="${html(by[id].name)}"><b>${cost(id)}</b><strong>${html(by[id].name)}</strong></button><button class="sign" data-key="-${id}" data-minus="${id}" aria-label="Remove a copy of ${html(by[id].name)}">${icon('minus')}</button><b class="n">${times(d.list,id)}</b><button class="sign" data-key="+${id}" data-plus="${id}" aria-label="Add a copy of ${html(by[id].name)}"${addError(id)?' disabled':''}>${icon('plus')}</button></div>`).join(''));
  $('pileHint').hidden=!!ids.length;
  const full=d.list.length>=DECK_MIN,m=pileMythics(d.list);
  $('pileCount').textContent=full?d.list.length+' cards':`${d.list.length} / ${DECK_MIN}`;$('pileCount').classList.toggle('ready',full);
  $('mythics').textContent=`${m} / ${MYTHICS}`;drawStatus();
}
function drawStatus(){
  const s=status(),current=equippedOpen()&&!dirty();$('status').textContent=s.text;$('status').classList.toggle('ready',s.ok);
  $('saveDeck').textContent=s.ok?current?'In use':'Save and use':'Save draft';$('saveDeck').disabled=s.ok&&current;$('status').hidden=s.text===$('saveDeck').textContent;drawBar();
}
function drawBar(){
  for(const b of root.querySelectorAll('[data-tab]'))b.toggleAttribute('aria-current',b.dataset.tab===tab);
  $('deckTab').innerHTML=editing?`Deck <b class="${editing.deck.list.length>=DECK_MIN?'ready':''}">${editing.deck.list.length}${editing.deck.list.length<DECK_MIN?' / '+DECK_MIN:''}</b>`:'My decks';
}
// Small boxes beside a large card, as in the game (Parts/card_notes.gd): its type, and each keyword on it.
const notes=id=>{const c=by[id],t=[...(c.lines||[]),...(c.pl||[]),...(c.al||[])].join(' '),w=Object.keys(KEYWORDS).filter(w=>new RegExp(w==='Summon'?'\\bSummon (\\d|that|the rest)':`\\b${w}(e?d)?\\b`).test(t));
  return [[c.type+' card',TYPE_WORDS[c.type]],...(mythic(id)?[['Mythic',TYPE_WORDS.Mythic]]:[]),...w.map(w=>[w,KEYWORDS[w]])].map(([n,s])=>{const [first,...more]=s.split(/ (?=With )/);
    return `<div class="note"><b>${n}</b><p>${html(first)}</p>${more.map(m=>`<small>${html(m)}</small>`).join('')}</div>`}).join('')};
function drawDetails(){
  const id=viewing,c=by[id],my='active' in c,ink=INK[c.school],one=schoolName(c.school);
  const parts=my?[[`Zenith passive: ${html(c.passive)}`,html(c.pl.join(' '))],[`Active: ${html(c.active)}`,html(c.al.join(' '))+'<br>'+html(c.target)+'.'],
    ['Played from hand',`Does only the active, ${html(c.active)}. The passive needs this card as your Zenith, and playing a copy does not use up your Zenith.`]]
    :[['Effect',html(c.lines.join(' '))],['Target',html(c.target)+'.'],['Good to know',html(c.note)]];
  const n=editing?times(editing.deck.list,id)+(editing.deck.chief===id):0;
  $('details').innerHTML=`<button class="framed sign phoneshut" data-shut aria-label="Close">${icon('cross')}</button><button class="at bigcard" data-zoom="${id}" data-card="${id}" ${box(144,140,576,781.5)}><span class="face">${face(id)}</span></button>
   <span class="at set" ${box(92,806,628,846)}>Harbor Tales</span><span class="at own" ${box(92,846,628,880)}>${owned(id)} owned${editing?`, ${n} in this deck`:''}</span>
   <b class="at kind" ${box(722,80,1256,118,';color:'+ink)}>${icon(c.school)}School of ${one}, ${my?'Mythic ':''}${c.type}</b>
   <h3 class="at" ${box(722,124,1256,190)}>${html(c.name)}</h3><i class="at line-h" ${box(722,204,1256,205.5)}></i>
   <div class="at parts" ${box(722,226,1256,736)}>${parts.map(p=>`<h4 style="color:${ink}">${p[0]}</h4><p>${p[1]}</p>`).join('')}<div class="tallwords">${notes(id)}</div></div><i class="at line-h" ${box(722,744,1256,745.5)}></i>
   <b class="at cost" ${box(722,758,1256,794,';color:'+ink)}>You pay ${cost(id)} mana. ${one} mages pay ${c.fee}, others ${c.base}.</b>
   <span class="at limit" ${box(722,794,1256,828)}>${limit(id)} copies max${my?', Zenith included':''}.</span>
   ${editing?`<div class="at pair" ${box(722,862,1256,924)}><button class="red" id="addThis"${addError(id)?' disabled':''}>Add to deck</button>${my?`<button class="red" id="makeZenith"${addError(id,true)?' disabled':''}>Make Zenith</button>`:''}</div>`:''}`;
  // Only what would run off the page is set in a smaller hand.
  const page=$('details').querySelector('.parts');page.classList.toggle('long',page.scrollHeight>page.clientHeight+2);
}

// ---- the turning page (page_turn.gd) ----
// The book shows its new page at once; pictures of both pages bend over it in COLS strips, the old one in front, the new one behind.
const TURN=620,COLS=12,LAG=.34,SPINE=675,EDGE=623,still=matchMedia('(prefers-reduced-motion:reduce)');
let leaf=null;
function picture(right){ // one of the two open pages as it is now
  const d=document.createElement('div'),c=stage.querySelector('.pages').cloneNode(true);d.className='pic';
  for(const e of c.querySelectorAll('.at'))if((+e.style.getPropertyValue('--l')>SPINE)!==right)e.remove();
  c.querySelector('#cardSearch')?.setAttribute('value',q.text);for(const o of c.querySelectorAll('#sort option'))o.toggleAttribute('selected',o.textContent===$('sort').value);
  for(const e of c.querySelectorAll('button,input,select'))e.tabIndex=-1;
  d.append(c);return d;
}
function bit(pic,x,w,cls=''){ // the piece of a page from x on
  const d=document.createElement('div'),p=pic.cloneNode(true);d.className='bit '+cls;p.style.left=-x+'px';p.style.top='-48px';if(w)d.style.cssText=`left:${x-52}px;top:0;width:${w}px;height:982px`;
  d.append(p,Object.assign(document.createElement('i'),{className:'dusk'}));return d;
}
function stop(){if(leaf){cancelAnimationFrame(leaf.frame);leaf=null;$('leaf').replaceChildren()}}
function flip(way,act){
  const again=!!leaf;stop();
  if(!way||phone()||still.matches||document.hidden||!stage.animate)return act();
  const old=[picture(false),picture(true)];act();
  const now=[picture(false),picture(true)],front=way>0?old[1]:now[1],back=way>0?now[0]:old[0],w=EDGE/COLS;
  const under=Object.assign(document.createElement('div'),{className:'under'}),casts=[0,1].map(()=>Object.assign(document.createElement('i'),{className:'cast'}));
  under.append(way>0?bit(old[0],52,EDGE):bit(old[1],SPINE,EDGE),...casts);
  const segs=[];
  for(let i=0;i<COLS;i++){
    const s=document.createElement('div'),a=bit(front,SPINE+i*w),b=bit(back,SPINE-(i+1)*w,0,'back');s.className='seg';s.style.width=w+'px';
    s.style.left=i?w+'px':SPINE+'px';s.style.top=i?'0':'48px';s.append(a,b);segs.push({s,a:a.lastChild,b:b.lastChild});if(i)segs[i-1].s.append(s);
  }
  $('leaf').replaceChildren(under,segs[0].s);
  const me=leaf={way,time:0,edge:way>0?EDGE:-EDGE,pace:again?1.5:1,last:0};
  const draw=()=>{
    let before=0,x=0,z=0;
    segs.forEach(({s,a,b},i)=>{
      const part=Math.min(1,Math.max(0,me.time*(1+LAG)-LAG*(1-(i+.5)/COLS))),done=part*.3+.7*part*part*(3-2*part),angle=Math.PI*(way>0?done:1-done);
      s.style.transform=`rotateY(${before-angle}rad)`;before=angle;x+=Math.cos(angle)*w;z+=Math.sin(angle)*w;
      const bent=Math.max(0,Math.sin(angle))**.8;a.style.opacity=.16*bent;b.style.opacity=.42*bent;
    });
    me.edge=x*5200/(5200-z);
    // it darkens what it hangs over: beside its outer edge, and on the page that it leaves
    const up=Math.min(1,Math.max(0,z/EDGE)),side=me.edge>0?1:-1,dark=.42*Math.sqrt(up);
    [[EDGE+me.edge,side*(30+170*up),dark],[EDGE,-side*(60+260*up),dark*.9]].forEach(([at,wide,a],i)=>{
      casts[i].style.cssText=`left:${Math.min(at,at+wide)}px;width:${Math.abs(wide)}px;background:linear-gradient(${wide>0?90:270}deg,rgba(26,13,5,${a}),rgba(26,13,5,0))`});
  };
  const step=t=>{if(leaf!==me)return;if(me.last)me.time+=Math.min(50,t-me.last)*me.pace/TURN;me.last=t;if(me.time>=1)return stop();draw();me.frame=requestAnimationFrame(step)};
  me.draw=draw;draw();me.frame=requestAnimationFrame(step);
}
// True where the old page still lies over the card under the pointer.
function covered(){
  if(!leaf||!mouse)return false;const r=stage.getBoundingClientRect(),x=(mouse[0]-r.left)/r.width*1920-SPINE;
  return leaf.way>0?x<Math.max(leaf.edge,0):x>Math.min(leaf.edge,0);
}

// ---- doing ----
const inspect=id=>{const from=document.activeElement;viewing=id;refresh();if(phone()){$('details').scrollTop=0;if(id){opener=from;$('details').querySelector('[data-shut]').focus({preventScroll:true})}else opener?.focus?.({preventScroll:true})}};
let opener=null;
// On a phone an open card fills the screen, so Back closes it. It has a step of its own in the history while it is open.
let leaving=false;
function backStep(){
  const open=!!viewing&&phone()&&!root.hidden,step=!!history.state?.card;
  if(leaving||open===step)return;if(open)history.pushState({card:true},'');else{leaving=true;history.back()}
}
addEventListener('popstate',()=>{if(leaving){leaving=false;backStep()}else if(viewing&&phone()&&!history.state?.card)inspect('')});
const zoom=id=>{$('zoom').innerHTML=`<span class="face">${face(id)}</span>`;$('zoom').hidden=false;$('zoom').focus();$('zoom').classList.remove('up');if(TOUCH)setTimeout(()=>$('zoom').classList.add('up'),350)}; // no pointer to lift the text with
function chooseZenith(on){choosing=on;viewing='';q=fresh();if(on)q.rarity='Mythic';tab=on?'cards':'deck';firstPage()}
function pick(id){if(covered())return;if(!editing)inspect(id);else if(choosing)appoint(id);else add(id)}
const dialogs=()=>[$('filterBox'),$('schoolBox'),$('askBox')],dialogOpen=()=>!$('shade').hidden;
function closeDialogs(){$('shade').hidden=true;for(const d of dialogs())d.hidden=true;$('zoom').hidden=true}
function closeEditor(){const m=leaveEditor();choosing=false;viewing='';resetView();if(m)notify(m)}
function back(){
  if(!$('zoom').hidden)$('zoom').hidden=true;else if(dialogOpen())closeDialogs();else if(viewing)inspect('');else if(choosing)chooseZenith(false);
  else if(q.text&&document.activeElement===$('cardSearch')){q.text='';firstPage()}else if(editing)closeEditor();else location.hash='builder';
}
const turn=n=>{if(viewing)return;const last=Math.max(1,Math.ceil(run(q).length/PER_PAGE))-1,to=Math.min(Math.max(0,page+n),last);if(to!==page)flip(Math.sign(n),()=>{page=to;refresh()})};
// A tab further down lies further back in the book.
function openTab(s){const way=Math.sign(TABS.indexOf(s)-TABS.indexOf(q.school));const open=viewing;viewing='';flip(open?0:way,()=>{q.school=s;firstPage()})}
let quiet;function notify(t,good){const n=$('notice');n.textContent=t;n.classList.toggle('good',!!good);n.hidden=false;$('hint').hidden=$('hintRight').hidden=true;clearTimeout(quiet);quiet=setTimeout(()=>{n.hidden=true;$('hint').hidden=$('hintRight').hidden=false},3200)}
function openBox(b,s){b.innerHTML=s;for(const d of dialogs())d.hidden=d!==b;$('shade').hidden=false;b.querySelector('button')?.focus()}
let trial;
const kinds=f=>[...new Set(CARDS.map(c=>c[f]))];
const groups=()=>phone()?[...GROUPS,['Mana','mana','',[-1,...new Set(CARDS.map(c=>cost(c.id)))].sort((a,b)=>a-b)],['Order','sort','',SORTS]]:GROUPS;
const GROUPS=[['Type','type','All types',kinds('type')],['Rarity','rarity','Any rarity',kinds('rarity')],['Owned or missing','ownership','All cards',['Owned','Missing']]];
function drawFilters(){
  const n=run(trial).length;
  openBox($('filterBox'),`<header><h3>Filters</h3><button class="sign" data-key="x" data-close aria-label="Close">${icon('cross')}</button></header>${groups().map(([t,f,all,vals])=>`<div class="head">${t}</div><div class="chips">${(all?['',...vals]:vals).map(v=>`<button class="chip${f==='mana'?' small':''}" data-f="${f}" data-v="${v}" aria-pressed="${trial[f]===v}">${v===-1?'All':v===''?all:v}</button>`).join('')}</div>`).join('')}<footer><button class="plink" id="resetFilters">Reset</button><button class="red" id="applyFilters"${n?'':' disabled'}>${n?`Show ${n} card${n===1?'':'s'}`:'No matches'}</button></footer>`);
}
// Which mage the player is: their school sets the prices, and both decide the Zeniths they may use.
let wish;
function drawSchools(){
  const chips=(f,list)=>`<div class="chips schools">${list.map(s=>`<button class="chip" data-w="${f}" data-v="${s}" aria-pressed="${wish[f]===s}">${icon(s)}<span>${schoolName(s)}</span></button>`).join('')}</div>`,same=wish.cls===me.cls&&wish.second===me.second;
  openBox($('schoolBox'),`<header><h3>Who are you?</h3><button class="sign" data-close aria-label="Close">${icon('cross')}</button></header><div class="head">Your school</div>${chips('cls',SCHOOLS)}<small>Its cards cost you 1 mana less.</small><div class="head">Second school</div>${chips('second',SCHOOLS.filter(s=>s!==wish.cls))}<small>Your Zenith can come from either school, or from Balance. Each school keeps its own decks while the page is open.</small><footer><span></span><button class="red" id="becomeThis">${same?'Keep':'Play as'} ${schoolName(wish.cls)}</button></footer>`);
}
function askDelete(){
  const e=entries().find(x=>keyOf(x)===chosen),d=e.draft?e.draft.deck:e.deck;
  openBox($('askBox'),`<header><h3>${e.draft?'Discard':'Delete'} “${html(d.name)}”?</h3></header><p>${e.draft?e.index>=0?'The saved deck underneath is kept.':'This draft has not been saved as a deck.':'This removes the deck. Your cards are kept.'}</p><footer><button class="teal" data-close>Keep it</button><button class="red" id="yes">${e.draft?'Discard':'Delete'}</button></footer>`);
  $('yes').onclick=()=>{const b=book();if(e.draft)dropDraft(e.draft.id);else{b.decks.splice(e.index,1);if(b.selected>e.index)b.selected--}closeDialogs();chosen=null;refresh();notify(`${d.name} ${e.draft?'discarded':'deleted'}`,true)};
}
root.addEventListener('click',e=>{
  if(held){held=false;return}
  const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.slot)pick(d.card);else if('school' in d)openTab(d.school);else if(d.mana){q.mana=+d.mana;firstPage()}
  else if(d.deck){if(e.detail===2)edit(d.deck);else{chosen=d.deck;drawDecks()}}else if(d.edit)edit(d.edit);else if(d.look)inspect(d.look);
  else if(d.plus)add(d.plus);else if(d.minus)remove(d.minus);else if(d.zoom)zoom(d.zoom);
  else if(d.f){trial[d.f]=d.f==='mana'?+d.v:d.v;const y=$('filterBox').scrollTop;drawFilters();$('filterBox').scrollTop=y;$('filterBox').querySelector(`[data-f="${d.f}"][data-v="${d.v}"]`).focus({preventScroll:true})}
  else if(d.tab)goTab(d.tab);else if('shut' in d)inspect('');else if(d.appoint)appoint(d.appoint);
  else if('schoolPick' in d){wish={...me};drawSchools()}
  else if(d.w){if(d.w==='cls'&&d.v===wish.second)wish.second=wish.cls;wish[d.w]=d.v;const y=$('schoolBox').scrollTop;drawSchools();$('schoolBox').scrollTop=y;$('schoolBox').querySelector(`[data-w="${d.w}"][data-v="${d.v}"]`).focus({preventScroll:true})}
  else if('close' in d)closeDialogs();
  else ({prev:()=>turn(-1),next:()=>turn(1),filters:()=>{trial={...q};drawFilters()},newOnly:()=>{q.newest=!q.newest;firstPage()},clearAll:()=>resetView(),resetFilters:()=>{Object.assign(trial,{type:'',rarity:'',ownership:'',...(phone()?{mana:-1,sort:'Featured'}:{})});drawFilters()},
    applyFilters:()=>{q=trial;closeDialogs();firstPage()},newDeck:()=>{editing=newDraft(null,{name:freeName('New deck'),chief:chiefOf(me.cls),list:[]});opened=JSON.stringify(editing.deck);tab='cards';resetView();toTop()},
    becomeThis:()=>{if(wish.cls===me.cls&&wish.second===me.second)closeDialogs();else become(wish.cls,wish.second)},equip:()=>{const x=entries().find(x=>keyOf(x)===chosen);if(x.index<0||validate(x.deck))return notify(validate(x.deck)||'Finish this draft before using it.');book().selected=x.index;refresh();notify(x.deck.name+' is in use',true)},
    delete:askDelete,pageBack:back,back:()=>choosing||viewing?back():closeEditor(),rename:()=>{$('deckName').focus();$('deckName').select()},zenith:()=>chooseZenith(!choosing),saveDeck:save,
    addThis:()=>add(viewing),makeZenith:()=>appoint(viewing),hint:back,closeBook:()=>{if(editing){const m=leaveEditor();viewing='';choosing=false;resetView();if(m)notify(m)}closeDialogs();location.hash='builder'},
    zoom:()=>$('zoom').hidden=true})[t.id]?.();
});
function edit(k){openDeck(entries().find(x=>keyOf(x)===k));tab='deck';resetView()}
$('cardSearch').oninput=e=>{q.text=e.target.value;firstPage()};$('sort').onchange=e=>{q.sort=e.target.value;firstPage()};
$('deckName').oninput=e=>{editing.deck.name=e.target.value;fitName();drawStatus()};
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
  const p=$('bigCard'),w=$('words');p.hidden=w.hidden=!id;if(!id)return;
  if(p.dataset.id!==id+cost(id)){p.dataset.id=id+cost(id);p.innerHTML=face(id);w.innerHTML=notes(id)}
  const r=stage.getBoundingClientRect(),right=(mouse[0]-r.left)/r.width<.5,x=right?988:28;
  p.style.left=x+'px';w.style.left=x+544+'px';w.style.top=Math.min(148,1070-w.offsetHeight)+'px';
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
  t.style.height=tall?'':Math.max(h,1080*s)+'px';stop();stage.style.transform=tall?'':`translate(${(w-1920*s)/2}px,${Math.max(0,(h-1080*s)/2)}px) scale(${s})`;root.classList.toggle('phone',tall);if(was!==tall)refresh();
}
addEventListener('resize',fit);
let shown=false;
window.DeckBook={
  show(on){root.hidden=!on;if(!on){document.documentElement.classList.remove('sheet-open');return}if(!shown){shown=true;drawPlayer();refresh();document.fonts.load('29px Belfry').then(refresh)}else if(viewing)refresh();fit()},
  state:()=>({me,books,serial,editing,opened}),
  restore(d){if(!SCHOOLS.includes(d?.me?.cls)||!d.books)return;({me,books,serial,editing,opened}=d);if(shown){drawPlayer();resetView()}},
  // for checks
  test:{flip,look:inspect,get leaf(){return leaf},addError,validate:()=>validate(editing.deck),entries,cost,run,fresh,get deck(){return editing?.deck},get me(){return me}}
};
})();

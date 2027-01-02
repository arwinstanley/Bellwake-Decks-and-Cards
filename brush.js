// Paints all lettering with the ink brush, as in the game (City/Interface/ink.gd): every text, also one that appears later, goes into
// an <ink-t>, and decks.css lays the strokes of art/brush.webp into its letters. Fields to type in keep plain letters.
(()=>{
const SKIP='script,style,textarea,select,option,datalist,title,svg,ink-t,[contenteditable]';
if(!CSS.supports('(background-clip:text) or (-webkit-background-clip:text)'))return;
function paint(t){
  const p=t.parentElement;if(!p||!t.data.trim()||p.closest(SKIP))return;
  const ink=document.createElement('ink-t');if(getComputedStyle(p).textShadow!=='none')ink.className='low';
  t.replaceWith(ink);ink.append(t);
}
function all(n){
  if(n.nodeType===3)return paint(n);if(n.nodeType!==1||n.matches(SKIP))return;
  const w=document.createTreeWalker(n,4),list=[];while(w.nextNode())list.push(w.currentNode);list.forEach(paint);
}
new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.isConnected)all(n)}).observe(document.body,{childList:true,subtree:true});
all(document.body);
})();

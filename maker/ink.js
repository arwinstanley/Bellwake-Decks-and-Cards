// Bookcloth Ink • dependency-free RGBA lettering filter for a canvas or Node.
// Pass straight-alpha RGBA in sRGB, with Gouache.png decoded as one byte per pixel.
// The returned buffer is new. Alpha, empty pixels, and the input arrays are untouched.
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.BookclothInk = factory()
})(globalThis, function() {
  'use strict'
  const sat=x=>Math.min(1,Math.max(0,x))
  const smooth=t=>sat(t)**2*(3-2*sat(t))
  const clip=x=>Math.min(1.4,Math.max(-1,x))
  const mirror=i=>{ i &= 2047; return i<1024?i:2047-i }
  function sample(p,x,y){
    const u=Math.floor(x),v=Math.floor(y),tx=x-u,ty=y-v
    const l=mirror(u),r=mirror(u+1),t=mirror(v)*1024,b=mirror(v+1)*1024
    return ((p[t+l]*(1-tx)+p[t+r]*tx)*(1-ty)+(p[b+l]*(1-tx)+p[b+r]*tx)*ty)/255
  }
  const groups=['title','mana','rules','card']
  const tops=[[1.028,1.016,0.998],[1.055,1.078,1.19]]
  const low=[[0.939,0.875,0.792],[0.915,0.767,0.485]]
  const dye=[0.991,0.981,0.964], chalk=[0.158,0.181,0.213]
  const flecks=[0.155,0.201,0.230],lip=[0.105,0.146,0.188],foot=[0.175,0.245,0.306]
  function apply(src,w,h,pigment,options={}){
    const {role='rules',strength=1,manaTop=505,grainScale=1,offsetX=0,offsetY=0}=options
    const mode=groups.indexOf(role)
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||src.length!==w*h*4)throw Error('Expected an RGBA layer.')
    if(pigment.length!==1024*1024)throw Error('Expected the 1024-square Gouache grain map, one channel.')
    if(![strength,manaTop,grainScale,offsetX,offsetY].every(Number.isFinite)||strength<0||strength>1.5||grainScale<=0||mode<0)throw Error('Invalid ink settings.')
    if(mode===3&&(Math.abs(w*891/600-h)>2||manaTop<0||manaTop>801))throw Error('Card mode uses a 600 × 891 reference layer, with a valid manaTop. For a cropped layer choose title, mana or rules.')
    const out=new Uint8ClampedArray(src)
    if(!strength)return out
    const scale=mode===3?w/600:1
    const start=[h,h,h],end=[-1,-1,-1]
    function region(x,y){
      if(mode!==3)return mode
      x=(x+.5)/scale; y=(y+.5)/scale
      if(x>=30 && x<110 && y>=manaTop && y<manaTop+90)return 1
      if(x>=128 && y>=manaTop-30 && y<manaTop+(manaTop===505?52:57))return 0
      return 2
    }
    // Estimate the actual painted bounds to keep long and short names consistent.
    for(let i=3;i<src.length;i+=4){
      if(src[i]<96)continue
      const k=(i-3)/4,x=k%w,y=Math.floor(k/w),g=region(x,y)
      start[g]=Math.min(start[g],y);end[g]=Math.max(end[g],y)
    }
    const step=Math.max(1,Math.round(scale))
    function alpha(x,y){return x<0||y<0||x>=w||y>=h?0:src[(y*w+x)*4+3]/255}
    for(let i=0;i<src.length;i+=4){
      if(src[i+3]===0)continue
      const k=i/4,x=k%w,y=Math.floor(k/w),g=region(x,y)
      const amount=strength*smooth((Math.max(src[i],src[i+1],src[i+2])/255-.18)/.37)
      if(!amount)continue
      const sc=scale*grainScale*(g===2 ? 0.9 : 1)
      // Price tiles use tile-local grain so an in-game cost change matches the original.
      const price=g===1&&mode===3
      const u=(x+.5+offsetX-(price?30*scale:0))/sc
      const v=(y+.5+offsetY-(price?manaTop*scale:0))/sc
      const a=clip(6.8*(sample(pigment,u+62.5,v+40.5)-.562))
      const b=clip(7.6*(sample(pigment,2.17*u+192.5,2.17*v+330.5)-.562))
      const tooth=.6*a+.4*b,chip=smooth((Math.max(a,b)-.61)/.65)
      const vertical=(y+.5-start[g])/Math.max(1,end[g]-start[g]+1)
      const wash=smooth((vertical+.12*tooth-.05)/.95)
      const slope=g===2?0:.65*(alpha(x+step,y)-alpha(x-step,y))+alpha(x,y+step)-alpha(x,y-step)
      const bright=sat(slope),dark=sat(-slope)
      for(let c=0;c<3;c++){
        const tint=g===2?dye[c]+.070*tooth-.036*chip:
          tops[g][c]+(low[g][c]-tops[g][c])*wash+chalk[c]*tooth-flecks[c]*chip+lip[c]*bright-foot[c]*dark
        out[i+c]=src[i+c]*(1+(tint-1)*amount)
      }
    }
    return out
  }
  return Object.freeze({apply})
})

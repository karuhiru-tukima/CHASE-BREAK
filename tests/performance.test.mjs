import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyObstacles,circleRect,renderScale,ChaseGame} from '../src/game.js';
import {obstacles,CITY_SIZE,wrapCity,roads} from '../src/city.js';
import {drawCity} from '../src/city-renderer.js';

test('local obstacle lookup preserves collision results across rotation and repeated districts',()=>{
  let seed=51,candidates=0;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const g=Object.create(ChaseGame.prototype);
  for(let i=0;i<2000;i++){
    const x=(random()*5-2)*CITY_SIZE,y=(random()*5-2)*CITY_SIZE,a={x,y},b={x,y};
    for(const r of obstacles){const n=circleRect(wrapCity(a.x),wrapCity(a.y),17,r);if(n){a.x+=n.x*n.depth;a.y+=n.y*n.depth;}}
    g.hitWalls(b,17);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);
    const nearby=nearbyObstacles(x,y,22);candidates+=nearby.length;
    for(const r of obstacles)if(circleRect(wrapCity(x),wrapCity(y),22,r))assert.ok(nearby.includes(r));
  }
  assert.ok(candidates/2000<obstacles.length/10);
});

test('canvas pixel budget is bounded on high-resolution screens without changing world coordinates',()=>{
  for(const [w,h,dpr] of [[1280,720,1],[1920,1080,2],[3840,2160,2],[667,320,3]]){
    const scale=renderScale(w,h,dpr);assert.ok(scale<=dpr);assert.ok(scale<=1.5);assert.ok(w*h*scale*scale<=3000000.01);
  }
  assert.equal(renderScale(1280,720,1),1);
});

test('road geometry is built once and reused while all road layers still draw',()=>{
  let shapes=0,segments=0,strokes=0;const original=globalThis.Path2D;
  globalThis.Path2D=class{constructor(){shapes++;}moveTo(){segments++;}lineTo(){segments++;}};
  const gradient={addColorStop(){}},ctx=new Proxy({}, {get:(o,k)=>k==='createRadialGradient'?()=>gradient:k==='stroke'?p=>{if(p)strokes++;}:o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
  try{
    drawCity(ctx,{x:1600,y:1600},1300,0);const warmSegments=segments;
    assert.equal(shapes,roads.length);assert.ok(warmSegments>1000);
    drawCity(ctx,{x:1650,y:1630},1400,1);assert.equal(shapes,roads.length);assert.equal(segments,warmSegments);assert.ok(strokes>=roads.length*8);
  }finally{if(original===undefined)delete globalThis.Path2D;else globalThis.Path2D=original;}
});

test('paused gameplay stops redrawing and a resize can invalidate the frozen frame',()=>{
  const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=()=>{};let draws=0;
  const g=Object.create(ChaseGame.prototype);Object.assign(g,{mode:'paused',draw(){draws++;}});
  try{g.frame(1);g.frame(17);assert.equal(draws,1);g.lastDrawMode=null;g.frame(33);assert.equal(draws,2);}
  finally{if(original===undefined)delete globalThis.requestAnimationFrame;else globalThis.requestAnimationFrame=original;}
});

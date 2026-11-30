import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ChaseGame,cameraZoomTarget} from '../src/game.js';
import {drawCity} from '../src/city-renderer.js';

function edgeContext(){
  const calls={gradients:0,fills:[],lines:[],strokes:0};
  return{calls,ctx:{save(){},restore(){},createLinearGradient(){calls.gradients++;return{addColorStop(){}};},fillRect(...r){calls.fills.push(r);},beginPath(){},moveTo(x,y){calls.lines.push([x,y]);},lineTo(x,y){calls.lines.push([x,y]);},stroke(){calls.strokes++;}}};
}

test('desktop boost uses a modest zoom instead of greatly enlarging the visible map',()=>{
  assert.ok(Math.abs(cameraZoomTarget(480,1,false,1280,720)-.90)<1e-8);
  assert.equal(cameraZoomTarget(290,0,false,1280,720),1);
});

test('speed highlights leave the center clear, reuse four gradients and batch the lines',()=>{
  const g=Object.create(ChaseGame.prototype);Object.assign(g,{w:1280,h:720,dpr:1.5,boostFx:1,reduced:false});
  const {ctx,calls}=edgeContext();g.drawBoostScreen(ctx,1);
  assert.equal(calls.gradients,4);assert.equal(calls.fills.length,4);assert.equal(calls.strokes,1);assert.equal(calls.lines.length,32);
  assert.ok(calls.fills.reduce((sum,r)=>sum+r[2]*r[3],0)<g.w*g.h*.5);
  for(const [x,y,w,h] of calls.fills)assert.ok(x+w<=g.w*.12||x>=g.w*.88||y+h<=g.h*.14||y>=g.h*.86);
  g.drawBoostScreen(ctx,2);assert.equal(calls.gradients,4);assert.equal(calls.strokes,2);
  g.w=1440;g.drawBoostScreen(ctx,3);assert.equal(calls.gradients,8);
});

test('reduced-motion speed lines remain still while boost still lights the edges',()=>{
  const g=Object.create(ChaseGame.prototype);Object.assign(g,{w:1280,h:720,dpr:1,boostFx:1,reduced:true});
  const a=edgeContext(),b=edgeContext();g.drawBoostScreen(a.ctx,1);g.drawBoostScreen(b.ctx,10);
  assert.deepEqual(a.calls.lines,b.calls.lines);assert.equal(a.calls.lines.length,16);assert.equal(a.calls.fills.length,4);
  const off=edgeContext();g.boostFx=0;g.drawBoostScreen(off.ctx,11);assert.equal(off.calls.fills.length,0);assert.equal(off.calls.strokes,0);
});

test('neon halos reuse bounded small sprites instead of repainting gradients every frame',()=>{
  const previous=globalThis.OffscreenCanvas;let sprites=0,draws=0;
  globalThis.OffscreenCanvas=class{constructor(w,h){assert.equal(w,128);assert.equal(h,128);sprites++;}getContext(){return{createRadialGradient(){return{addColorStop(){}};},fillRect(){}};}};
  const ctx=new Proxy({}, {get:(o,k)=>k==='drawImage'?()=>draws++:k==='createRadialGradient'?()=>{throw new Error('uncached neon gradient');}:o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
  try{
    drawCity(ctx,{x:1600,y:1600},1300,0);const warmed=sprites;assert.ok(warmed>0&&warmed<=32);assert.ok(draws>20);
    drawCity(ctx,{x:1650,y:1630},1300,1);assert.equal(sprites,warmed);
  }finally{if(previous===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=previous;}
});

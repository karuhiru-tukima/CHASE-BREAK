import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraZoomTarget,ChaseGame} from '../src/game.js';

test('desktop camera pulls back as actual speed rises and further during boost',()=>{
  const zoom=(speed,boost=0)=>cameraZoomTarget(speed,boost,false,1280,800);
  assert.equal(zoom(0),1.05);
  assert.ok(zoom(80)>zoom(160)&&zoom(160)>zoom(290));
  assert.ok(Math.abs(zoom(290)-1.00)<1e-8);
  assert.ok(Math.abs(zoom(480,1)-.90)<1e-8);
  assert.equal(zoom(480,1),zoom(900,1));
});

test('mobile framing and reduced-motion preferences retain their existing behavior',()=>{
  assert.equal(cameraZoomTarget(480,1,true,667,320),Math.min(.8,320/480)-.25);
  assert.equal(cameraZoomTarget(480,1,false,600,800),.55);
  assert.ok(Math.abs(cameraZoomTarget(480,1,false,1280,800,true)-.90)<1e-8);
  assert.equal(cameraZoomTarget(0,0,false,1280,800,true),1.05);
  assert.equal(cameraZoomTarget(480,1,true,667,320,true),Math.min(.8,320/480));
});

test('desktop acceleration and braking transition the camera smoothly in live updates',()=>{
  const g=Object.create(ChaseGame.prototype);
  Object.assign(g,{keys:new Set(),w:1280,h:800,audio:{update(){},tone(){}},onAnnouncement(){},onHud(){},onFinish(){},onPause(){}});
  g.start('#bcff4a');g.police=[];g.pickups=[];g.spawnTimer=999;g.nextPickup=999;g.hitWalls=()=>null;
  g.inputMode='keyboard';g.keys.add('KeyW');g.camera.zoom=1.05;
  for(let i=0;i<360;i++){const previous=g.camera.zoom;g.update(1/120);assert.ok(Math.abs(g.camera.zoom-previous)<.01);}
  const driving=g.camera.zoom;assert.ok(driving<1.01&&driving>.98);
  g.keys.add('Space');for(let i=0;i<180;i++)g.update(1/120);
  assert.ok(g.camera.zoom<driving-.07);
  g.keys.clear();g.mouse.braking=true;
  for(let i=0;i<600;i++){const previous=g.camera.zoom;g.update(1/120);assert.ok(Math.abs(g.camera.zoom-previous)<.02);}
  assert.ok(g.camera.zoom>1.04);
});

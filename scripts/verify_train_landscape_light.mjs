// 用真實網格在兩個 WebGL 引擎讀回像素，不必抓地景圖磚或啟動本機伺服器。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sampleTrainSun} from '../rail-3d/integration/train-lighting.js';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

// 模擬地景相對原點在遠處，墨卡托方向另外轉 90 度（東→北，南→東）。
const light={position:{x:8303,y:464,z:710},target:{position:{x:8300,y:460,z:710}},color:{r:1,g:.7,b:.5},intensity:2.7};
const sample={};
sampleTrainSun(sample,light,[0,-2,0,0,0,0,2,0,2,0,0,0,4000,3000,0,1]);
assert.deepEqual(sample,{x:0,y:.6,z:.8,r:1,g:.7,b:.5,strength:.5});

for(const [name,engine] of Object.entries({chromium,webkit})){
 const browser=await engine.launch({headless:true,...(name==='chromium'?{channel:'chrome'}:{})});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
   if(!path.startsWith('/rail-3d/'))return route.fulfill({status:204});
   await route.fulfill({contentType:path.endsWith('.js')?'text/javascript':'application/octet-stream',
    body:await readFile(new URL('..'+path,import.meta.url))});
  });
  await page.goto('http://127.0.0.1/');
  const rows=await page.evaluate(async()=>{
   const THREE=await import('/rail-3d/vendor/three.module.js');
   const {createWenhuGeometry,createWenhuMaterial}=await import('/rail-3d/assets/wenhu-v1/wenhu.js');
   const {installTrainLighting,prepareWindowLighting,sampleTrainSun,setTrainSun}=await import('/rail-3d/integration/train-lighting.js');
   const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),alpha:true,antialias:false});
   const w=720,h=200,gl=renderer.getContext(),scene=new THREE.Scene(),camera=new THREE.Camera();
   renderer.setSize(w,h);
   const m=createWenhuMaterial(THREE),raw=createWenhuMaterial(THREE);
   installTrainLighting(m,THREE);
   const read=()=>{
    renderer.render(scene,camera);
    const p=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
    return p;
   };
   const rows=[];
   for(const id of ['700t-mid','emu3000','c381']){
    const data=new Float32Array(await(await fetch('/rail-3d/assets/blender-map-v1/'+id+'.bin')).arrayBuffer());
    const g=createWenhuGeometry(THREE,{data});prepareWindowLighting(g,THREE);
    const mesh=new THREE.Mesh(g,m);
    mesh.scale.x=20/(g.boundingBox.max.x-g.boundingBox.min.x);
    m.uniforms.trainBounds.value.set(g.boundingBox.min.x,g.boundingBox.max.x);
    scene.add(mesh);
    for(const sign of [1,-1]){
     // 同一側看列車，連同鏡頭掉頭。地景日照留在世界座標。
     mesh.rotation.z=sign===1?0:Math.PI;
     const eye=new THREE.Vector3(0,-sign*30,4),view=new THREE.OrthographicCamera(-12,12,10/3,-10/3,.1,100);
     view.up.set(0,0,1);view.position.copy(eye);view.lookAt(0,0,1.7);view.updateMatrixWorld();
     camera.projectionMatrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
     const draw=(side,intensity=5.4,night=0,tunnel=0,angle=0)=>{
      const sun={};
      sampleTrainSun(sun,{position:{x:0,y:3,z:side*8},target:{position:{x:0,y:0,z:0}},color:{r:1,g:.96,b:.90},intensity},
       [1,0,0,0,0,0,1,0,0,1,0,0,0,0,0,1]);
      setTrainSun([m],side?sun:null,eye.clone().setX(angle));
      m.uniforms.trainNight.value=night;m.uniforms.trainTunnel.value.setScalar(tunnel);
      return read();
     };
     mesh.material=raw;const unpatched=read();mesh.material=m;
     const front=draw(sign),back=draw(-sign),wet=draw(sign,1),turned=draw(sign,5.4,0,0,20),off=draw(0);
     const night=draw(sign,5.4,1),nightOff=draw(0,0,1),tunnel=draw(sign,5.4,0,1),tunnelOff=draw(0,0,0,1);
     let n=0,delta=0,rain=0,moving=0,mask=0,legacy=0;
     for(let i=0;i<front.length;i+=4){
      if(front[i+3]!==off[i+3]||back[i+3]!==off[i+3])mask++;
      if(!front[i+3])continue;
      n++;delta+=front[i]-back[i];rain+=wet[i]-back[i];
      if(Math.abs(front[i+2]-turned[i+2])>5)moving++;
      for(let c=i;c<i+3;c++)legacy=Math.max(legacy,Math.abs(night[c]-nightOff[c]),Math.abs(tunnel[c]-tunnelOff[c]),Math.abs(off[c]-unpatched[c]));
     }
     rows.push({id,sign,n,delta:delta/n,rain:rain/n,moving,mask,legacy});
    }
    scene.remove(mesh);g.dispose();
   }
   renderer.dispose();
   return rows;
  });
  console.log(name,rows);
  assert.deepEqual(errors,[]);
  for(const x of rows){
   assert(x.n>20000&&x.delta>12&&x.rain>0&&x.rain<x.delta,'兩個行車方向都要向陽面較亮，雨天直射光減弱');
   assert(x.moving>100,'觀看角度改變時高光應移動');
   assert(x.mask===0&&x.legacy<=1,'輪廓、非地景、夜間和隧道應保留原畫面');
  }
 }finally{await browser.close();}
}

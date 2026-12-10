// 聖誕列車裝設計稿截圖：無視窗 Chrome 開 preview.html。用法：node prototypes/xmas-outfit/shot.mjs <輸出名> "<query>"
// query 例：ids=emu3000,700t&period=night&cols=3（bare=1 不掛裝飾，對照用）。輸出到 tmp/xmas-outfit/。
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),OUT=path.join(ROOT,'tmp/xmas-outfit');mkdirSync(OUT,{recursive:true});
const [name='outfit',query='']=process.argv.slice(2);
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.gz':'application/gzip'};
const server=createServer((req,res)=>{const fp=path.join(ROOT,decodeURIComponent(new URL(req.url,'http://x').pathname));
 if(!path.resolve(fp).startsWith(ROOT)||!existsSync(fp)||statSync(fp).isDirectory()){res.statusCode=404;return res.end('nf');}
 res.setHeader('content-type',MIME[path.extname(fp)]||'application/octet-stream');res.setHeader('cache-control','no-store');res.end(readFileSync(fp));});
await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});
const browser=await chromium.launch({channel:'chrome',headless:true});let rc=0;
try{
 const page=await (await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1})).newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
 await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/xmas-outfit/preview.html?${query}`);
 await page.waitForFunction(()=>window.__done,{},{timeout:120000});
 const d=await page.evaluate(()=>window.__done);
 if(!d.ok){console.log('FAIL',d.error);rc=1;}
 const out=path.join(OUT,name+'.png');await page.locator('#out').screenshot({path:out});console.log(out);
 writeFileSync(path.join(OUT,name+'.json'),JSON.stringify(d,null,1));
 if(errors.length)console.log('errors',errors.slice(0,5));
}catch(e){console.log('ERR',e.message);rc=1;}finally{await browser.close();server.close();}
process.exit(rc);

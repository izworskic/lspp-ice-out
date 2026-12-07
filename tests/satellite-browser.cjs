// Real Chromium acceptance against both owning pages and actual NASA tiles.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.cwd(),out=path.join(process.env.RUNNER_TEMP||root,'ice-out-browser');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),name=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
 const file=path.resolve(root,'.'+name);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  for(const width of [390,1280])for(const surface of [
   {route:'/',sensor:'#layerSelect',date:'#dateInput',status:'#satelliteStatus'},
   {route:'/north-america/',sensor:'#sensor',date:'#imageryDate',status:'#legend'}
  ]){
   const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390,deviceScaleFactor:1});
   const page=await ctx.newPage();let block20=false;const errors=[],receipts=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.url().includes('gibs.earthdata.nasa.gov')&&r.status()===200&&r.headers()['content-type']?.startsWith('image/'))receipts.push(r.url());});
   await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===base)return r.continue();
    if(u.hostname==='gibs.earthdata.nasa.gov'){
     if(block20&&u.pathname.includes('VIIRS_NOAA20_'))return r.abort();
     return r.continue();
    }
    if(/leaflet(?:\.min)?\.(js|css)$/.test(u.pathname)){
     const css=u.pathname.endsWith('.css'),file=css?'leaflet.css':'leaflet.js';
     return r.fulfill({path:require.resolve('leaflet/dist/'+file),contentType:css?'text/css':'application/javascript'});
    }
    return r.abort();
   });
   await page.clock.setFixedTime(new Date('2026-12-06T18:00:00Z'));
   await page.goto(base+surface.route,{waitUntil:'domcontentloaded'});
   const status=page.locator(surface.status);
   async function waitText(s){await page.waitForFunction(({sel,s})=>document.querySelector(sel)?.textContent.includes(s),{sel:surface.status,s},{timeout:15000});}
   async function select(key){await page.locator(surface.sensor).selectOption(key);}
   async function day(v){await page.locator(surface.date).fill(v);await page.locator(surface.date).dispatchEvent('change');}
   async function realTile(id){await page.waitForFunction(id=>Array.from(document.querySelectorAll('#map img.leaflet-tile-loaded')).some(x=>x.src.includes(id)&&x.naturalWidth>0),id,{timeout:25000});}
   await waitText('NOAA-21');await realTile('VIIRS_NOAA21_CorrectedReflectance_TrueColor');
   await page.locator('#ndsiBtn').click();await realTile('VIIRS_NOAA21_NDSI_Snow_Cover');
   await select('noaa20');await waitText('NOAA-20');await realTile('VIIRS_NOAA20_NDSI_Snow_Cover');
   await select('modis');await waitText('unavailable');assert.equal(await page.locator('#map img[src*="MODIS_Terra_"]').count(),0);
   await day('2025-02-15');await waitText('Terra');await realTile('MODIS_Terra_CorrectedReflectance_TrueColor');
   await day('2026-12-04');await select('auto');await waitText('NOAA-21');
   // Disable cache by using a new past date. A failed image must be described as unavailable.
   await day('2026-12-03');block20=true;await select('noaa20');await waitText('unavailable');
   await select('auto');await waitText('NOAA-21');await realTile('VIIRS_NOAA21_CorrectedReflectance_TrueColor');
   assert.equal(errors.length,0,errors.join('; '));
   assert.ok(receipts.some(u=>u.includes('VIIRS_NOAA20_NDSI_Snow_Cover')));
   await page.screenshot({path:path.join(out,(surface.route==='/'?'lspp':'national')+'-'+width+'.png')});
   console.log(JSON.stringify({surface:surface.route,width,passed:true,actualNASAImages:receipts.length,status:await status.textContent()}));
   await ctx.close();
  }
 }finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
})().catch(e=>{console.error(e);process.exitCode=1;});

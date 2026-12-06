const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const S=require('../north-america/satellite-source.js');
const latest='2026-12-04';
test('operational cutover and archive continuity',()=>{
 for(const [key,day,expected] of [['auto','2025-02-15','MODIS_Terra'],['auto','2026-11-30','MODIS_Terra'],['auto','2026-12-04','VIIRS_NOAA21'],['noaa20','2026-12-04','VIIRS_NOAA20'],['viirs','2025-02-15','VIIRS_SNPP'],['aqua','2026-12-04','MODIS_Aqua']]){
  const s=S.resolve(key,day,latest);
  assert.equal(s.id,expected+'_CorrectedReflectance_TrueColor');
  assert.equal(s.snow.id,expected+'_NDSI_Snow_Cover');
  assert.equal(s.observationVerified,false);
  assert.match(S.url(s),/Level9\//);assert.match(S.url(s.snow,s.date),/Level8\//);
 }
});
test('invalid, retired and future requests fail closed',()=>{
 for(const [key,date] of [['modis','2026-12-04'],['viirs','2026-11-03'],['noaa21','2020-01-01'],['auto','2026-12-05'],['auto','2025-02-29'],['constructor','2025-01-01'],['auto','2026-12-04?x']])assert.equal(S.resolve(key,date,latest),null);
 assert.equal(S.latest(Date.parse('2026-12-06T18:00:00Z')),latest);
});
test('both clients load shared source contract and parse',()=>{
 const root=fs.readFileSync('index.html','utf8'),national=fs.readFileSync('north-america/index.html','utf8'),app=fs.readFileSync('north-america/app.js','utf8');
 assert.match(root,/north-america\/satellite-source\.js/);
 assert.match(national,/src="satellite-source\.js/);
 assert.match(root,/id="satelliteStatus"/);
 assert.match(app,/satellite\.resolve\(state\.sensor/);
 for(const match of root.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
 new vm.Script(app);
 assert.doesNotMatch(app,/MODIS_Terra_NDSI_Snow_Cover/);
 assert.doesNotMatch(root,/MODIS_Terra_NDSI_Snow_Cover/);
});

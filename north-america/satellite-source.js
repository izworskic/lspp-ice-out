/* NASA GIBS date-aware browse source contract. Visual evidence only.
 * Archive cutoffs deliberately conservative: last complete Terra science day,
 * final SNPP true-color catalogue day. Provider gaps remain possible.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.IceOutSatellite=api;
})(typeof window==="object"?window:null,function(){
 const TERRA_END="2026-11-30", SNPP_END="2026-11-02";
 const sources=Object.freeze({
  modis:{prefix:"MODIS_Terra",label:"MODIS Terra archive",start:"2001-01-01",end:TERRA_END,snowStart:"2001-01-01"},
  viirs:{prefix:"VIIRS_SNPP",label:"VIIRS Suomi NPP archive",start:"2012-01-01",end:SNPP_END,snowStart:"2012-01-01"},
  aqua:{prefix:"MODIS_Aqua",label:"MODIS Aqua",start:"2003-01-01",snowStart:"2003-01-01"},
  noaa21:{prefix:"VIIRS_NOAA21",label:"VIIRS NOAA-21",start:"2024-02-29",snowStart:"2024-02-29"},
  noaa20:{prefix:"VIIRS_NOAA20",label:"VIIRS NOAA-20",start:"2022-01-14",snowStart:"2022-01-14"}
 });
 function validDay(day){
  if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const time=Date.parse(day+"T12:00:00Z");
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day;
 }
 function resolve(key,day,latest){
  if(!validDay(day)||!validDay(latest)||day>latest)return null;
  const k=key==="auto"?(day<=TERRA_END?"modis":"noaa21"):key;
  if(!Object.hasOwn(sources,k))return null;
  const s=sources[k];
  if(day<s.start||(s.end&&day>s.end))return null;
  return {key:k,label:s.label,date:day,id:s.prefix+"_CorrectedReflectance_TrueColor",
   matrix:"GoogleMapsCompatible_Level9",ext:"jpg",maxNativeZoom:9,
   snow:day>=s.snowStart?{id:s.prefix+"_NDSI_Snow_Cover",matrix:"GoogleMapsCompatible_Level8",ext:"png",maxNativeZoom:8}:null,
   observationVerified:false};
 }
 function url(scene,day=scene?.date){
  if(!scene||!validDay(day))return null;
  return "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/"+scene.id+"/default/"+day+"/"+scene.matrix+"/{z}/{y}/{x}."+scene.ext;
 }
 function latest(now=Date.now()){
  return new Date(now-2*86400000).toISOString().slice(0,10);
 }
 return Object.freeze({resolve,url,latest,validDay,TERRA_END,SNPP_END});
});

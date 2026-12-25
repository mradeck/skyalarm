"use strict";
const locations = {
  muc: ["München · MUC",48.3538,11.7861],
  city:["München · City",48.137,11.575],
  jfk: ["New York · JFK",40.6413,-73.7781]
};
const requested = new URLSearchParams(location.search).get("site");
const base = Object.hasOwn(locations,requested) ? requested : "muc";
const home = locations[base].slice(1);
const routes = [
  ["rid:demo0001", -1.35, 1.15, 0.39, 39, 25, ["rid-wifi5","rid-ble"]],
  ["rid:demo0002", 1.55, -1.22, 0.56, 61, 58, ["rid-wifi24"]],
];
const inReceiver=window.parent!==window && typeof window.parent.previewCenter==="function";
SkyReceiver.poll = (cb) => {
  function update() {
    const now = Date.now();
    const {lat,lon,rings,phaseMs} = inReceiver?parent.previewCenter():window.previewCenter?.()||{lat:home[0],lon:home[1],rings:false};
    const targets = routes.map(([key,x,y,r,s,heightM,sources],i)=>{
      if(rings) {x=0;y=0;r=i?1.5:0.8;s=i?150:100;}
      const angle = (now/1000/s + i*Math.PI) % (2*Math.PI);
      if(i===0&&Number.isFinite(phaseMs)){
        // 60 s racetrack. Both axes and velocity are relative to the moving test centre.
        const w=Math.PI/30, a=phaseMs*w/1000;
        const east=-(430+270*Math.cos(a)), north=95*Math.sin(a);
        const ve=270*w*Math.sin(a), vn=95*w*Math.cos(a);
        return {key,kind:"drone",test:true,stale:false,observedAtMs:now,heightRef:"takeoff",heightM,sources,
          lat:lat+north/111320,lon:(lon+east/(111320*Math.cos(lat*Math.PI/180))+540)%360-180,
          trackDeg:(Math.atan2(ve,vn)*180/Math.PI+360)%360,speedMps:Math.hypot(ve,vn)};
      }
      return {key,kind:"drone",test:true,stale:false,observedAtMs:now,heightRef:"takeoff",heightM,sources,
        lat:lat+(y+r*Math.sin(angle))/111.32,lon:(lon+(x+r*Math.cos(angle))/(111.32*Math.cos(lat*Math.PI/180))+540)%360-180,
        trackDeg:(360-angle*180/Math.PI)%360,speedMps:r*1000/s};
    });
    const radios = {};
    for (const [k,f] of [["rid24",2437],["rid5",5745],["ble",null]])
      radios[k]={state:"ok",positions:1,checkedAtMs:now,tunedMHz:f};
    const doc = {demo:true,version:1,generatedAtMs:now,targets,radios};
    cb(doc,SkyReceiver.parse(doc,now));
  }
  update();
  const timer = setInterval(update,1000);
  return ()=>clearInterval(timer);
};
const savedPoint=location.hash.slice(1).split(",").map(Number);
if(savedPoint.length===2 && savedPoint.every(Number.isFinite) && Math.abs(savedPoint[0])<=85 && Math.abs(savedPoint[1])<=180) home.splice(0,2,...savedPoint);

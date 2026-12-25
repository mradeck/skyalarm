(() => {
  "use strict";
  const tr = (de,en)=>LANG==="en"?en:de;
  document.title="SkyAlarm · Hybrid Preview";
  AV.radiusIntroShown=true;
  AV.zonesOn=false;
  $("av-zones").classList.remove("on");
  // The fixed 160–700 m approach must enter and leave every selectable radius.
  const droneOptions = [200, 250, 300, 350, 400, 450, 500, 550, 600];
  const clearanceM = 50;
  function preference(key, options, fallback) {
    try {
      const value = Number(localStorage.getItem(key));
      if (options.includes(value)) return value;
    } catch { /* Storage may be disabled. */ }
    return fallback;
  }
  function remember(key, value) {
    try { localStorage.setItem(key, String(value)); } catch {}
  }
  const droneKey = "skyalarm-preview-drone-m";
  const aircraftKey = "skyalarm-preview-aircraft-km";
  let droneRadiusM = preference(droneKey, droneOptions, 500);
  let aircraftPreference = preference(aircraftKey, AV.RADIUS_OPTS, null);
  function setAircraftDefault(fallback) {
    AV.RADIUS_KM = aircraftPreference ?? fallback;
    AV.radiusIdx = AV.RADIUS_OPTS.indexOf(AV.RADIUS_KM);
    $("av-radius").classList.toggle("on", AV.radiusIdx !== 0);
  }
  setAircraftDefault(6);
  const chooser=document.createElement("select");
  chooser.id="site";
  chooser.setAttribute("aria-label","Teststandort / Location");
  for (const [key,[name]] of Object.entries(locations)) chooser.add(new Option(name,key,false,base===key));
  chooser.onchange=()=>location.assign("/?site="+chooser.value);
  $("av-loc").after(chooser);
  const panel=document.createElement("div");
  panel.id="hybrid";
  panel.innerHTML='<div><b id="live"></b><button id="feed" aria-pressed="false"></button></div><div><button id="sims" aria-pressed="true"></button><button id="ground" aria-pressed="false"></button><a id="receiver"></a></div>';
  $("av-bars").append(panel);
  const receiver=$("receiver");
  receiver.href="/receiver.html?site="+base;
  let show=true, surface=false, overview=false, groundCount=0, remote=[], received=[], updated=0, stop, center="";
  const position=()=>[AV.lat,AV.lon].join(",");
  const valid=()=>AV.feedOK && Date.now()-updated<=12000 && center===position();
  function paint(radiusChanged = false) {
    if (!AV.map) return;
    const now=Date.now();
    const local=show ? received.filter(t=>t.rid&&t.test&&!t.stale&&now-t.observedAtMs<5000) : [];
    const cloud=valid()?remote.filter(a=>avDist(AV.lat,AV.lon,a.lat,a.lon)<=AV.SCAN_KM && now-a.observedAtMs<15000 && a.observedAtMs-now<5000):[];
    groundCount=cloud.filter(a=>a.alt_baro==="ground").length;
    const visible=cloud.filter(a=>surface||a.alt_baro!=="ground");
    AV.lastPlanes=SkyReceiver.merge(visible,local,now,avDist);
    const keys=new Set(AV.lastPlanes.map(a=>a.hex));
    for(const key of Object.keys(AV.trails)) if(!keys.has(key)) delete AV.trails[key];
    updateTest(local, radiusChanged);
    avUpdateMarkers(AV.lastPlanes);
    AV.station.status();
  }
  $("ground").onclick=()=>{
    surface=!surface;
    $("ground").setAttribute("aria-pressed",String(surface));
    paint();
  };
  $("feed").onclick=()=>{
    overview=!overview;
    $("feed").setAttribute("aria-pressed",String(overview));
    if(overview) AV.map.fitBounds(AV.scanCirc.getBounds(),{padding:[24,24]});
    else fitDetectionRadius();
  };
  $("sims").onclick=()=>{
    show=!show;
    if(!show)stopTest();
    $("sims").setAttribute("aria-pressed",String(show));
    if(!show) for(const key of Object.keys(AV.trails)) if(key.startsWith("rid:")) delete AV.trails[key];
    paint();
  };
  const gps=$("av-gps"), message=document.createElement("div");
  chooser.after(gps);
  gps.removeAttribute("data-i18n-title");
  gps.setAttribute("aria-pressed","false");
  message.id="gps-message";
  message.setAttribute("role","status");
  panel.append(message);
  let watch=null, generation=0, fix=false, before, accuracy=0;
  let rings=false, lostTimer=null;
  const controls=document.createElement("div");
  controls.id="test-controls";
  controls.innerHTML='<span id="approach"></span><button id="test-switch"></button>';
  const radii = document.createElement("div");
  radii.id = "radii";
  radii.innerHTML = `
    <label><span id="drone-caption"></span><select id="drone-radius"></select></label>
    <label><span id="aircraft-caption"></span><select id="aircraft-radius"></select></label>`;
  panel.insertBefore(radii, message);
  panel.insertBefore(controls,message);
  const droneSelect = $("drone-radius"), aircraftSelect = $("aircraft-radius");
  for (const m of droneOptions) droneSelect.add(new Option(m + " m", m));
  for (const km of AV.RADIUS_OPTS) aircraftSelect.add(new Option(km + " km", km));
  droneSelect.value = String(droneRadiusM);
  function radiusLabels() {
    $("drone-caption").textContent = tr("Drohnen", "Drones");
    $("aircraft-caption").textContent = tr("Flugzeuge", "Aircraft");
    if (Number(aircraftSelect.value) !== AV.RADIUS_KM) aircraftSelect.value = String(AV.RADIUS_KM);
  }
  radiusLabels();
  droneSelect.onchange = () => {
    const next = Number(droneSelect.value);
    if (!droneOptions.includes(next)) return;
    droneRadiusM = next;
    remember(droneKey, next);
    warningCircle?.setRadius(next);
    // Apply the new boundary immediately without resetting the simulated flight.
    paint(true);
  };
  aircraftSelect.onchange = () => {
    const idx = AV.RADIUS_OPTS.indexOf(Number(aircraftSelect.value));
    if (idx >= 0) setDetectionRadius(idx, false);
  };
  AV.aircraftRadiusChanged = () => {
    aircraftPreference = AV.RADIUS_KM;
    remember(aircraftKey, aircraftPreference);
    $("av-radius").classList.toggle("on", AV.radiusIdx !== 0);
    overview = false;
    $("feed").setAttribute("aria-pressed", "false");
    radiusLabels();
  };
  const testButton=$("test-switch"), banner=$("av-banner");
  banner.setAttribute("role","status");
  const started=()=>testStart!==null;
  let testStart=null, warningCircle=null, cleared=false, lastSignal=-Infinity;
  const phase=()=>started()?((Date.now()-testStart)%60000+60000)%60000:null;
  function endWarning(){
    if(AV.alarmOn){
      try{navigator.vibrate?.(0);}catch{}
      for(const sound of AV.playing||[]){try{sound.stop();}catch{}}
      AV.playing?.clear();
    }
    AV.alarmOn=false;
    AV.alarmCount=0;
    lastSignal=-Infinity;
    banner.classList.remove("show");
    banner.textContent="";
    $("app-view").classList.remove("av-alarming");
  }
  function stopTest(){
    if(!started())return;
    testStart=null;
    endWarning();
    cleared=false;
    delete AV.trails["rid:demo0001"];
  }
  function startTest(){
    stopTest();
    show=true; $("sims").setAttribute("aria-pressed","true");
    delete AV.trails["rid:demo0001"];
    testStart=Date.now();
  }
  function signal(){
    avBeep();
    try{navigator.vibrate?.([200,100,200,100,400]);}catch{}
    lastSignal=Date.now();
  }
  function updateTest(local, radiusChanged){
    if (!warningCircle) {
      warningCircle = L.circle([AV.lat, AV.lon], {
        radius: droneRadiusM, weight: 2, interactive: false, className: "drone-boundary",
        color: "#ffbe46", fillOpacity: 0.1
      }).addTo(AV.map);
    }
    warningCircle.setLatLng([AV.lat, AV.lon]);
    testButton.textContent=started()?tr("Test stoppen","Stop test"):tr("Test starten","Start test");
    testButton.setAttribute("aria-pressed",String(started()));
    const target=local.find(a=>a.key==="rid:demo0001"&&a.test&&a.rid&&!a.stale);
    const line=$("approach");
    if(!started()||!target||document.hidden){
      endWarning();
      warningCircle.setStyle({color:"#ffbe46"});
      line.textContent=tr("Anflugtest · Alarm bei ","Approach alert · ")+droneRadiusM+" m";
      return;
    }
    const distance=1000*avDist(AV.lat,AV.lon,target.lat,target.lon);
    const inbound=phase()<30000;
    const label=(inbound?tr("Anflug","Approaching"):tr("Abflug","Leaving"))+" · "+Math.round(distance)+" m";
    if(inbound)cleared=false;
    if(!AV.alarmOn && inbound && distance<=droneRadiusM){
      AV.alarmOn=true;AV.alarmCount=1;
      banner.classList.add("show");
      $("app-view").classList.add("av-alarming");
      signal();
    }else if(AV.alarmOn && distance > droneRadiusM + (radiusChanged ? 0 : clearanceM)){
      endWarning();cleared=!inbound;
    }else if(AV.alarmOn && inbound && Date.now()-lastSignal>=6000)signal();
    if(AV.alarmOn){
      const text=inbound?tr("TESTALARM · Drohne 1 nähert sich","TEST ALERT · Drone 1 approaching"):tr("TESTALARM · Drohne 1 dreht ab","TEST ALERT · Drone 1 turning away");
      if(banner.textContent!==text)banner.textContent=text;
    }
    warningCircle.setStyle({color:AV.alarmOn?"#ff4747":"#ffbe46"});
    line.textContent=(cleared?tr("Entwarnung","All clear"):tr("Test 1","Test 1"))+" · "+label;
  }
  testButton.onclick=()=>{
    if(started())stopTest();
    else {
      unlockAudio();
      startTest();
      overview=false; $("feed").setAttribute("aria-pressed","false");
      AV.map.fitBounds(AV.posMarker.getLatLng().toBounds(3800),{padding:[24,24],animate:false});
    }
    AV.station.begin();
  };
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&started()){stopTest(); AV.station.begin();}
  });
  window.addEventListener("pagehide",stopTest);
  window.previewCenter=()=>({lat:AV.lat,lon:AV.lon,rings,phaseMs:phase()});
  function setChoice(name) {
    const o=chooser.querySelector('[value="custom"]');
    if(!name){o?.remove();chooser.value=base;return;}
    const choice=o||new Option(name,'custom');
    choice.textContent=name;
    if(!o) chooser.add(choice);
    chooser.value="custom";
    choice.disabled=true;
  }
  function indicator() {
    gps.textContent=watch===null?"GPS":fix?"GPS ✓":"GPS …";
    gps.setAttribute("aria-pressed",String(watch!==null));
    gps.title=watch===null?tr("Meinen Standort verwenden","Use my location"):tr("GPS ausschalten","Stop GPS");
    gps.setAttribute("aria-label",gps.title);
    if(fix) setChoice(tr("Standort","Location")+" ±"+accuracy+" m");
  }
  function move(lat,lon,first) {
    const shift=avDist(AV.lat,AV.lon,lat,lon);
    AV.lat=lat; AV.lon=lon;
    for(const layer of [AV.posMarker,AV.radiusCirc,AV.scanCirc]) layer.setLatLng([lat,lon]);
    if(first){
      AV.map.stop();
      overview=false; $("feed").setAttribute("aria-pressed","false");
      AV.radiusCirc.setRadius(AV.RADIUS_KM*1000);
      if(fix&&!document.hidden)startTest();
      $("av-radius").classList.toggle("on",AV.radiusIdx!==0);
      fitDetectionRadius(false);
    }else AV.map.panTo([lat,lon],{animate:false});
    if(first||shift>=0.2) {
      AV.trails={}; AV.openPopupHex=null;
      updated=0; remote=[]; AV.feedOK=false;
    }
    center=position();
    AV.station.begin();
    if(first||shift>=0.2) avPollNow(true);
  }
  function stopGps(restore=true){
    stopTest();
    generation++;
    clearTimeout(lostTimer); lostTimer=null;
    if(watch!==null) navigator.geolocation.clearWatch(watch);
    watch=null;
    const wasActive=fix;
    fix=false; rings=false;
    message.textContent="";
    if(wasActive && restore){
      setAircraftDefault(AV.RADIUS_OPTS[before.idx]);
      setChoice(before.name);
      receiver.href=before.href;
      move(before.lat,before.lon,true);
    }
    indicator(); avLayoutBars();
  }
  AV.stopGps=stopGps;
  gps.onclick=()=>{
    if(watch!==null){stopGps();return;}
    unlockAudio();
    if(started()){stopTest();AV.station.begin();}
    const id=++generation;
    before={lat:AV.lat,lon:AV.lon,idx:AV.radiusIdx,href:receiver.href,
      name:chooser.value==="custom"?chooser.selectedOptions[0].textContent:null};
    const failed=err=>{
      if(id!==generation)return;
      if (fix && err?.code!==1 && !err?.expired) {
        message.textContent=tr("GPS unterbrochen · Letzte Position","GPS interrupted · Last known location");
        if(lostTimer===null) lostTimer=setTimeout(()=>failed({expired:true}),30000);
        AV.station.status();
        return;
      }
      stopGps();
      message.textContent=err?.code===1 ?
        tr("Standort blockiert. Bitte in den Website-Einstellungen erlauben und erneut auf GPS tippen.","Allow location in your site settings, then tap GPS again.") :
        tr("Kein Standort verfügbar. Bitte Ortungsdienste prüfen und erneut auf GPS tippen.","Location unavailable. Check location services and tap GPS again.");
      AV.station.status();
    };
    message.textContent=tr("Standort wird ermittelt …","Locating …");
    try {
      watch=navigator.geolocation.watchPosition(pos=>{
        if(id!==generation)return;
        const {latitude:lat,longitude:lon,accuracy:err}=pos.coords;
        if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180){failed();return;}
        clearTimeout(lostTimer); lostTimer=null;
        const first=!fix;
        fix=true; rings=true; accuracy=Math.ceil(err);
        message.textContent="";
        if(first){
          setAircraftDefault(2);
          receiver.href="/receiver.html?site="+base;
          show=true; $("sims").setAttribute("aria-pressed","true");
        }
        indicator();
        if(first||avDist(lat,lon,AV.lat,AV.lon)>=0.005)move(lat,lon,first);
        AV.station.status();
      },failed,{enableHighAccuracy:true,maximumAge:5000,timeout:25000});
      indicator();
    }catch{failed();}
  };
  window.addEventListener("pagehide",()=>{if(watch!==null)stopGps();});
  receiver.addEventListener("click",event=>{
    if(started()){stopTest();AV.station.begin();}
    if(!fix)return;
    event.preventDefault();
    const modal=document.createElement("dialog");
    const frame=document.createElement("iframe");
    frame.src=receiver.href;frame.title=tr("Empfänger","Receiver");
    modal.id="gps-receiver";
    modal.append(frame);document.body.append(modal);
    modal.onclose=()=>modal.remove();
    modal.showModal();
  });
  indicator();
  AV.station={
    localOnly:false,
    begin(){
      if(stop) stop();
      stop=SkyReceiver.poll((doc,rows)=>{
        if(center!==position()){
          if(center) {
            AV.trails={}; AV.openPopupHex=null;
            setChoice(tr("Kartenpunkt","Map point"));
            receiver.href="/receiver.html?site="+base+"#"+AV.lat.toFixed(5)+","+AV.lon.toFixed(5);
          }
          center=position(); updated=0; remote=[];
        }
        received=rows;
        paint();
      });
    },
    cloud(planes){
      remote=planes.filter(a=>a.source==="ads-b" && !a.test && Number.isFinite(a.observedAtMs)
        && !/^C/.test(a.category||"") && avDist(AV.lat,AV.lon,a.lat,a.lon)<=AV.SCAN_KM);
      updated=Date.now();
      center=position();
      paint();
    },
    eligible(){return [];},
    hold(){return false;},
    status(){
      indicator();
      radiusLabels();
      const good=valid();
      const status=$("av-stat");
      status.className="av-stat "+(AV.alarmOn?"alarm":"watch");
      status.textContent=AV.alarmOn?tr("TESTALARM","TEST ALERT"):started()?"TEST · "+droneRadiusM+" m":tr("HYBRID · Test aus","HYBRID · Test off");
      const targets=(AV.lastPlanes||[]).filter(a=>!a.test);
      const air=targets.filter(t=>Number.isFinite(t.alt_baro)||t.alt_baro!=="ground"&&Number.isFinite(t.alt_geom)).length;
      const ground=groundCount;
      const other=targets.length-air-(surface?ground:0);
      $("live").className=good?"ok":"off";
      $("live").textContent=good?"ADS-B LIVE":updated?tr("ADS-B offline","ADS-B offline"):"ADS-B …";
      $("feed").textContent=good?
        (air+other ? air+tr(" in der Luft"," airborne")+(other?" · "+other+" ?":"") : tr("0 in der Luft","0 airborne"))+" · "+AV.provider+(overview?" ↙":" ↗")
        :updated?tr("Keine aktuellen Daten","No current data"):tr("Verbinde …","Connecting …");
      $("ground").textContent=tr("Boden ","Ground ")+ground+(surface?" ✓":"");
      $("feed").title=tr("Alle ADS-B-Ziele im Umkreis von 18,5 km anzeigen","Show full 18.5 km range");
      $("sims").textContent=show?tr("2 Testdrohnen ✓","2 test drones ✓"):tr("Testdrohnen aus","Test drones off");
      receiver.textContent=tr("Empfänger →","Receiver →");
      avLayoutBars();
      const zoom=document.querySelector("#alarm-map .leaflet-top.leaflet-left");
      if (zoom) {
        const panelBottom = $("av-topbar").offsetHeight + $("av-bars").offsetHeight;
        zoom.style.top = Math.max(0, panelBottom - $("alarm-map").offsetTop) + "px";
      }
    },
    popup(a,km){
      const label = a.test ? [tr("Testdrohne ","Test drone ")+a.key.slice(-1),a.feeds,a.heightM+" m "+tr("über Start","above launch")] :
        [a.flight||a.hex,"ADS-B · "+AV.provider,a.alt_baro==="ground"?tr("Am Boden","On ground"):Number.isFinite(a.alt_baro)?a.alt_baro+" ft BARO":Number.isFinite(a.alt_geom)?a.alt_geom+" ft GEO":"–"];
      label.push(km.toFixed(2)+" km",Math.max(0,Math.round((Date.now()-a.observedAtMs)/1000))+" s");
      return label.map(escapeHtml).join(" · ");
    },
  };
})();

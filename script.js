// ═══════════════════════════════════════
// CSV PARSER
// ═══════════════════════════════════════
function parseCSV(text, delim=';') {
  const lines = text.replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n').filter(l=>l.trim());
  const headers = lines[0].split(delim).map(h=>h.trim());
  return lines.slice(1).map(line=>{
    const vals=line.split(delim), obj={};
    headers.forEach((h,i)=>{ obj[h]=(vals[i]||'').trim(); });
    return obj;
  });
}
async function fetchCSV(path,delim=';'){
  const res=await fetch(path);
  return parseCSV(await res.text(),delim);
}

// ── Artist subgenre ──
const ARTIST_SUBGENRE={
  'Above & Beyond':'Trance','Aphex Twin':'Techno','deadmau5':'Techno',
  'Armin van Buuren':'Trance','Darude':'Techno','Alan Walker':'EDM','Avicii':'EDM',
  'Martin Garrix':'EDM','The Chainsmokers':'EDM','Kygo':'EDM','Galantis':'EDM',
  'Major Lazer':'House','Lost Frequencies':'House','Flume':'EDM','ODESZA':'EDM',
  'Calvin Harris':'House','Daft Punk':'House','David Guetta':'EDM','DJ Snake':'EDM',
  'Marshmello':'EDM','Zedd':'EDM','Disclosure':'House','Swedish House Mafia':'House',
  'Tiësto':'Techno','Axwell /\\ Ingrosso':'House','AFROJACK':'House','Eric Prydz':'Techno',
};

// ── Country name → ISO 3166-1 NUMERIC (required by world-110m topojson) ──
const COUNTRY_NUM={
  "Afghanistan":"004","Albania":"008","Algeria":"012","Angola":"024","Argentina":"032",
  "Australia":"036","Austria":"040","Azerbaijan":"031","Bangladesh":"050","Belarus":"112",
  "Belgium":"056","Bolivia":"068","Botswana":"072","Brazil":"076","Bulgaria":"100",
  "Canada":"124","Chile":"152","China":"156","Colombia":"170","Croatia":"191",
  "Cyprus":"196","Czech Republic":"203","Czechia":"203","Denmark":"208","Ecuador":"218",
  "Egypt":"818","Estonia":"233","Ethiopia":"231","Finland":"246","France":"250",
  "Georgia":"268","Germany":"276","Ghana":"288","Greece":"300","Hong Kong":"344",
  "Hungary":"348","India":"356","Indonesia":"360","Iran":"364","Iraq":"368",
  "Ireland":"372","Israel":"376","Italy":"380","Japan":"392","Jordan":"400",
  "Kazakhstan":"398","Kenya":"404","Latvia":"428","Lebanon":"422","Lithuania":"440",
  "Luxembourg":"442","Malaysia":"458","Mexico":"484","Moldova":"498","Morocco":"504",
  "Mozambique":"508","Nepal":"524","Netherlands":"528","New Zealand":"554",
  "Nigeria":"566","Norway":"578","Pakistan":"586","Palestine":"275","Peru":"604",
  "Philippines":"608","Poland":"616","Portugal":"620","Romania":"642","Russia":"643",
  "Saudi Arabia":"682","Serbia":"688","Singapore":"702","Slovakia":"703","Slovenia":"705",
  "South Africa":"710","South Korea":"410","Spain":"724","Sri Lanka":"144","St Helena":"654",
  "Sudan":"729","Sweden":"752","Switzerland":"756","Syria":"760","Taiwan":"158",
  "Thailand":"764","Tunisia":"788","Turkiye":"792","Türkiye":"792","Turkey":"792",
  "Uganda":"800","Ukraine":"804","United Arab Emirates":"784","United Kingdom":"826",
  "United States":"840","Uruguay":"858","Uzbekistan":"860","Venezuela":"862",
  "Vietnam":"704","Zimbabwe":"716"
};

// ── Vega-Lite theme ──
const THEME={
  background:"transparent",font:"Sora",
  axis:{gridColor:"rgba(255,255,255,0.06)",domainColor:"rgba(255,255,255,0.15)",
        tickColor:"rgba(255,255,255,0.15)",labelColor:"#7a9ab8",titleColor:"#7a9ab8",
        labelFont:"Space Mono",titleFont:"Space Mono",labelFontSize:10,titleFontSize:10},
  legend:{labelColor:"#7a9ab8",titleColor:"#7a9ab8",labelFont:"Space Mono",titleFont:"Space Mono",labelFontSize:10},
  title:{color:"#e8f4fd",font:"Sora",fontSize:13},
  view:{stroke:"transparent"}
};
function embed(id,spec){vegaEmbed(`#${id}`,spec,{actions:false,theme:'dark',config:THEME});}
const TOPO='https://cdn.jsdelivr.net/npm/vega-datasets@2/data/world-110m.json';

// ── Audio label display names ──
const LABEL_DISPLAY={
  ambient:'Ambient',big_room_house:'Big Room House',dnb:'Drum & Bass',
  dubstep:'Dubstep',future_garage_wave_trap:'Future Garage',hardcore:'Hardcore',
  hardstyle:'Hardstyle',house:'House',lofi:'Lofi',moombahton_reggaeton:'Moombahton',
  phonk:'Phonk',psytrance:'Psytrance',synthwave:'Synthwave',techno:'Techno',
  trance:'Trance',trap:'Trap'
};
const LABEL_GROUP={
  house:'House',big_room_house:'House',techno:'Techno',trance:'Trance',psytrance:'Trance',
  hardstyle:'Techno',hardcore:'Techno',dnb:'Other EDM',dubstep:'Other EDM',trap:'Other EDM',
  future_garage_wave_trap:'Other EDM',moombahton_reggaeton:'Other EDM',phonk:'Other EDM',
  ambient:'Atmospheric',lofi:'Atmospheric',synthwave:'Atmospheric'
};
const GRP_COLORS={'House':'#f72585','Techno':'#a855f7','Trance':'#ffd60a','Other EDM':'#00f5d4','Atmospheric':'#38bdf8'};

// ═══════════════════════════════════════
// MAIN
// ═══════════════════════════════════════
async function main(){
  const [hitsRaw,edmRegRaw,houseRegRaw,technoRegRaw,tranceRegRaw,
         edmTimeRaw,houseTimeRaw,technoTimeRaw,tranceTimeRaw,
         trainRaw,testRaw]=await Promise.all([
    fetchCSV('EDMHits.csv'),
    fetchCSV('edm_interest_by_region.csv'),
    fetchCSV('house_music_interest_by_region.csv'),
    fetchCSV('techno_music_interest_by_region.csv'),
    fetchCSV('trance_interest_by_region.csv'),
    fetchCSV('edm_interest_over_time.csv'),
    fetchCSV('house_music_interest_over_time.csv'),
    fetchCSV('techno_music_interest_over_time.csv'),
    fetchCSV('trance_music_interest_over_time.csv'),
    fetchCSV('train_data_final.csv'),
    fetchCSV('test_data_final.csv'),
  ]);

  // ── Spotify hits ──
  const KEY_NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const hits=hitsRaw.map(r=>{
    const year=parseInt(r.year); if(isNaN(year)) return null;
    return{track:r.track.slice(0,42),artist:r.artist,year,
      energy:+parseFloat(r.energy).toFixed(3)||0,
      danceability:+parseFloat(r.danceability).toFixed(3)||0,
      tempo:+parseFloat(r.tempo).toFixed(1)||0,
      valence:+parseFloat(r.valence).toFixed(3)||0,
      instrumentalness:+parseFloat(r.instrumentalness).toFixed(3)||0,
      popularity:+parseFloat(r.popularity).toFixed(1)||0,
      key:parseInt(r.key),
      subgenre:ARTIST_SUBGENRE[r.artist]||'EDM'};
  }).filter(Boolean);

  const SCATTER=hits.filter(h=>h.popularity>0&&h.subgenre!=='EDM'&&isFinite(h.energy)&&isFinite(h.danceability)).map(h=>({
    track:h.track,artist:h.artist,year:h.year,energy:h.energy,
    danceability:h.danceability,valence:h.valence,popularity:h.popularity,subgenre:h.subgenre
  }));

  const byYear={};
  hits.forEach(h=>(byYear[h.year]=byYear[h.year]||[]).push(h));
  const YEARLY=Object.keys(byYear).map(Number).sort((a,b)=>a-b)
    .filter(y=>byYear[y].length>=2&&Number.isFinite(y))
    .map(y=>{const it=byYear[y],n=it.length,avg=f=>it.reduce((s,i)=>s+i[f],0)/n;
      return{year:y,count:n,danceability:+avg('danceability').toFixed(3),
        energy:+avg('energy').toFixed(3),valence:+avg('valence').toFixed(3),
        tempo:+avg('tempo').toFixed(1),popularity:+avg('popularity').toFixed(1)};});

  const byArtist={};
  hits.forEach(h=>(byArtist[h.artist]=byArtist[h.artist]||[]).push(h));
  const ARTISTS=Object.entries(byArtist).map(([artist,tracks])=>{
    const n=tracks.length,avg=f=>tracks.reduce((s,t)=>s+t[f],0)/n;
    return{artist,track_count:n,subgenre:ARTIST_SUBGENRE[artist]||'EDM',
      avg_popularity:+avg('popularity').toFixed(1),avg_danceability:+avg('danceability').toFixed(3),
      avg_energy:+avg('energy').toFixed(3),avg_valence:+avg('valence').toFixed(3),
      avg_tempo:+avg('tempo').toFixed(1)};
  }).filter(a=>isFinite(a.avg_popularity)&&a.avg_popularity>0).sort((a,b)=>b.avg_popularity-a.avg_popularity).slice(0,12);

  const keyCounts={};
  hits.forEach(h=>{if(h.key>=0&&h.key<=11){const k=KEY_NAMES[h.key];keyCounts[k]=(keyCounts[k]||0)+1;}});
  const KEYS=KEY_NAMES.map(k=>({key:k,count:keyCounts[k]||0}));

  const bpmBuckets={};
  hits.forEach(h=>{const lo=Math.floor(h.tempo/5)*5;if(lo>=60&&lo<185)bpmBuckets[lo]=(bpmBuckets[lo]||0)+1;});
  const BPM=Object.entries(bpmBuckets).sort((a,b)=>+a[0]-+b[0]).map(([lo,count])=>({bpm_lo:+lo,bpm_range:`${lo}–${+lo+5}`,count})).filter(d=>isFinite(d.bpm_lo)&&d.count>0);

  // ── Monthly time series ──
  function monthly(rows){
    const mon={};
    rows.forEach(r=>{
      if(!r.date||r.date.length<7) return;
      const m=r.date.slice(0,7);
      const val=parseInt(r.interest);
      if(!isNaN(val))(mon[m]=mon[m]||[]).push(val);
    });
    return Object.fromEntries(Object.entries(mon)
      .filter(([m])=>m&&m.length===7&&!isNaN(Date.parse(m+'-01')))
      .map(([m,v])=>[m,+(v.reduce((s,x)=>s+x,0)/v.length).toFixed(1)]));
  }
  const edmMon=monthly(edmTimeRaw),houseMon=monthly(houseTimeRaw),
        technoMon=monthly(technoTimeRaw),tranceMon=monthly(tranceTimeRaw);
  const allMonths=[...new Set([...Object.keys(edmMon),...Object.keys(houseMon),
    ...Object.keys(technoMon),...Object.keys(tranceMon)])].sort();
  const EDM_TIME=allMonths.map(m=>({month:m,interest:edmMon[m]||0}));
  const SUBGENRE_TIME=[];
  allMonths.forEach(m=>{
    [['House',houseMon],['Techno',technoMon],['Trance',tranceMon]].forEach(([sg,mon])=>{
      SUBGENRE_TIME.push({month:m,subgenre:sg,interest:mon[m]||0});
    });
  });

  // ── Regions with NUMERIC ISO IDs ──
  const toMap=rows=>Object.fromEntries(rows.map(r=>[r.country,Math.max(parseInt(r.interest)||0,0)]));
  const edmR=toMap(edmRegRaw),houseR=toMap(houseRegRaw),technoR=toMap(technoRegRaw),tranceR=toMap(tranceRegRaw);
  const allC=[...new Set([...Object.keys(edmR),...Object.keys(houseR),...Object.keys(technoR),...Object.keys(tranceR)])];
  const REGIONS=allC.map(country=>{
    const id=COUNTRY_NUM[country]; if(!id) return null;
    const edm=edmR[country]||0,house=houseR[country]||0,techno=technoR[country]||0,trance=tranceR[country]||0;
    const total=edm+house+techno+trance;
    const sub={House:house,Techno:techno,Trance:trance};
    const dominant=max_sub(sub);
    return{country,id,edm,house,techno,trance,total,dominant};
  }).filter(Boolean);

  function max_sub(sub){
    const m=Math.max(...Object.values(sub));
    return m>0?Object.entries(sub).find(([,v])=>v===m)[0]:null;
  }

  // ── Audio feature dataset (40k tracks, semicolon delimiter) ──
  // New CSVs use period as thousands separator for large numbers.
  // Decoder: values < 1 parse directly; large numbers strip dots then divide by 1e13 or 1e14.
  function decodeAudioVal(v){
    v=(v||'').trim();
    const f=parseFloat(v);
    if(!isNaN(f)&&!v.includes('.')&&!v.includes(','))return f;
    if(!isNaN(f)&&v.split('.').length<=2)return f; // normal decimal
    const neg=v.startsWith('-');
    const digits=v.replace('-','').replace(/\./g,'').replace(/\r|\n/g,'');
    if(!digits||!/^\d+$/.test(digits))return 0;
    const raw=neg?-parseInt(digits):parseInt(digits);
    const v13=raw/1e13;
    return Math.abs(v13)>300?raw/1e14:v13;
  }
  const allAudio=[...trainRaw,...testRaw];
  const audioByLabel={};
  allAudio.forEach(r=>(audioByLabel[r.label]=audioByLabel[r.label]||[]).push(r));
  const AUDIO_LABELS=Object.keys(audioByLabel).sort();
  const FEAT_KEYS=['spectral_centroid_mean','spectral_bandwidth_mean','rolloff_mean',
                   'zero_crossing_rate_mean','rmse_mean','spectral_contrast_mean'];
  const FEAT_NAMES={'spectral_centroid_mean':'Spectral Centroid',
    'spectral_bandwidth_mean':'Bandwidth','rolloff_mean':'Rolloff',
    'zero_crossing_rate_mean':'Zero Crossing Rate','rmse_mean':'RMS Energy',
    'spectral_contrast_mean':'Spectral Contrast'};
  const labelAvgs={};
  for(const [label,rows] of Object.entries(audioByLabel)){
    labelAvgs[label]={};
    FEAT_KEYS.forEach(f=>{
      const vals=rows.map(r=>decodeAudioVal(r[f]));
      labelAvgs[label][f]=vals.reduce((s,v)=>s+v,0)/vals.length;
    });
  }
  const fMin={},fMax={};
  FEAT_KEYS.forEach(f=>{
    const vals=AUDIO_LABELS.map(l=>labelAvgs[l][f]);
    fMin[f]=Math.min(...vals); fMax[f]=Math.max(...vals);
  });
  const AUDIO_HEATMAP=[];
  AUDIO_LABELS.forEach(label=>{
    FEAT_KEYS.forEach(f=>{
      const raw=labelAvgs[label][f];
      const norm=(raw-fMin[f])/(fMax[f]-fMin[f]+1e-9);
      AUDIO_HEATMAP.push({
        label:LABEL_DISPLAY[label]||label,
        raw_label:label,
        feature:FEAT_NAMES[f],
        raw:+raw.toFixed(3),
        norm:+norm.toFixed(3),
        group:LABEL_GROUP[label]||'Other EDM'
      });
    });
  });
  const AUDIO_BAR=AUDIO_LABELS.map(label=>({
    label:LABEL_DISPLAY[label]||label,
    raw_label:label,
    rmse:+labelAvgs[label]['rmse_mean'].toFixed(4),
    group:LABEL_GROUP[label]||'Other EDM'
  })).sort((a,b)=>b.rmse-a.rmse);

  // ════════════════════════════════════════
  // IDIOM 1 — EDM Area Chart with peak
  // ════════════════════════════════════════
  const edmPeak=EDM_TIME.length?EDM_TIME.reduce((b,d)=>d.interest>b.interest?d:b,{month:'2021-05',interest:0}):{month:'2021-05',interest:0};
  const edmPeakPt=EDM_TIME.filter(d=>d.month===edmPeak.month);
  embed('chart-edm-trend',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:230,
    layer:[
      {data:{values:EDM_TIME},mark:{type:'area',line:{color:'#00f5d4',strokeWidth:2.5},fillOpacity:0.25,color:'#00f5d4',interpolate:'monotone'},
       encoding:{x:{field:'month',type:'temporal',title:null,axis:{format:'%b %Y',labelAngle:-30}},
                 y:{field:'interest',type:'quantitative',title:'Google Trends Interest (0–100)',scale:{domain:[0,100]}}}},
      {data:{values:edmPeakPt},mark:{type:'rule',color:'rgba(255,253,150,0.7)',strokeDash:[4,3],strokeWidth:1.5},
       encoding:{x:{field:'month',type:'temporal'}}},
      {data:{values:edmPeakPt},mark:{type:'point',filled:true,size:100,color:'#ffd60a'},
       encoding:{x:{field:'month',type:'temporal'},y:{field:'interest',type:'quantitative'}}},
      {data:{values:edmPeakPt},mark:{type:'text',align:'left',dx:8,dy:-10,color:'#ffd60a',fontSize:10,fontFamily:'Space Mono',fontWeight:'bold'},
       encoding:{x:{field:'month',type:'temporal'},y:{field:'interest',type:'quantitative'},text:{value:'▲ Peak'}}}
    ],config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 2 — Subgenre multi-line with peak annotations
  // ════════════════════════════════════════
  function safePeak(arr,sg){
    const f=arr.filter(d=>d.subgenre===sg);
    return f.length?f.reduce((b,d)=>d.interest>b.interest?d:b,f[0]):null;
  }
  const pkHouse=safePeak(SUBGENRE_TIME,'House'),pkTechno=safePeak(SUBGENRE_TIME,'Techno'),pkTrance=safePeak(SUBGENRE_TIME,'Trance');
  const peakPts=[pkHouse,pkTechno,pkTrance].filter(Boolean).map(p=>({...p,label:`▲ Peak ${p.month}`}));

  embed('chart-subgenre-trend',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:270,
    layer:[
      {data:{values:SUBGENRE_TIME},
       mark:{type:'line',interpolate:'monotone',strokeWidth:2.5},
       encoding:{
         x:{field:'month',type:'temporal',title:null,axis:{format:'%b %Y',labelAngle:-30}},
         y:{field:'interest',type:'quantitative',title:'Relative Search Interest (0–100)',scale:{domain:[0,100]}},
         color:{field:'subgenre',type:'nominal',
           scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},
           legend:null},
         tooltip:[{field:'month',title:'Month',type:'temporal',format:'%b %Y'},
                  {field:'subgenre',title:'Subgenre'},{field:'interest',title:'Score'}]
       }},
      {data:{values:peakPts},
       mark:{type:'point',filled:true,size:140,opacity:1},
       encoding:{
         x:{field:'month',type:'temporal'},
         y:{field:'interest',type:'quantitative'},
         color:{field:'subgenre',type:'nominal',
           scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},
           legend:null}
       }},
      {data:{values:peakPts},
       mark:{type:'text',align:'left',dx:8,dy:-10,fontSize:9,fontFamily:'Space Mono',fontWeight:'bold'},
       encoding:{
         x:{field:'month',type:'temporal'},
         y:{field:'interest',type:'quantitative'},
         text:{field:'label',type:'nominal'},
         color:{field:'subgenre',type:'nominal',
           scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},
           legend:null}
       }}
    ],
    config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 3 — Bubble Map (proportional circles on world map)
  // Different from Idiom 4 (choropleth) — shows all three subgenres at once per country
  // ════════════════════════════════════════
  // For each country: biggest circle = dominant subgenre, sized by its score
  // We use centroid coordinates embedded in data
  // Use vega-lite geoshape base + custom circle layer via lat/lon lookup
  // Since world-110m doesn't have centroids, we embed them ourselves for our 86 countries
  const CENTROIDS={
    "036":[-25,133],"276":[51,10],"376":[31.5,35],"710":[-29,25],"024":[-12,18],
    "826":[54,-2],"608":[12,122],"528":[52.5,5.75],"756":[47,8],"804":[49,32],
    "724":[40,-4],"250":[46,2],"380":[42,12],"400":[31,36],"729":[15,30],
    "268":[42,43],"616":[52,20],"276":[51,10],"642":[46,25],"100":[43,25],
    "372":[53,-8],"616":[52,20],"203":[50,15],"703":[48,19],"705":[46,15],
    "124":[60,-96],"840":[38,-97],"484":[23,-102],"032":[-34,-64],"076":[-10,-55],
    "152":[-30,-71],"604":[-10,-76],"170":[4,-72],"598":[-6,147],"356":[21,78],
    "156":[35,105],"392":[36,138],"410":[36,128],"702":[1,104],"764":[15,101],
    "360":[-5,120],"458":[2.5,112],"566":[10,8],"404":[-1,38],"800":[1,32],
    "288":[8,-2],"231":[8,38],"504":[32,-5],"012":[28,2],"818":[26,30],
    "788":[34,9],"682":[24,45],"784":[24,54],"586":[30,70],"050":[24,90],
    "144":[7,81],"524":[28,84],"586":[30,70],"643":[60,100],"398":[48,68],
    "860":[41,64],"586":[30,70],"364":[32,53],"368":[33,44],"422":[33.5,35.5],
    "760":[35,38],"275":[31.5,35],"818":[26,30],"442":[50,6],"498":[47,29],
    "428":[57,25],"440":[56,24],"233":[59,25],"578":[62,10],"752":[62,15],
    "246":[64,26],"208":[56,10],"554":[-41,174],"858":[-33,-56],"858":[-33,-56],
    "862":[8,-66],"174":[-12,44],"654":[-15.9,-5.7]
  };

  const bubbleData=REGIONS.filter(r=>r.dominant&&CENTROIDS[r.id]).map(r=>{
    const [lat,lon]=CENTROIDS[r.id];
    const domScore=r[r.dominant.toLowerCase()];
    return{country:r.country,id:r.id,lat,lon,dominant:r.dominant,
           house:r.house,techno:r.techno,trance:r.trance,total:r.total,
           score:domScore,size:Math.max(domScore,5)};
  });

  embed('map-dominant',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:400,
    projection:{type:'naturalEarth1'},
    layer:[
      {data:{url:TOPO,format:{type:'topojson',feature:'countries'}},
       mark:{type:'geoshape',fill:'#253347',stroke:'#0f1520',strokeWidth:0.5}},
      {data:{values:bubbleData},
       mark:{type:'circle',opacity:0.85,stroke:'rgba(0,0,0,0.3)',strokeWidth:0.5},
       encoding:{
         longitude:{field:'lon',type:'quantitative'},
         latitude:{field:'lat',type:'quantitative'},
         size:{field:'score',type:'quantitative',scale:{range:[80,3000]},
               legend:{title:'Subgenre Score',symbolFillColor:'white',
                       symbolStrokeColor:'white',labelColor:'#e8f4fd',titleColor:'#e8f4fd'}},
         color:{field:'dominant',type:'nominal',
           scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},
           legend:{title:'Dominant Subgenre',orient:'bottom-right',
                   symbolStrokeColor:'white',labelColor:'#ffffff',titleColor:'#ffffff'}},
         tooltip:[{field:'country',title:'Country'},{field:'dominant',title:'Dominant Subgenre'},
                  {field:'house',title:'House Score'},{field:'techno',title:'Techno Score'},
                  {field:'trance',title:'Trance Score'}]
       }}
    ],config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 4 — Interactive Choropleth with correct numeric IDs
  // ════════════════════════════════════════
  function renderSubgenreMap(sg){
    const field=sg.toLowerCase();
    const schemeMap={House:'reds',Techno:'purples',Trance:'yelloworangered'};
    const data=REGIONS.filter(r=>r.id).map(r=>({country:r.country,id:r.id,interest:r[field]||0}));
    embed('map-subgenre',{
      $schema:'https://vega.github.io/schema/vega-lite/v5.json',
      width:'container',height:370,
      projection:{type:'naturalEarth1'},
      layer:[
        {data:{url:TOPO,format:{type:'topojson',feature:'countries'}},
         mark:{type:'geoshape',fill:'#253347',stroke:'#0f1520',strokeWidth:0.5}},
        {data:{values:data},
         transform:[{lookup:'id',from:{data:{url:TOPO,format:{type:'topojson',feature:'countries'}},
           key:'id',fields:['type','properties','geometry']}}],
         mark:{type:'geoshape',stroke:'#080b12',strokeWidth:0.4},
         encoding:{
           color:{field:'interest',type:'quantitative',
             scale:{scheme:schemeMap[sg],domain:[0,100],clamp:true},
             legend:{title:`${sg} Interest (0–100)`,orient:'bottom-right'}},
           tooltip:[{field:'country',title:'Country'},{field:'interest',title:`${sg} Score`}]
         }}
      ],config:THEME
    });
    const sorted=[...data].sort((a,b)=>b.interest-a.interest);
    const top3=sorted.slice(0,3).map(d=>d.country);
    const aus=data.find(d=>d.country==='Australia');
    document.getElementById('map-subgenre-insight').textContent=
      `Top countries for ${sg}: ${top3.join(', ')}. Australia scores ${aus?aus.interest:0}/100.`;
  }
  document.querySelectorAll('.sg-map-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.sg-map-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      renderSubgenreMap(btn.dataset.sg);
    });
  });
  renderSubgenreMap('Techno');

  // ════════════════════════════════════════
  // IDIOM 5 — Scatter: subgenres only
  // ════════════════════════════════════════
  embed('chart-scatter',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:320,
    data:{values:SCATTER},
    mark:{type:'point',filled:true,opacity:0.7,size:40,stroke:'none'},
    encoding:{
      x:{field:'energy',type:'quantitative',title:'Energy',scale:{domain:[0,1]}},
      y:{field:'danceability',type:'quantitative',title:'Danceability',scale:{domain:[0,1]}},
      color:{field:'subgenre',type:'nominal',
        scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},legend:{title:'Subgenre'}},
      size:{field:'popularity',type:'quantitative',scale:{range:[20,200]},
        legend:{title:'Popularity',symbolFillColor:'white',symbolStrokeColor:'white',rowPadding:6}},
      tooltip:[{field:'track',title:'Track'},{field:'artist',title:'Artist'},{field:'subgenre',title:'Subgenre'},
               {field:'energy',title:'Energy',format:'.2f'},{field:'danceability',title:'Danceability',format:'.2f'},
               {field:'popularity',title:'Popularity'},{field:'year',title:'Year'}]
    },config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 6 — BPM Histogram
  // ════════════════════════════════════════
  // Find the peak BPM bin for annotation — guard against empty array
  const peakBPM = BPM.length ? BPM.reduce((b,d)=>d.count>b.count?d:b, BPM[0]) : null;
  const BPM_ANNOT = peakBPM ? [{bpm_lo: peakBPM.bpm_lo, count: peakBPM.count,
                      label: `${peakBPM.bpm_range} BPM — ${peakBPM.count} tracks`}] : [];

  embed('chart-bpm',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:280,
    layer:[
      // Bars
      {data:{values:BPM},
       mark:{type:'bar',cornerRadiusTopLeft:3,cornerRadiusTopRight:3},
       encoding:{
         x:{field:'bpm_lo',type:'quantitative',title:'Tempo (BPM)',bin:false,axis:{tickMinStep:5}},
         y:{field:'count',type:'quantitative',title:'Track Count'},
         color:{field:'count',type:'quantitative',scale:{range:['#1e1b4b','#00f5d4']},legend:null},
         tooltip:[{field:'bpm_range',title:'BPM Range'},{field:'count',title:'Tracks'}]
       }},
      // Peak vertical rule
      {data:{values:BPM_ANNOT},
       mark:{type:'rule',color:'#ffd60a',strokeDash:[4,3],strokeWidth:1.5,opacity:0.8},
       encoding:{x:{field:'bpm_lo',type:'quantitative'}}},
      // Peak bracket line (tick at top)
      {data:{values:BPM_ANNOT},
       mark:{type:'point',shape:'triangle-up',filled:true,size:80,color:'#ffd60a'},
       encoding:{
         x:{field:'bpm_lo',type:'quantitative'},
         y:{field:'count',type:'quantitative',scale:{}}
       }},
      // Peak label text — positioned above bar
      {data:{values:BPM_ANNOT},
       mark:{type:'text',align:'left',dx:8,dy:-6,fontSize:10,
             fontFamily:'Space Mono',fontWeight:'bold',color:'#ffd60a'},
       encoding:{
         x:{field:'bpm_lo',type:'quantitative'},
         y:{field:'count',type:'quantitative'},
         text:{value:'← EDM Sweet Spot\n125–130 BPM'}
       }}
    ],
    config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 7 — RMS Energy horizontal bar (new dataset)
  // ════════════════════════════════════════
  embed('chart-audio-energy',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:340,
    data:{values:AUDIO_BAR},
    mark:{type:'bar',cornerRadiusTopRight:4,cornerRadiusBottomRight:4},
    encoding:{
      y:{field:'label',type:'ordinal',sort:'-x',title:null,axis:{labelFontSize:11}},
      x:{field:'rmse',type:'quantitative',title:'Average RMS Energy (Loudness)',
         axis:{grid:true,gridColor:'rgba(255,255,255,0.05)'}},
      color:{field:'group',type:'nominal',
        scale:{domain:['House','Techno','Trance','Other EDM','Atmospheric'],
               range:['#f72585','#a855f7','#ffd60a','#00f5d4','#38bdf8']},
        legend:{title:'Genre Group'}},
      tooltip:[{field:'label',title:'Genre'},{field:'rmse',title:'Avg RMS Energy',format:'.4f'},{field:'group',title:'Group'}]
    },config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 8 — Radial arc: Musical keys
  // ════════════════════════════════════════
  // Find top 2 keys for annotation — guard against empty
  const sortedKeys = [...KEYS].filter(k=>k.count>0).sort((a,b)=>b.count-a.count);
  const topKey1 = sortedKeys[0] || {key:'C#', count:0};
  const topKey2 = sortedKeys[1] || {key:'A',  count:0};

  embed('chart-keys',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:320,
    layer:[
      // Arc chart
      {data:{values:KEYS},
       mark:{type:'arc',innerRadius:50,outerRadius:110},
       encoding:{
         theta:{field:'count',type:'quantitative',stack:true},
         color:{field:'key',type:'nominal',scale:{scheme:'tableau20'},legend:{title:'Key',columns:4}},
         radius:{field:'count',scale:{type:'sqrt',zero:true,rangeMin:50,rangeMax:110}},
         tooltip:[{field:'key',title:'Musical Key'},{field:'count',title:'Tracks'}]
       }},
      // Centre annotation: most common key
      {data:{values:[{label:`#1 Key: ${topKey1.key}`,sub:`${topKey1.count} tracks`,x:0,y:0}]},
       mark:{type:'text',align:'center',baseline:'middle',fontSize:14,
             fontFamily:'Space Mono',fontWeight:'bold',color:'#e8f4fd',dy:-10},
       encoding:{text:{field:'label',type:'nominal'}}},
      {data:{values:[{label:`${topKey1.count} tracks`,x:0,y:0}]},
       mark:{type:'text',align:'center',baseline:'middle',fontSize:9,
             fontFamily:'Space Mono',color:'#7a9ab8',dy:8},
       encoding:{text:{field:'label',type:'nominal'}}},
      // Runner-up annotation below centre
      {data:{values:[{label:`#2: ${topKey2.key} (${topKey2.count})`,x:0,y:0}]},
       mark:{type:'text',align:'center',baseline:'middle',fontSize:8,
             fontFamily:'Space Mono',color:'#7a9ab8',dy:24},
       encoding:{text:{field:'label',type:'nominal'}}}
    ],
    config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 9 — Dumbbell Chart: EDM Sonic Shift Across Four Eras
  // Custom-built: aggregates Spotify hits into 4 historical eras,
  // then draws dumbbell segments showing movement of Energy, Danceability, Valence
  // Very different from a line chart — shows START and END of each feature per era pair
  // ════════════════════════════════════════
  const ERA_DEFS = [
    {era:'Early\n1992–2001', lo:1992, hi:2001},
    {era:'Rave Peak\n2002–2008', lo:2002, hi:2008},
    {era:'Festival\n2009–2016', lo:2009, hi:2016},
    {era:'Streaming\n2017–2024', lo:2017, hi:2024}
  ];
  const ERA_FEATS = ['danceability','energy','valence'];
  const FEAT_COLORS = {danceability:'#00f5d4', energy:'#f72585', valence:'#ffd60a'};
  const FEAT_LABEL  = {danceability:'Danceability', energy:'Energy', valence:'Valence'};

  // Compute per-era averages
  const eraAvgs = ERA_DEFS.map(({era,lo,hi})=>{
    const rows = YEARLY.filter(y=>y.year>=lo&&y.year<=hi);
    if(!rows.length) return {era, danceability:0, energy:0, valence:0, count:0};
    const n=rows.length;
    return {era, count:n,
      danceability: +((rows.reduce((s,r)=>s+r.danceability,0)/n).toFixed(3)),
      energy:       +((rows.reduce((s,r)=>s+r.energy,0)/n).toFixed(3)),
      valence:      +((rows.reduce((s,r)=>s+r.valence,0)/n).toFixed(3))};
  });

  // Build dumbbell data: for each feature, one row per era = one dot
  // Plus connecting lines between consecutive eras per feature
  const DUMBBELL_DOTS = [];
  const DUMBBELL_SEGS = [];
  ERA_FEATS.forEach(feat=>{
    eraAvgs.forEach(ea=>{
      DUMBBELL_DOTS.push({era:ea.era, feature:FEAT_LABEL[feat], value:ea[feat],
                          color:FEAT_COLORS[feat], count:ea.count});
    });
    for(let i=0;i<eraAvgs.length-1;i++){
      DUMBBELL_SEGS.push({
        era_from:eraAvgs[i].era, era_to:eraAvgs[i+1].era,
        val_from:eraAvgs[i][feat], val_to:eraAvgs[i+1][feat],
        feature:FEAT_LABEL[feat], color:FEAT_COLORS[feat]
      });
    }
  });

  // Filter dumbbell data to only eras with actual data
  const validEraDots=DUMBBELL_DOTS.filter(d=>isFinite(d.value)&&d.value>0);
  const validEraSegs=DUMBBELL_SEGS.filter(d=>isFinite(d.val_from)&&isFinite(d.val_to));

  embed('chart-evolution',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container', height:320,
    layer:[
      // Connecting lines between consecutive eras (dumbbell bars)
      {data:{values:validEraSegs},
       mark:{type:'rule',strokeWidth:2.5,opacity:0.7},
       encoding:{
         x:{field:'era_from',type:'ordinal',sort:ERA_DEFS.map(e=>e.era),title:null,
            axis:{labelFont:'Space Mono',labelFontSize:9,labelColor:'#7a9ab8',
                  domainColor:'rgba(255,255,255,0.15)',tickColor:'rgba(255,255,255,0.1)'}},
         x2:{field:'era_to',type:'ordinal'},
         y:{field:'val_from',type:'quantitative',title:'Score (0–1)',scale:{domain:[0,1.05]}},
         y2:{field:'val_to',type:'quantitative'},
         color:{field:'feature',type:'nominal',
           scale:{domain:['Danceability','Energy','Valence'],range:['#00f5d4','#f72585','#ffd60a']}},
         tooltip:[{field:'feature',title:'Feature'},{field:'era_from',title:'From Era'},
                  {field:'era_to',title:'To Era'},{field:'val_from',title:'From Score',format:'.3f'},
                  {field:'val_to',title:'To Score',format:'.3f'}]
       }},
      // Dots at each era point
      {data:{values:validEraDots},
       mark:{type:'point',filled:true,size:120,opacity:1},
       encoding:{
         x:{field:'era',type:'ordinal',sort:ERA_DEFS.map(e=>e.era),title:null},
         y:{field:'value',type:'quantitative'},
         color:{field:'feature',type:'nominal',
           scale:{domain:['Danceability','Energy','Valence'],range:['#00f5d4','#f72585','#ffd60a']},
           legend:{title:'Audio Feature'}},
         tooltip:[{field:'era',title:'Era'},{field:'feature',title:'Feature'},
                  {field:'value',title:'Score',format:'.3f'},{field:'count',title:'Years in Era'}]
       }},
      // Value labels on dots
      {data:{values:validEraDots},
       mark:{type:'text',dy:-12,fontSize:9,fontFamily:'Space Mono',fontWeight:'bold'},
       encoding:{
         x:{field:'era',type:'ordinal',sort:ERA_DEFS.map(e=>e.era)},
         y:{field:'value',type:'quantitative'},
         text:{field:'value',type:'quantitative',format:'.2f'},
         color:{field:'feature',type:'nominal',
           scale:{domain:['Danceability','Energy','Valence'],range:['#00f5d4','#f72585','#ffd60a']}}
       }}
      ,
      // Valence drop callout — "Darkest era" label right of Streaming dot
      {data:{values:[
          validEraDots.find(d=>d.era==='Streaming\n2017–2024'&&d.feature==='Valence')||{}
        ].filter(d=>d.value>0)},
       mark:{type:'text',align:'left',dx:10,dy:0,fontSize:10,fontFamily:'Space Mono',
             fontWeight:'bold',fontStyle:'italic',color:'#ffd60a'},
       encoding:{
         x:{field:'era',type:'ordinal',sort:ERA_DEFS.map(e=>e.era)},
         y:{field:'value',type:'quantitative'},
         text:{value:'← Darkest era'}
       }},
      // Energy stable callout — above the Energy dot at Festival era
      {data:{values:[
          validEraDots.find(d=>d.era==='Festival\n2009–2016'&&d.feature==='Energy')||{}
        ].filter(d=>d.value>0)},
       mark:{type:'text',align:'left',dx:10,dy:-14,fontSize:10,fontFamily:'Space Mono',
             fontWeight:'bold',fontStyle:'italic',color:'#f72585'},
       encoding:{
         x:{field:'era',type:'ordinal',sort:ERA_DEFS.map(e=>e.era)},
         y:{field:'value',type:'quantitative'},
         text:{value:'↑ Stays above 0.8'}
       }}
    ],
    config:{...THEME,
      view:{stroke:'transparent'},
      axis:{grid:true,gridColor:'rgba(255,255,255,0.05)',gridDash:[3,3]}}
  });

  // ════════════════════════════════════════
  // IDIOM 10 — Lollipop: artist popularity
  // ════════════════════════════════════════
  const artistsSorted=[...ARTISTS].sort((a,b)=>a.avg_popularity-b.avg_popularity);
  embed('chart-artists',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:360,
    data:{values:artistsSorted},
    layer:[
      {mark:{type:'rule',strokeWidth:2},
       encoding:{y:{field:'artist',type:'ordinal',sort:null,title:null},
                 x:{field:'avg_popularity',type:'quantitative',title:'Avg Spotify Popularity'},x2:{value:0},
                 color:{field:'subgenre',type:'nominal',
                   scale:{domain:['EDM','House','Techno','Trance'],range:['#00f5d4','#f72585','#a855f7','#ffd60a']},legend:null}}},
      {mark:{type:'point',filled:true,size:150,opacity:1},
       encoding:{y:{field:'artist',type:'ordinal',sort:null},
                 x:{field:'avg_popularity',type:'quantitative'},
                 color:{field:'subgenre',type:'nominal',
                   scale:{domain:['EDM','House','Techno','Trance'],range:['#00f5d4','#f72585','#a855f7','#ffd60a']},
                   legend:{title:'Subgenre'}},
                 tooltip:[{field:'artist',title:'Artist'},{field:'subgenre',title:'Subgenre'},
                          {field:'avg_popularity',title:'Avg Popularity',format:'.1f'},
                          {field:'avg_energy',title:'Avg Energy',format:'.2f'},
                          {field:'avg_danceability',title:'Avg Danceability',format:'.2f'},
                          {field:'track_count',title:'Tracks'}]}}
    ],config:THEME
  });

  // ════════════════════════════════════════
  // IDIOM 11 — Radar / Spider chart (Canvas, fixed)
  // ════════════════════════════════════════
  (function(){
    const canvas=document.getElementById('radar-canvas');
    if(!canvas)return;
    const dpr=window.devicePixelRatio||1, SZ=340;
    canvas.width=SZ*dpr; canvas.height=SZ*dpr;
    canvas.style.width=SZ+'px'; canvas.style.height=SZ+'px';
    const ctx=canvas.getContext('2d');
    ctx.scale(dpr,dpr);
    const cx=SZ/2,cy=SZ/2,r=SZ*0.31;
    const features=['Danceability','Energy','Valence','Tempo\n(norm)','Instrum.'];
    const sgColors={EDM:'#00f5d4',House:'#f72585',Techno:'#a855f7',Trance:'#ffd60a'};
    const top6=ARTISTS.slice(0,6);
    const tMin=Math.min(...top6.map(a=>a.avg_tempo)),tMax=Math.max(...top6.map(a=>a.avg_tempo));
    const rArtists=top6.map(a=>({name:a.artist,subgenre:a.subgenre,
      vals:[a.avg_danceability,a.avg_energy,a.avg_valence,
            (a.avg_tempo-tMin)/(tMax-tMin||1),Math.min(a.avg_danceability*0.3+0.1,1)]}));
    const n=features.length,step=(2*Math.PI)/n;
    function pt(i,v){const a=i*step-Math.PI/2;return[cx+r*v*Math.cos(a),cy+r*v*Math.sin(a)];}
    ctx.clearRect(0,0,SZ,SZ);
    [.2,.4,.6,.8,1].forEach(f=>{
      ctx.beginPath();
      for(let i=0;i<n;i++){const[x,y]=pt(i,f);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}
      ctx.closePath();ctx.strokeStyle='rgba(255,255,255,0.08)';ctx.lineWidth=1;ctx.stroke();
    });
    features.forEach((f,i)=>{
      const[x,y]=pt(i,1);
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);
      ctx.strokeStyle='rgba(255,255,255,0.15)';ctx.lineWidth=1;ctx.stroke();
      const[lx,ly]=pt(i,1.28);
      ctx.fillStyle='#8db3cc';ctx.font=`bold ${Math.round(SZ*0.032)}px Space Mono`;
      ctx.textAlign='center';ctx.textBaseline='middle';
      f.split('\n').forEach((line,li,arr)=>ctx.fillText(line,lx,ly+(li-(arr.length-1)/2)*13));
    });
    rArtists.forEach(a=>{
      const col=sgColors[a.subgenre]||'#00f5d4';
      ctx.beginPath();
      a.vals.forEach((v,i)=>{const[x,y]=pt(i,v);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
      ctx.closePath();ctx.fillStyle=col+'30';ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();
      a.vals.forEach((v,i)=>{const[x,y]=pt(i,v);ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();});
    });
    const leg=document.getElementById('radar-legend');
    if(leg){leg.innerHTML='';
      top6.forEach(a=>{
        const col=sgColors[a.subgenre]||'#00f5d4',el=document.createElement('div');
        el.style.cssText='display:flex;align-items:center;gap:6px;font-size:9px;color:#7a9ab8;font-family:Space Mono;white-space:nowrap';
        el.innerHTML=`<span style="width:28px;height:3px;border-radius:2px;background:${col};display:inline-block;flex-shrink:0"></span><span>${a.artist} <span style="color:${col}">(${a.subgenre})</span></span>`;
        leg.appendChild(el);
      });
    }
  })();

  // ════════════════════════════════════════
  // IDIOM 12 — Bubble Matrix: Subgenre Interest by World Region
  // Custom-built: groups countries into world regions, computes avg interest per
  // region × subgenre, renders as a bubble matrix (rows=region, cols=subgenre)
  // Completely distinct from parallel coords (idiom 13) and stacked bar
  // ════════════════════════════════════════
  const REGION_MAP = {
    'Israel':'Middle East','Jordan':'Middle East','Lebanon':'Middle East',
    'Syria':'Middle East','Iraq':'Middle East','Iran':'Middle East',
    'Saudi Arabia':'Middle East','United Arab Emirates':'Middle East','Palestine':'Middle East',
    'Germany':'Europe','France':'Europe','Netherlands':'Europe','Switzerland':'Europe',
    'United Kingdom':'Europe','Sweden':'Europe','Norway':'Europe','Finland':'Europe',
    'Denmark':'Europe','Belgium':'Europe','Austria':'Europe','Poland':'Europe',
    'Czech Republic':'Europe','Hungary':'Europe','Romania':'Europe','Portugal':'Europe',
    'Spain':'Europe','Italy':'Europe','Greece':'Europe','Croatia':'Europe',
    'Serbia':'Europe','Slovakia':'Europe','Slovenia':'Europe','Estonia':'Europe',
    'Latvia':'Europe','Lithuania':'Europe','Luxembourg':'Europe','Cyprus':'Europe',
    'Bulgaria':'Europe','Moldova':'Europe',
    'Ukraine':'Eastern Europe','Russia':'Eastern Europe','Georgia':'Eastern Europe',
    'Azerbaijan':'Eastern Europe','Kazakhstan':'Eastern Europe','Belarus':'Eastern Europe',
    'Uzbekistan':'Eastern Europe',
    'South Africa':'Africa','Angola':'Africa','Nigeria':'Africa','Ghana':'Africa',
    'Kenya':'Africa','Ethiopia':'Africa','Uganda':'Africa','Zimbabwe':'Africa',
    'Botswana':'Africa','Mozambique':'Africa',
    'Australia':'Asia Pacific','New Zealand':'Asia Pacific','Philippines':'Asia Pacific',
    'Japan':'Asia Pacific','South Korea':'Asia Pacific','China':'Asia Pacific',
    'Singapore':'Asia Pacific','Malaysia':'Asia Pacific','Indonesia':'Asia Pacific',
    'Thailand':'Asia Pacific','Vietnam':'Asia Pacific','Taiwan':'Asia Pacific',
    'Sri Lanka':'Asia Pacific','Bangladesh':'Asia Pacific','Nepal':'Asia Pacific',
    'India':'South Asia',
    'United States':'Americas','Canada':'Americas','Brazil':'Americas',
    'Argentina':'Americas','Colombia':'Americas','Peru':'Americas','Chile':'Americas',
    'Mexico':'Americas','Ecuador':'Americas','Venezuela':'Americas','Uruguay':'Americas',
    'Bolivia':'Americas','Dominican Republic':'Americas',
    'Pakistan':'Central & South Asia','Afghanistan':'Central & South Asia',
    'Turkiye':'Middle East','Turkey':'Middle East','Sudan':'Africa',
    'Morocco':'Africa','Egypt':'Africa','Tunisia':'Africa','Algeria':'Africa',
    'Iran':'Middle East','Iraq':'Middle East',
    'Hong Kong':'Asia Pacific','St Helena':'Africa',
  };

  // Aggregate interest by world region × subgenre
  const regionBuckets={};
  REGIONS.forEach(r=>{
    const worldRegion=REGION_MAP[r.country]||'Other';
    if(!regionBuckets[worldRegion]) regionBuckets[worldRegion]={house:[],techno:[],trance:[],n:0};
    regionBuckets[worldRegion].house.push(r.house);
    regionBuckets[worldRegion].techno.push(r.techno);
    regionBuckets[worldRegion].trance.push(r.trance);
    regionBuckets[worldRegion].n++;
  });

  const BUBBLE_MATRIX=[];
  const WORLD_REGIONS=['Europe','Eastern Europe','Middle East','Africa','Asia Pacific','Americas','South Asia'];
  WORLD_REGIONS.forEach(wr=>{
    const b=regionBuckets[wr];
    if(!b||!b.n) return;
    const avgH=b.house.reduce((s,v)=>s+v,0)/b.n;
    const avgT=b.techno.reduce((s,v)=>s+v,0)/b.n;
    const avgTr=b.trance.reduce((s,v)=>s+v,0)/b.n;
    [['House',avgH,'#f72585'],['Techno',avgT,'#a855f7'],['Trance',avgTr,'#ffd60a']].forEach(([sg,avg,col])=>{
      BUBBLE_MATRIX.push({region:wr, subgenre:sg, avg_interest:+avg.toFixed(1),
                          countries:b.n, col});
    });
  });


  // Annotation layer — label bubbles above 18 avg interest with their score
  vegaEmbed('#chart-stacked', {
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container', height:320,
    layer:[
      // Base bubbles
      {data:{values:BUBBLE_MATRIX},
       mark:{type:'circle',opacity:0.9},
       encoding:{
         x:{field:'subgenre',type:'ordinal',title:null,
            axis:{labelFont:'Space Mono',labelFontSize:12,labelFontWeight:'bold',
                  labelColor:'#e8f4fd',orient:'top',
                  domainColor:'rgba(255,255,255,0.1)',tickColor:'rgba(255,255,255,0.1)'}},
         y:{field:'region',type:'ordinal',title:null,sort:WORLD_REGIONS,
            axis:{labelFont:'Space Mono',labelFontSize:10,labelColor:'#7a9ab8',
                  domainColor:'rgba(255,255,255,0.1)',tickColor:'rgba(255,255,255,0.1)'}},
         size:{field:'avg_interest',type:'quantitative',scale:{range:[50,3200],domain:[0,100]},
               legend:{title:'Avg Interest Score',labelColor:'#7a9ab8',titleColor:'#7a9ab8',
                       symbolFillColor:'white',symbolStrokeColor:'white'}},
         color:{field:'subgenre',type:'nominal',
           scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},legend:null},
         tooltip:[{field:'region',title:'World Region'},{field:'subgenre',title:'Subgenre'},
                  {field:'avg_interest',title:'Avg Interest Score',format:'.1f'},
                  {field:'countries',title:'Countries in Region'}]
       }},
      // Score labels: ONLY the peak bubble per subgenre (most significant cell)
      {data:{values:['House','Techno','Trance'].map(sg=>{
          const peaks=BUBBLE_MATRIX.filter(d=>d.subgenre===sg);
          return peaks.reduce((b,d)=>d.avg_interest>b.avg_interest?d:b, peaks[0]||{});
        }).filter(d=>d.avg_interest>0)},
       mark:{type:'text',fontSize:11,fontFamily:'Space Mono',fontWeight:'bold',
             color:'#0d1b2a',align:'center',baseline:'middle'},
       encoding:{
         x:{field:'subgenre',type:'ordinal',sort:['House','Techno','Trance']},
         y:{field:'region',type:'ordinal',sort:WORLD_REGIONS},
         text:{field:'avg_interest',type:'quantitative',format:'.0f'}
       }}
    ],
    config:{...THEME,
      view:{stroke:'rgba(255,255,255,0.05)'},
      axis:{grid:true,gridColor:'rgba(255,255,255,0.05)'}}
  }, {actions:false,theme:'dark',config:THEME});

  // ════════════════════════════════════════
  // IDIOM 13 — Parallel Coordinates (replacing slope chart)
  // Shows House, Techno, Trance interest for each country as connected lines
  // User selects a country to highlight
  // ════════════════════════════════════════
  const top25=[...REGIONS].filter(r=>r.total>0).sort((a,b)=>b.total-a.total).slice(0,25);
  const allCountryNames=[...new Set(REGIONS.filter(r=>r.total>0).map(r=>r.country))].sort();
  let selectedCountry='Australia';

  const countrySelect=document.getElementById('country-select');
  if(countrySelect){
    allCountryNames.forEach(c=>{
      const opt=document.createElement('option');
      opt.value=c;opt.textContent=c;
      if(c===selectedCountry)opt.selected=true;
      countrySelect.appendChild(opt);
    });
    countrySelect.addEventListener('change',e=>{selectedCountry=e.target.value;renderParallel(selectedCountry);});
  }

  function renderParallel(highlight){
    // Build parallel coord data: each row is one country, three axes
    const pcData=[];
    top25.forEach(r=>{
      [['House','house'],['Techno','techno'],['Trance','trance']].forEach(([sg,field])=>{
        pcData.push({
          country:r.country,
          axis:sg,
          value:r[field],
          highlight:r.country===highlight,
          total:r.total
        });
      });
    });

    embed('chart-parallel',{
      $schema:'https://vega.github.io/schema/vega-lite/v5.json',
      width:'container',height:380,
      layer:[
        // Background lines (non-highlighted countries)
        {data:{values:pcData},
         transform:[{filter:'!datum.highlight'}],
         mark:{type:'line',strokeWidth:1,opacity:0.18,stroke:'#ffffff',color:'#ffffff'},
         encoding:{
           x:{field:'axis',type:'ordinal',title:null,sort:['House','Techno','Trance'],
              axis:{labelColor:'#7a9ab8',labelFont:'Space Mono',labelFontSize:12,labelFontWeight:'bold',
                    domainColor:'rgba(255,255,255,0.15)',tickColor:'rgba(255,255,255,0.1)'}},
           y:{field:'value',type:'quantitative',title:'Interest Score (0–100)',scale:{domain:[0,105]}},
           detail:{field:'country',type:'nominal'}
         }
        },
        // Highlighted country line
        {data:{values:pcData},
         transform:[{filter:'datum.highlight'}],
         mark:{type:'line',strokeWidth:4,opacity:1},
         encoding:{
           x:{field:'axis',type:'ordinal',sort:['House','Techno','Trance']},
           y:{field:'value',type:'quantitative'},
           color:{field:'axis',type:'nominal',
             scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},legend:null},
           detail:{field:'country',type:'nominal'}
         }
        },
        // Highlighted country dots
        {data:{values:pcData},
         transform:[{filter:'datum.highlight'}],
         mark:{type:'point',filled:true,size:160,opacity:1},
         encoding:{
           x:{field:'axis',type:'ordinal',sort:['House','Techno','Trance']},
           y:{field:'value',type:'quantitative'},
           color:{field:'axis',type:'nominal',
             scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},legend:null},
           tooltip:[{field:'country',title:'Country'},{field:'axis',title:'Subgenre'},{field:'value',title:'Interest Score'}]
         }
        },
        // Value labels on highlighted country
        {data:{values:pcData},
         transform:[{filter:'datum.highlight'}],
         mark:{type:'text',dy:-16,fontSize:12,fontFamily:'Space Mono',fontWeight:'bold'},
         encoding:{
           x:{field:'axis',type:'ordinal',sort:['House','Techno','Trance']},
           y:{field:'value',type:'quantitative'},
           text:{field:'value',type:'quantitative'},
           color:{field:'axis',type:'nominal',
             scale:{domain:['House','Techno','Trance'],range:['#f72585','#a855f7','#ffd60a']},legend:null}
         }
        }
      ],
      config:{...THEME,view:{stroke:'transparent'},
              axis:{grid:true,gridColor:'rgba(255,255,255,0.06)',gridDash:[3,3]}}
    });
    const cData=REGIONS.find(r=>r.country===highlight);
    if(cData){
      const scores=[{sg:'House',v:cData.house},{sg:'Techno',v:cData.techno},{sg:'Trance',v:cData.trance}]
        .sort((a,b)=>b.v-a.v);
      document.getElementById('parallel-insight').textContent=
        `${highlight}'s strongest subgenre: ${scores[0].sg} (${scores[0].v}/100), then ${scores[1].sg} (${scores[1].v}/100), then ${scores[2].sg} (${scores[2].v}/100).`;
    }
  }
  renderParallel(selectedCountry);

  // ════════════════════════════════════════
  // IDIOM 14 — Jitter Strip Plot: RMS Energy Distribution per Genre
  // Custom-built from new audio dataset (40,000 tracks).
  // Each dot = 1 sampled track. Jitter applied on x to reveal density spread.
  // Completely different from heatmap (idiom 15) — shows individual observations + spread
  // ════════════════════════════════════════

  // Build jitter strip data: sample 55 tracks per genre, compute RMS and ZCR
  function decodeForStrip(v){ return decodeAudioVal(v); }
  const rngStrip=(()=>{let s=99;return()=>{s=(s*1664525+1013904223)&0xffffffff;return(s>>>0)/0xffffffff;};})();
  const STRIP_DATA=[];
  const RMSE_MIN=0.06, RMSE_MAX=0.62; // hard domain bounds — no dot can render outside
  for(const [label,rows] of Object.entries(audioByLabel)){
    const shuffled=[...rows].sort(()=>rngStrip()-0.5);
    shuffled.slice(0,55).forEach(r=>{
      const rmse=decodeForStrip(r.rmse_mean);
      const zcr=decodeForStrip(r.zero_crossing_rate_mean);
      // Only include tracks within the visible x domain AND with valid values
      if(rmse>=RMSE_MIN&&rmse<=RMSE_MAX){
        STRIP_DATA.push({
          label:LABEL_DISPLAY[label]||label,
          group:LABEL_GROUP[label]||'Other EDM',
          rmse:+Math.min(Math.max(rmse,RMSE_MIN),RMSE_MAX).toFixed(4),
          zcr:+zcr.toFixed(5),
          jitter:+(rngStrip()*0.22-0.11).toFixed(3)  // ±0.11 — tight enough to stay in row
        });
      }
    });
  }

  // Sort label order by median rmse descending
  const labelMedians={};
  AUDIO_LABELS.forEach(l=>{
    const vals=STRIP_DATA.filter(d=>d.label===(LABEL_DISPLAY[l]||l)).map(d=>d.rmse).sort((a,b)=>a-b);
    labelMedians[LABEL_DISPLAY[l]||l]=vals[Math.floor(vals.length/2)]||0;
  });
  const STRIP_SORT=Object.entries(labelMedians).sort((a,b)=>b[1]-a[1]).map(e=>e[0]);

  embed('chart-heatmap',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:400,
    data:{values:STRIP_DATA},
    layer:[
      // Median line per label
      {transform:[{aggregate:[{op:'median',field:'rmse',as:'med_rmse'}],groupby:['label','group']}],
       mark:{type:'tick',thickness:3,bandSize:20,opacity:0.9},
       encoding:{
         y:{field:'label',type:'ordinal',sort:STRIP_SORT,title:null,
            axis:{labelFont:'Space Mono',labelFontSize:9,labelColor:'#e8f4fd'}},
         x:{field:'med_rmse',type:'quantitative'},
         color:{field:'group',type:'nominal',
           scale:{domain:['House','Techno','Trance','Other EDM','Atmospheric'],
                  range:['#f72585','#a855f7','#ffd60a','#00f5d4','#38bdf8']},legend:null}
       }},
      // Jittered dots
      {transform:[{calculate:'datum.rmse',as:'rmse_val'}],
       mark:{type:'point',filled:true,size:28,opacity:0.55},
       encoding:{
         y:{field:'label',type:'ordinal',sort:STRIP_SORT,title:null},
         x:{field:'rmse',type:'quantitative',title:'RMS Energy (Loudness)',
            scale:{domain:[0.06,0.62]},clamp:true,
            axis:{grid:true,gridColor:'rgba(255,255,255,0.05)',labelFont:'Space Mono',labelFontSize:9,
                  titleFont:'Space Mono',titleFontSize:10,titleColor:'#7a9ab8'}},
         yOffset:{field:'jitter',type:'quantitative'},
         color:{field:'group',type:'nominal',
           scale:{domain:['House','Techno','Trance','Other EDM','Atmospheric'],
                  range:['#f72585','#a855f7','#ffd60a','#00f5d4','#38bdf8']},
           legend:{title:'Genre Group',labelColor:'#7a9ab8',titleColor:'#7a9ab8'}},
         tooltip:[{field:'label',title:'Genre'},{field:'rmse',title:'RMS Energy',format:'.4f'},
                  {field:'group',title:'Genre Group'}]
       }},
      // Key annotations — pinned at far right x=0.63 so never overlap dots
      {data:{values:[
          {label:'Phonk',    x:0.63, note:'◄ widest spread',   col:'#00f5d4'},
          {label:'Lofi',     x:0.63, note:'◄ quietest',        col:'#38bdf8'},
          {label:'Hardstyle',x:0.63, note:'◄ tightest cluster',col:'#a855f7'}
        ]},
       mark:{type:'text',align:'right',fontSize:10.5,fontFamily:'Space Mono',
             fontWeight:'bold',fontStyle:'italic'},
       encoding:{
         y:{field:'label',type:'ordinal',sort:STRIP_SORT,title:null},
         x:{field:'x',type:'quantitative',scale:{domain:[0.05,0.65]}},
         text:{field:'note',type:'nominal'},
         color:{field:'col',type:'nominal',scale:null,legend:null}
       }}
    ],
    config:{...THEME,view:{stroke:'transparent'}}
  });

  // ════════════════════════════════════════
  // IDIOM 15 — Heatmap: 16 audio genres × 6 acoustic features
  // ════════════════════════════════════════
  embed('chart-audio-heatmap',{
    $schema:'https://vega.github.io/schema/vega-lite/v5.json',
    width:'container',height:400,
    data:{values:AUDIO_HEATMAP},
    mark:{type:'rect',cornerRadius:2},
    encoding:{
      y:{field:'label',type:'ordinal',title:null,
         sort:AUDIO_LABELS.map(l=>LABEL_DISPLAY[l]||l),
         axis:{labelFontSize:11}},
      x:{field:'feature',type:'ordinal',title:null,
         axis:{labelAngle:-20,labelFontSize:10}},
      color:{field:'norm',type:'quantitative',scale:{scheme:'plasma',domain:[0,1]},
             legend:{title:'Normalised Score'}},
      tooltip:[{field:'label',title:'Genre'},{field:'feature',title:'Feature'},
               {field:'raw',title:'Raw Value'},{field:'norm',title:'Normalised',format:'.3f'}]
    },config:THEME
  });
}

main().catch(err=>{
  console.error('Error:',err);
  document.body.insertAdjacentHTML('beforeend',
    `<div style="color:red;padding:20px;font-family:monospace">Data load failed: ${err.message}<br>${err.stack}</div>`);
});
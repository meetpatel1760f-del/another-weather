const API_KEY = '95d7180bc6038e7c2302abfd3ff796c7';

const QUICK=['Mumbai','Delhi','Bangalore','Chennai','Ahmedabad','Kolkata','Pune','Surat'];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const WDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function owmToIco(c){
  if(c>=200&&c<300) return ['⛈️','Thunderstorm'];
  if(c>=300&&c<400) return ['🌦️','Drizzle'];
  if(c>=500&&c<600) return ['🌧️','Rain'];
  if(c>=600&&c<700) return ['❄️','Snow'];
  if(c>=700&&c<800) return ['🌫️','Mist / Haze'];
  if(c===800) return ['☀️','Clear Sky'];
  if(c===801||c===802) return ['🌤️','Partly Cloudy'];
  if(c===803||c===804) return ['☁️','Overcast'];
  return ['🌡️','Unknown'];
}

let data=null,activeDay=0;

const inp=document.getElementById('city-input');

const pillsEl=document.getElementById('pills');
QUICK.forEach(nm=>{
  const b=document.createElement('button');
  b.className='pill';b.textContent=nm;
  b.onclick=()=>{inp.value=nm;doSearch()};
  pillsEl.appendChild(b);
});

document.getElementById('search-btn').addEventListener('click',doSearch);
inp.addEventListener('keydown',e=>{if(e.key==='Enter')doSearch()});

async function doSearch(){
  const q=inp.value.trim();
  if(!q)return;

  document.getElementById('content').innerHTML=
    `<div class="loading-box"><div class="spin"></div><div class="load-txt">Fetching weather for ${q}…</div></div>`;
  
  try{
    const geoRes = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${q}&limit=1&appid=${API_KEY}`);
    const geoData = await geoRes.json();
    
    if(!geoData || geoData.length === 0) {
        document.getElementById('content').innerHTML=
            `<div class="err-box">⚠️ City "<strong>${q}</strong>" not found. Please try adding a country or state.</div>`;
        return;
    }
    
    const lat = geoData[0].lat; 
    const lon = geoData[0].lon; 
    const name = geoData[0].name; 
    const state = geoData[0].state || geoData[0].country || 'Unknown Location';
    const city = {n: name, s: state, la: lat, lo: lon};
    
    inp.value = city.n;

    const [currRes, foreRes] = await Promise.all([
        fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`),
        fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`)
    ]);

    if(!currRes.ok || !foreRes.ok) throw new Error('API Data Fetch Failed');
    
    const currData = await currRes.json();
    const foreData = await foreRes.json();

    const dailyMap = {};
    foreData.list.forEach(item => {
        const date = item.dt_txt.split(' ')[0];
        if(!dailyMap[date]) dailyMap[date] = [];
        dailyMap[date].push(item);
    });

    data = { city, current: currData, dailyMap, dailyKeys: Object.keys(dailyMap) };
    activeDay = 0;
    render();
  }catch(e){
    document.getElementById('content').innerHTML=
      `<div class="err-box">⚠️ Could not load weather. Check your internet and try again.<br><small style="opacity:.6">${e.message}</small></div>`;
  }
}

function fmt12(ms){
  const d=new Date(ms);
  let h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0'),ap=h>=12?'PM':'AM';
  h=h%12||12;return`${h}:${m} ${ap}`;
}

function buildHourly(){
  const { dailyMap, dailyKeys } = data;
  const selectedDate = dailyKeys[activeDay];
  const items = dailyMap[selectedDate] || [];
  const rows = [];

  items.forEach(item => {
    const d = new Date(item.dt * 1000);
    let h = d.getHours(), ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    const lbl = `${h} ${ap}`;
    
    const [ico, desc] = owmToIco(item.weather[0].id);
    const temp = Math.round(item.main.temp);
    const pop = Math.round((item.pop || 0) * 100);
    const popHtml = pop > 0 ? `<span class="h-pop">💧${pop}%</span>` : '';

    rows.push(`<div class="hour-row">
      <span class="h-time">${lbl}</span>
      <span class="h-ico">${ico}</span>
      <span class="h-desc">${desc} ${popHtml}</span>
      <span class="h-temp">${temp}°</span>
    </div>`);
  });

  return rows.join('') || '<div style="color:var(--muted);padding:10px;font-size:13px">No data available</div>';
}

function render(){
  const { city, current: c, dailyMap, dailyKeys } = data;
  const now = new Date(c.dt * 1000);
  const dateStr = `${WDAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
  
  const [wIco, wTxt] = owmToIco(c.weather[0].id);
  
  const vis = c.visibility != null ? ((c.visibility/1000).toFixed(1)+' km') : '—';
  const sr = c.sys.sunrise ? fmt12(c.sys.sunrise * 1000) : '—';
  const ss = c.sys.sunset ? fmt12(c.sys.sunset * 1000) : '—';
  const wind = (c.wind.speed * 3.6).toFixed(1); 
  const precip = c.rain ? (c.rain['1h'] || 0) : 0;
  const uv = 'N/A'; 
  const uvPct = 0;

  const dailyCards = dailyKeys.map((dateStr, i) => {
    const items = dailyMap[dateStr];
    const dd = new Date(items[0].dt * 1000);
    const maxT = Math.max(...items.map(x => x.main.temp_max));
    const minT = Math.min(...items.map(x => x.main.temp_min));
    const midItem = items[Math.floor(items.length / 2)];
    const [ico] = owmToIco(midItem.weather[0].id);

    return `<div class="day${i===activeDay?' active':''}" onclick="setDay(${i})" style="animation-delay:${i*.04}s">
      <div class="day-nm">${i===0 ? 'Today' : DAYS[dd.getDay()]}</div>
      <div class="day-ico">${ico}</div>
      <div class="day-hi">${Math.round(maxT)}°</div>
      <div class="day-lo">${Math.round(minT)}°</div>
    </div>`;
  }).join('');

  const activeItems = dailyMap[dailyKeys[activeDay]];
  const activeDayLabel = activeDay === 0 ? 'Today' : DAYS[new Date(activeItems[0].dt * 1000).getDay()];

  document.getElementById('content').innerHTML=`
  <div class="main-grid">
    <div>
      <div class="hero">
        <div class="hero-top">
          <div>
            <div class="city-name">${city.n}</div>
            <div class="city-loc">📍 ${city.s}</div>
            <div class="city-date">${dateStr}</div>
          </div>
          <div class="temp-block">
            <div class="w-emoji">${wIco}</div>
            <div class="temp-num">${Math.round(c.main.temp)}<span class="temp-c">°</span></div>
            <div class="cond-txt">${wTxt}</div>
          </div>
        </div>
        <div class="stats">
          <div class="stat"><div class="stat-ico">🌡️</div><div class="stat-lbl">Feels Like</div><div class="stat-val">${Math.round(c.main.feels_like)}°C</div></div>
          <div class="stat"><div class="stat-ico">💧</div><div class="stat-lbl">Humidity</div><div class="stat-val">${c.main.humidity}%</div></div>
          <div class="stat"><div class="stat-ico">💨</div><div class="stat-lbl">Wind</div><div class="stat-val">${wind} km/h</div></div>
          <div class="stat"><div class="stat-ico">🌧️</div><div class="stat-lbl">Precipitation</div><div class="stat-val">${precip} mm</div></div>
        </div>
        <div class="extras">
          <div class="mini">
            <div class="mini-lbl">☀️ UV Index</div>
            <div class="mini-val">${uv}</div>
            <div class="uv-bar"><div class="uv-dot" style="left:${uvPct}%"></div></div>
          </div>
          <div class="mini">
            <div class="mini-lbl">👁️ Visibility</div>
            <div class="mini-val">${vis}</div>
          </div>
        </div>
        <div class="sunrow">
          <div class="sun-card"><div class="sun-ico">🌅</div><div><div class="sun-lbl">Sunrise</div><div class="sun-val">${sr}</div></div></div>
          <div class="sun-card"><div class="sun-ico">🌇</div><div><div class="sun-lbl">Sunset</div><div class="sun-val">${ss}</div></div></div>
        </div>
      </div>
      <div class="sec-lbl">5-Day Forecast</div>
      <div class="daily">${dailyCards}</div>
    </div>
    <div class="hourly-panel">
      <div class="panel-hdr">
        <div class="panel-title">Hourly Forecast</div>
        <div class="day-badge" id="day-badge">${activeDayLabel}</div>
      </div>
      <div class="hour-list" id="hour-list">${buildHourly()}</div>
    </div>
  </div>`;
}

function setDay(i){
  activeDay=i;
  document.querySelectorAll('.day').forEach((el,idx)=>el.classList.toggle('active',idx===i));
  document.getElementById('hour-list').innerHTML=buildHourly();
  const items = data.dailyMap[data.dailyKeys[i]];
  document.getElementById('day-badge').textContent= i === 0 ? 'Today' : DAYS[new Date(items[0].dt * 1000).getDay()];
}
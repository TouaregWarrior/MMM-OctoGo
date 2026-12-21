/* MMM-OctoGo server helper, MIT licensed. */
const NodeHelper = require('node_helper');
const path = require('node:path');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const origin = 'https://api.octopus.energy';
const fields = {electricity:'elecApiUrl', export:'elecExpApiUrl', gas:'gasApiUrl'};
function safeUrl(value) {
  const u = new URL(value);
  if (u.origin !== origin || u.username || u.password) throw new Error('Invalid Octopus API URL');
  return u;
}
async function page(url, key, delay) {
  for (let attempt=0; ; attempt++) {
    try {
      const r=await fetch(safeUrl(url), {headers:{Authorization:'Basic '+Buffer.from(key+':').toString('base64'),'Cache-Control':'no-cache, no-store',Pragma:'no-cache'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
      if (!r.ok) { const e=new Error('HTTP '+r.status); e.permanent=r.status<500 && ![408,429].includes(r.status); throw e; }
      const data=await r.json();
      if (!Array.isArray(data.results)) throw new Error('Invalid API response');
      return data;
    } catch(e) { if (attempt>=2 || e.permanent) throw e; await sleep(delay*(attempt+1)); }
  }
}
async function readings(url,key,days,delay) {
  let u=safeUrl(url);
  const now=new Date();
  // Include a buffer for UK daylight-saving boundaries; UI filters exact local days.
  const from=new Date(now); from.setUTCDate(from.getUTCDate()-days); from.setUTCHours(0,0,0,0);
  u.searchParams.set('period_from',from.toISOString()); u.searchParams.set('period_to',now.toISOString());
  const results=new Map(), visited=new Set();
  while(u) {
    if (visited.has(u.href)||visited.size>=200) throw new Error('Pagination limit reached');
    visited.add(u.href);
    const data=await page(u,key,delay);
    for (const e of data.results) {
      if (e.consumption===null || e.consumption==='' || !Number.isFinite(Number(e.consumption)) || !Number.isFinite(Date.parse(e.interval_start))) throw new Error('Invalid consumption reading');
      results.set(e.interval_start+'|'+e.interval_end,{consumption:Number(e.consumption),interval_start:e.interval_start,interval_end:e.interval_end});
    }
    u=data.next?safeUrl(new URL(data.next,u).href):null;
  }
  return [...results.values()];
}
module.exports=NodeHelper.create({
  start() { this.jobs=new Map(); },
  socketNotificationReceived(notification,payload) {
    if(notification!=='OCTOGO_SUBSCRIBE') return;
    // Read configuration on server, never trust API URLs or keys supplied by clients.
    const config=require(process.env.MM_CONFIG_FILE ? path.resolve(process.env.MM_CONFIG_FILE) : path.join(__dirname,'../../config/config.js'));
    const modules=config.modules.filter(m=>!m.disabled && m.module==='MMM-OctoGo');
    if(modules.length!==1) { console.error('[MMM-OctoGo] Expected one enabled module configuration'); return; }
    const c=modules[0].config||{};
    let job=this.jobs.get('main');
    if(!job) { job={c,ids:new Set(),channels:{},lastSuccess:null,busy:false}; this.jobs.set('main',job); }
    if(typeof payload?.identifier!=='string') return;
    job.ids.add(payload.identifier);
    this.publish(job);
    if(!job.timer) {
      job.timer=setInterval(()=>this.refresh(job),Math.max(60000,Number(c.updateInterval)||3600000));
      this.refresh(job);
    }
  },
  publish(job) { for(const identifier of job.ids) this.sendSocketNotification('OCTOGO_DATA',{identifier,channels:job.channels,lastSuccess:job.lastSuccess}); },
  async refresh(job) {
    if(job.busy)return; job.busy=true;
    const c=job.c;
    try {
      await Promise.all(Object.entries(fields).map(async ([name,field])=>{
        if(!c[field]) {job.channels[name]={disabled:true};return;}
        try {
          if(!c.api_key) throw new Error('API key missing');
          const results=await readings(c[field],c.api_key,Math.min(90,Math.max(1,Number(c.displayDays)||7)),Math.max(1000,Number(c.retryDelay)||5000));
          job.channels[name]={results,updatedAt:new Date().toISOString()};
          console.log(`[MMM-OctoGo] ${name}: ${results.length} readings received`);
        } catch(e) {
          const message=/^HTTP \d+$/.test(e.message)?e.message:'Request or response failed';
          job.channels[name]={...job.channels[name],error:message};
          console.error(`[MMM-OctoGo] ${name}: ${message}`);
        }
      }));
      const enabled=Object.values(job.channels).filter(s=>!s.disabled);
      if(enabled.length && enabled.every(s=>!s.error)) job.lastSuccess=new Date().toISOString();
      this.publish(job);
    } finally {job.busy=false;}
  },
  stop(){for(const job of this.jobs.values())clearInterval(job.timer);}
});

'use strict';
const $=id=>document.getElementById(id);
const notice='DEMO / Synthetic data only – not research evidence';
// Pin the four files to the reviewed, reproducibly generated simulation.
const integrity={
  "forest": "7098f83f11869971ac1422335e6a26531b2bc2e39ccb9004f2b774ac6e10d90b",
  "history": "71b5cad6ba6dc1fd826a5c880096b83f275d4c52ab87478330bb46c9406a2635",
  "meta": "6114203af6edcca9b377d84bc54fa34fbf39b935e4ac32f43530b8627b03bd0c",
  "studies": "513905e5da933582c4580dc6e8d1064056385deebee286165aba10acc7dd5c18"
};
const names={'HAI-H':'Human–AI vs human','AI-H':'AI vs human','HAI-AI':'Human–AI vs AI'};
const methods={network:'Network',iv:'Inverse variance',equal:'Equal weights'};
const digits=(x,n=3)=>x.toFixed(n);
const sign=x=>(x>0?'+':'')+digits(x);
const color=a=>a.lo>0?'positive':a.hi<0?'negative':'neutral';
const bounds=(a,n=3)=>`[${digits(a.lo,n)}, ${digits(a.hi,n)}]`;
const effect=a=>`<strong class="${color(a)}">${sign(a.g)}</strong> <span class="bounds">${bounds(a)}</span>`;
const table=(head,rows,chosen=-1)=>`<div class="table"><table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row,i)=>`<tr class="${chosen===i?'active':''}">${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const count=(r,k='report')=>new Set(r.map(a=>a[k])).size;
const options=list=>list.map(r=>`<option value="${r[0]}">${r[1]}</option>`).join('');
let meta,historyData,forestData,reports,state,sorted;
const exportsByName=new Map();
async function loadFile(key){
 const r=await fetch(`./data/${key}.json`,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!r.ok)throw Error('Missing demo file');
 const bytes=await r.arrayBuffer();
 const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 if([...sum].map(x=>x.toString(16).padStart(2,'0')).join('')!==integrity[key])throw Error('Unexpected demo file');
 const data=JSON.parse(new TextDecoder().decode(bytes));
 if(data.demo!==true||data.notice!==notice)throw Error('Missing demo label');
 return data;
}
function save(name,rows){
 exportsByName.set(name,rows);
 document.querySelector(`[data-export="${name}"]`).disabled=!rows.length;
}
function download(name){
 const rows=exportsByName.get(name); if(!rows?.length)return;
 const {version,scope,edge,model}=state;
 const keys=Object.keys(rows[0]);
 const cell=x=>'"'+String(x??'').replaceAll('"','""')+'"';
 const data=[['notice','view_version','scope','selected_model','selected_comparison',...keys],...rows.map(r=>[notice,version,scope,model,edge,...keys.map(k=>r[k])])];
 const csv='\ufeff'+data.map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');
 a.download=`SYNTHETIC_${version}_${scope}_${model}_${edge}_${name}.csv`;
 a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
const fit=(bundle,model,edge)=>model==='network'?bundle.network[edge]:bundle.direct[model][edge];
function render(){
 const version=$('version').value,scope=$('scope').value,model=$('model').value,edge=$('edge').value;
 const checkpoint=historyData.find(x=>x.id===version)[scope];
 const raw=forestData.filter(a=>meta.versions.indexOf(a.version)<=meta.versions.indexOf(version)&&(scope==='all'||a.three));
 state={version,scope,model,edge,dm:model==='network'?'iv':model,z:checkpoint,raw,rows:raw.filter(a=>a.edge===edge),estimate:fit(checkpoint,model,edge)};
 $('current').textContent=[version,methods[model],scope==='all'?'All':'Three arms',names[edge]].join(' · ');
 $('totals').innerHTML=[[count(raw),'reports','reports'],[raw.length,'direct effects','forest'],[raw.filter(a=>a.network).length,'network inputs','network']].map(([n,text,id])=>`<a href="#${id}" data-section="${id}"><strong>${n}</strong>${text}</a>`).join('');
 const summary=meta.edges.map(key=>({comparison:key,...fit(checkpoint,model,key)}));
 $('model-note').textContent=model==='network'?'The network combines direct observations with evidence through the third condition.':`Direct comparisons with ${methods[model].toLowerCase()}. Each fictional report contributes one outcome per observed pair.`;
 $('results').innerHTML=summary.map(a=>`<button class="tile" data-compare="${a.comparison}" aria-pressed="${a.comparison===edge}">${names[a.comparison]}<strong class="${color(a)}">${sign(a.g)}</strong><b>95% CI ${bounds(a)}</b><small>${a.n} ${model==='network'?'network inputs':'direct effects'}</small></button>`).join('');
 save('results',summary);
 network();forest();moderators();trend();sources();
}
function network(){
 const {edge,dm,z,raw}=state;
 const nodes={HAI:{x:175,y:56,name:'Human–AI',sym:'H+AI',color:'#0c8183'},H:{x:50,y:182,name:'Human',sym:'H',color:'#144e7c'},AI:{x:300,y:182,name:'AI',sym:'AI',color:'#9b611b'}};
 const buttons=[],league=[];
 let graph='';
 for(const key of meta.edges){
  const [a,b]=key.split('-').map(k=>nodes[k]);
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  const r=raw.filter(q=>q.edge===key);
  const d=z.direct[dm][key],n=z.network[key];
  graph+=`<g data-compare="${key}"><title>${names[key]} · ${r.length} pairs</title><path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="${key===edge?'#087981':'#a1bece'}" stroke-width="${2+8*r.length/z.reports}"/><rect x="${x-16}" y="${y-11}" width="32" height="22" rx="10" fill="white" stroke="#b0cad8"/><text x="${x}" y="${y+4}">${r.length}</text></g>`;
  buttons.push([`<button class="link" data-compare="${key}">${names[key]}</button>`,d.n,effect(d),effect(n)]);
  league.push({comparison:key,direct_method:dm,direct_n:d.n,direct_g:d.g,direct_lower:d.lo,direct_upper:d.hi,network_n:n.n,network_g:n.g,network_lower:n.lo,network_upper:n.hi});
 }
 const ranking=meta.nodes.map(key=>{
  const n=nodes[key],size=count(raw.filter(x=>x.edge.split('-').includes(key)));
  graph+=`<circle cx="${n.x}" cy="${n.y}" r="${14+18*Math.sqrt(size/z.reports)}" fill="${n.color}"/><text x="${n.x}" y="${n.y+4}" fill="white" font-weight="700">${n.sym}</text><text x="${n.x}" y="${key==='HAI'?14:232}">${n.name} · ${size}</text>`;
  return {node:key,reports:size,p_score:z.scores[key]};
 }).sort((a,b)=>b.p_score-a.p_score).map((r,j)=>({...r,rank:j+1}));
 $('net-note').textContent=`${z.reports} synthetic reports · ${z.network_count} network inputs. Node labels count reports. Edge labels count observed pairs.`;
 $('diagram').innerHTML=`<svg viewBox="0 0 350 244" class="chart" role="img" aria-label="Synthetic three-node network" text-anchor="middle" font-size="13">${graph}</svg>`;
 $('rank').innerHTML=table(['Condition','Rank','P-score'],ranking.map(a=>[nodes[a.node].name,a.rank,digits(a.p_score)]));
 $('league').innerHTML=table(['Comparison','Pairs','Direct g [95% CI]','Network g [95% CI]'],buttons,meta.edges.indexOf(edge));
 $('direct-note').textContent=`Direct method: ${methods[dm]}. The network fit and ranking use all eligible nodes for this version and design filter.`;
 save('league',league);save('scores',ranking);save('inputs',raw.filter(r=>r.network));
}
function forest(){
 const {edge,estimate:a,model,rows}=state,order=$('sort').value;
 sorted=[...rows].sort((a,b)=>order==='id'?a.report.localeCompare(b.report):a[order]-b[order]);
 const limit=Math.ceil(2*Math.max(...rows.flatMap(r=>[Math.abs(r.lo),Math.abs(r.hi)]),Math.abs(a.lo),Math.abs(a.hi)))/2;
 const x=g=>250+234*g/limit;
 function line(tag,attrs,caption,shape,end){
  return `<${tag} class="obs" ${attrs}><span>${caption}</span><svg aria-hidden="true" viewBox="0 0 500 28" preserveAspectRatio="none"><path d="M250 0V28" stroke="#8fa9bb" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>${shape}</svg><span>${end}</span></${tag}>`;
 }
 $('forest-note').textContent=`${names[edge]} · ${rows.length} observed pairs. Diamond: ${methods[model]}, g = ${sign(a.g)} ${bounds(a)}.`;
 $('axis').innerHTML=line('div','','Record','','g [95% CI]');
 $('rows').innerHTML=sorted.map(r=>line('button',`data-id="${r.id}" aria-pressed="false"`,r.report,'',`${digits(r.g,2)} <span class="bounds">${bounds(r,2)}</span>`)).join('');
 const width=$('rows').querySelector('svg').getBoundingClientRect().width||400,scale=500/width;
 const ticks=[-limit,0,limit].map(t=>`<text transform="translate(${x(t)} 0) scale(${scale} 1)" y="18" font-size="11" text-anchor="${t===0?'middle':t<0?'start':'end'}">${t}</text>`).join('');
 const min=Math.min(...rows.map(r=>r.se));
 $('rows').querySelectorAll('svg').forEach((el,i)=>{
  const r=sorted[i],size=10*min/r.se;
  el.insertAdjacentHTML('beforeend',`<path d="M${x(r.lo)} 14H${x(r.hi)}" stroke="#506375" stroke-width="1.3"/><rect x="${x(r.g)-size*scale/2}" y="${14-size/2}" width="${size*scale}" height="${size}" fill="#12578b"/>`);
 });
 $('axis').innerHTML=line('div','','Record',ticks,'g [95% CI]');
 $('pooled-row').innerHTML=line('div','',model==='network'?'Network':'Pooled',`<path d="M${x(a.lo)} 14L${x(a.g)} 5L${x(a.hi)} 14L${x(a.g)} 23Z" fill="#0a7666"/>`,effect(a));
 for(const id of ['axis','pooled-row'])$(id).style.paddingRight=($('rows').offsetWidth-$('rows').clientWidth)+'px';
 $('rows').scrollTop=0;
 $('detail').textContent='';
 save('effects',sorted);
 funnel();
}
function inspect(id){
 const r=sorted.find(x=>x.id===id),p=reports.get(r.report);
 for(const b of $('rows').children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
 $('detail').textContent=`${p.title} · ${r.domain} / ${r.measure} · ${r.edge} · g = ${sign(r.g)} · SE ${digits(r.se)} · ${r.network?'Network input':'Direct only'} · First appears in ${p.version}`;
}
function moderators(){
 const {z,dm,edge}=state,group=$('factor').value;
 const levels=Object.entries(z.moderators[group]).map(([level,models])=>({group,level,method:dm,...models[dm][edge]}));
 $('mod-note').textContent=`${names[edge]} · Direct estimates using ${methods[dm].toLowerCase()}.`;
 $('levels').innerHTML=table([group==='domain'?'Domain':'Measure','Pairs','g [95% CI]'],levels.map(a=>[a.level,a.n,effect(a)]));
 save('levels',levels);
}

function trend(){
 const {model,scope,edge,version}=state;
 const a=historyData.map(r=>({version:r.id,reports:r[scope].reports,...fit(r[scope],model,edge)}));
 const max=Math.max(...a.map(x=>x.hi),0)+.05,min=Math.min(...a.map(x=>x.lo),0)-.05;
 const X=i=>100+400*i/(a.length-1),Y=g=>20+166*(max-g)/(max-min);
 let text='';
 for(let j=0;j<4;j++){
  const g=min+j*(max-min)/3;
  text+=`<path d="M60 ${Y(g)}H546" stroke="#d6e1ed"/><text x="53" y="${Y(g)+5}" text-anchor="end">${digits(g,2)}</text>`;
 }
 text+=`<path d="M60 ${Y(0)}H546" stroke="#708eaa" stroke-dasharray="4 4"/><polyline points="${a.map((r,i)=>[X(i),Y(r.g)].join(',')).join(' ')}" stroke="#087581" stroke-width="2" fill="none"/>`;
 text+=a.map((r,i)=>`<g data-wave="${r.version}"><title>${r.version} · ${sign(r.g)} ${bounds(r)}</title><rect x="${X(i)-35}" y="0" width="70" height="230" fill="transparent"/><path d="M${X(i)} ${Y(r.lo)}V${Y(r.hi)}m-8 0h16M${X(i)-8} ${Y(r.lo)}h16" stroke="#38668d" stroke-width="2"/><circle cx="${X(i)}" cy="${Y(r.g)}" r="7" stroke-width="3" fill="${r.version===version?'#087581':'white'}" stroke="#087581"/><text x="${X(i)}" y="218" text-anchor="middle">${r.version}</text></g>`).join('');
 $('trend-note').textContent=`${names[edge]} · ${methods[model]}. Select a version to explore it.`;
 $('trend-plot').innerHTML=`<svg viewBox="0 0 570 230" class="chart" role="img" aria-label="Cumulative estimates with 95% intervals" font-size="${innerWidth<650?17:13}">${text}</svg>`;
 $('history').innerHTML=table(['Version','Reports','Inputs used','g [95% CI]'],a.map(r=>[`<button class="link" data-wave="${r.version}">${r.version}</button>`,r.reports,r.n,effect(r)]),meta.versions.indexOf(version));
 save('history',a);
}
function funnel(){
 const {estimate:a,edge,rows,model}=state;
 const high=1.07*Math.max(...rows.map(x=>x.se));
 const low=Math.min(...rows.map(x=>x.g),a.g-1.96*high,0),hi=Math.max(...rows.map(x=>x.g),a.g+1.96*high,0);
 const x=g=>80+452*(g-low)/(hi-low),y=se=>14+254*se/high;
 let shape=`<path d="M${x(a.g)} 14L${x(a.g+1.96*high)} 268H${x(a.g-1.96*high)}Z" fill="#edf3f8" stroke="#a8bfd3"/><path d="M${x(a.g)} 14V268" stroke="#28567a" stroke-dasharray="5 3"/><path d="M65 14V268H548" stroke="#64839e" fill="none"/>`;
 for(let j=0;j<5;j++){
  const g=low+(hi-low)*j/4,se=high*j/4;
  shape+=`<text x="${x(g)}" y="290" text-anchor="middle">${digits(g,2)}</text><text x="55" y="${y(se)+5}" text-anchor="end">${digits(se,2)}</text>`;
 }
 shape+=rows.map(r=>`<circle cx="${x(r.g)}" cy="${y(r.se)}" r="5.5" fill="#14568b" opacity=".70"><title>${r.report} · ${digits(r.g)}</title></circle>`).join('');
 $('funnel-note').textContent=`${names[edge]} · ${rows.length} direct observations · ${methods[model]} centre ${sign(a.g)}`;
 $('funnel-plot').innerHTML=`<svg class="chart" role="img" aria-label="Standard error by effect" viewBox="0 0 570 330" font-size="${innerWidth<650?16:13}">${shape}<text x="300" y="320" text-anchor="middle">Synthetic effect g</text><text transform="translate(14 140) rotate(-90)" text-anchor="middle">SE</text></svg>`;
}
function sources(){
 const rows=$('sources').value==='all'?state.raw:state.rows;
 const q=$('search').value.trim().toLowerCase(),ids=[...new Set(rows.map(r=>r.report))];
 const result=ids.map(k=>reports.get(k)).filter(r=>[r.title,r.domain,r.measure,r.id].join(' ').toLowerCase().includes(q));
 $('matches').textContent=`${result.length} of ${ids.length} fictional reports`;
 $('refs').innerHTML=result.map(r=>{
  const effects=rows.filter(x=>x.report===r.id);
  return `<div class="record"><b>${r.title}</b><small>${r.domain} · ${r.measure} · ${r.version}</small><div>${effects.map(a=>`<button class="link" data-obs="${a.id}">${names[a.edge]} · ${sign(a.g)}</button>`).join(' &nbsp; ')}</div></div>`;
 }).join('')||'<p class="empty">No matching synthetic records.</p>';
 $('refs').scrollTop=0;
 save('reports',result.map(r=>({...r,shown_edges:rows.filter(x=>x.report===r.id).map(x=>x.edge).join(' / ')})));
}
function events(){
 for(const key of ['version','model','scope','edge'])$(key).onchange=render;
 $('factor').onchange=moderators;
 $('sort').onchange=forest;
 $('sources').onchange=$('search').oninput=sources;
 $('edit').onclick=()=>{const open=$('filters').classList.toggle('open');$('edit').textContent=open?'Done':'Filters';$('edit').setAttribute('aria-expanded',String(open))};
 $('reset').onclick=()=>{
  for(const [id,v] of Object.entries({version:meta.latest,model:'network',scope:'all',edge:meta.edges[0],factor:'domain',sort:'g',search:'',sources:'edge'}))$(id).value=v;
  render();
 };
 document.addEventListener('click',event=>{
  const elem=event.target.closest('[data-compare],[data-wave],[data-obs],[data-id],[data-export],[data-section]');
  if(!elem)return;
  const d=elem.dataset;
  if(d.compare){$('edge').value=d.compare;render()}
  if(d.wave){$('version').value=d.wave;render();$('pooled').scrollIntoView()}
  if(d.id)inspect(d.id);
  if(d.export)download(d.export);
  if(d.section==='reports'){$('sources').value='all';$('search').value='';sources()}
  if(d.obs){
   const rec=state.raw.find(a=>a.id===d.obs);
   $('edge').value=rec.edge;render();inspect(rec.id);
   $('rows').querySelector('[aria-pressed=true]').scrollIntoView({block:'center'});
   $('detail').scrollIntoView({block:'nearest'});
  }
 });
 let id;
 window.addEventListener('resize',()=>{clearTimeout(id);id=setTimeout(()=>{forest();trend()},100)});
}
async function init(){
 const [a,b,c,d]=await Promise.all(['meta','history','forest','studies'].map(loadFile));
 meta=a;historyData=b.versions;forestData=c.effects;reports=new Map(d.studies.map(r=>[r.id,r]));
 $('version').innerHTML=options([...historyData].reverse().map(r=>[r.id,`${r.id} · ${r.all.reports} reports`]));
 $('edge').innerHTML=options(Object.entries(names));
 $('version').value=meta.latest;
 document.querySelector('main').hidden=false;
 $('loading').hidden=true;
 events();render();
}
init().catch(()=>{
 document.querySelector('main').hidden=true;
 $('loading').hidden=false;$('totals').textContent='';
 $('loading').textContent=location.protocol==='file:'?'Open this demo through a local web server or GitHub Pages.':'Synthetic files are unavailable or do not match this build. Please reload the complete demo.';
});

(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const state = { all: [], query: '', filter: 'all', sort: 'score' };
  const el = { grid: $('#job-grid'), count: $('#result-count'), status: $('#dataset-status'), empty: $('#empty-state') };
  const config = window.CLOUD_RADAR_CONFIG || {};
  if (config.githubUrl) $('#repo-link').href = config.githubUrl;

  // Small RFC-4180-compatible parser. No dependency, CDN, build step or cookie required.
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const rows = []; let row = [], value = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i+1] === '"') { value += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else value += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(value); value = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i+1] === '\n') i++;
        row.push(value); value = '';
        if (row.some(v => v !== '')) rows.push(row);
        row = [];
      } else value += ch;
    }
    if (value !== '' || row.length) { row.push(value); rows.push(row); }
    if (!rows.length) return [];
    const headers = rows.shift().map(s => s.trim().toLowerCase().replaceAll(' ', '_'));
    return rows.map(cells => Object.fromEntries(headers.map((h,i) => [h, (cells[i] || '').trim()])));
  }
  function isRemote(job) { return /\bremote\b/i.test(job.work_mode) && !/not verified|not specified/i.test(job.work_mode); }
  function isHealthcare(job) { return /^(yes|adjacent)/i.test(job.healthcare) || /health|medtech|biotech|pharma/i.test(job.industry); }
  function hasCloud(job, cloud) {
    const s = [job.skills, job.role].join(' ').toLowerCase();
    if (cloud === 'aws') return /\baws\b|amazon|\beks\b|\becs\b|\bec2\b|cloudformation/.test(s);
    return /\bazure\b|\baks\b|microsoft/.test(s);
  }
  function safeHttp(url) { try { const u = new URL(url); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }
  function initials(name) { return name.split(/\s+/).filter(x=>/\w/.test(x)).slice(0,2).map(x=>x[0].toUpperCase()).join(''); }
  function node(tag, className, text) { const n = document.createElement(tag); if(className)n.className=className; if(text !== undefined)n.textContent=text; return n; }
  function dateLabel(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return 'Date not available'; const [y,m,d]=v.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}); }
  function buildCard(job, index) {
    const card=node('article','job-card'); card.style.setProperty('--card-index', String(Math.min(index,20)));
    const top=node('div','job-card-top'); const logo=node('div','company-monogram',initials(job.company));
    const meta=node('div','company-meta');meta.append(node('span','company-name',job.company),node('span','company-industry',job.industry || 'Industry unspecified'));
    top.append(logo,meta); const score=node('div','match-score');score.append(node('strong','',job.score || '—'),node('span','','FIT / 100'));top.append(score);card.append(top);
    card.append(node('h3','job-title',job.role || 'Role not specified'));
    const details=node('div','job-details');for(const [icon,txt] of [['⌖',job.location || 'Location unspecified'],['◷',job.experience || 'Experience unspecified'],['◌',job.work_mode || 'Work arrangement unspecified']]){const d=node('span','detail-line');d.append(node('span','detail-icon',icon),node('span','',txt));details.append(d);}card.append(details);
    const tags=node('div','tag-list'); if(hasCloud(job,'aws'))tags.append(node('span','tag tag-cloud','AWS'));if(hasCloud(job,'azure'))tags.append(node('span','tag tag-cloud','Azure'));if(isHealthcare(job))tags.append(node('span','tag tag-health','Healthcare'));
    const extras=(job.skills || '').split(';').map(x=>x.trim()).filter(x=>x && !/^(aws|azure|aks|ecs|ec2|amazon)/i.test(x)).slice(0,3);extras.forEach(s=>tags.append(node('span','tag',s)));card.append(tags);
    const foot=node('div','job-foot');const when=node('div','job-when');when.append(node('span','',`Discovered ${dateLabel(job.discovered_at)}`),node('small','','Listing availability not independently confirmed'));
    const href=safeHttp(job.apply_url);const link=node('a','apply-link',href?'View role ↗':'Link unavailable');link.href=href || '#';if(href){link.target='_blank';link.rel='noopener noreferrer';}else{link.setAttribute('aria-disabled','true');link.addEventListener('click',e=>e.preventDefault())}foot.append(when,link);card.append(foot);return card;
  }
  function display() {
    const q=state.query.toLowerCase(); let jobs=state.all.filter(job=>{
      if(q && ![job.company,job.role,job.skills,job.industry,job.location,job.experience].join(' ').toLowerCase().includes(q))return false;
      if(state.filter==='aws' && !hasCloud(job,'aws'))return false;
      if(state.filter==='azure' && !hasCloud(job,'azure'))return false;
      if(state.filter==='remote' && !isRemote(job))return false;
      if(state.filter==='healthcare' && !isHealthcare(job))return false;
      return true;
    });
    if(state.sort==='company')jobs.sort((a,b)=>a.company.localeCompare(b.company));
    else if(state.sort==='newest')jobs.sort((a,b)=>(b.discovered_at||'').localeCompare(a.discovered_at||'') || Number(b.score)-Number(a.score));
    else jobs.sort((a,b)=>Number(b.score)-Number(a.score)||a.company.localeCompare(b.company));
    el.grid.replaceChildren(...jobs.map(buildCard)); el.empty.hidden=jobs.length>0;el.count.textContent=`${jobs.length} ${jobs.length===1?'opportunity':'opportunities'} found`;
  }
  function setFilter(f) {state.filter=f;document.querySelectorAll('[data-filter]').forEach(b=>{const selected=b.dataset.filter===f;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});display();}
  $('#quick-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(b)setFilter(b.dataset.filter)});
  $('#search').addEventListener('input',e=>{state.query=e.target.value.trim();display()});
  $('#sort').addEventListener('change',e=>{state.sort=e.target.value;display()});
  $('#reset-btn').addEventListener('click',()=>{$('#search').value='';state.query='';setFilter('all')});
  document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();$('#search').focus();}});
  async function load() {
    const csvUrl=config.csvUrl || './data/jobs.csv';const fallback=config.fallbackCsvUrl || './data/jobs.csv';
    let content='',usedFallback=false;
    try{const r=await fetch(csvUrl,{cache:'no-store'});if(!r.ok)throw Error(`HTTP ${r.status}`);content=await r.text();}
    catch(err){if(csvUrl===fallback)throw err;const r=await fetch(fallback);if(!r.ok)throw Error('Cannot read public or fallback CSV');content=await r.text();usedFallback=true;}
    state.all=parseCSV(content).filter(j=>j.company&&j.role&&safeHttp(j.apply_url));
    $('#metric-total').textContent=String(state.all.length).padStart(2,'0');
    $('#metric-cloud').textContent=String(state.all.filter(j=>hasCloud(j,'aws')||hasCloud(j,'azure')).length).padStart(2,'0');
    $('#metric-remote').textContent=String(state.all.filter(isRemote).length).padStart(2,'0');
    const latest=[...state.all].map(j=>j.discovered_at).sort().at(-1);$('#metric-date').textContent=latest?dateLabel(latest):'Not available';
    el.status.replaceChildren(node('span','status-indicator'),document.createTextNode(usedFallback?'Snapshot loaded':'Public dataset loaded'));
    display();
  }
  load().catch(err=>{console.error(err);el.status.textContent='Dataset unavailable';el.count.textContent='Unable to load job data';el.grid.replaceChildren();el.empty.hidden=false;el.empty.querySelector('h3').textContent='Could not read the CSV feed';el.empty.querySelector('p').textContent='Open via a static web server or check the configured public CSV URL.';$('#metric-total').textContent='—';});
})();
(() => {
  'use strict';
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => [...scope.querySelectorAll(s)];
  const config = window.JOB_MANAGER_CONFIG || {};
  const KEY = 'job-manager.private.v2';
  const SESSION = 'job-manager.session.v2';
  let syncErrors = [];
  let syncing = false;
  let accessToken = null;
  let tokenClient = null;
  const state = { jobs: [], applications: [], startups: [], referrals: [], activity: [], view: 'overview', persist: false };
  const titles = { overview: 'Overview', jobs: 'Job explorer', applications: 'Applications', startups: 'Startup radar', referrals: 'Referral radar', activity: 'Activity & logs' };
  const schemas = {
    applications: ['company', 'role', 'status'],
    jobs: ['company', 'role'],
    startups: ['company', 'role'],
    referrals: ['company', 'role'],
    activity: ['task', 'status']
  };
  const alias = {
    'application_id': 'application_id', 'applied_at': 'applied_at', 'application_method': 'application_method',
    'last_recruiter_email_at': 'last_recruiter_email_at', 'next_action': 'next_action',
    'follow-up_due': 'follow_up_due', 'follow_up_due': 'follow_up_due', 'apply_url': 'apply_url',
    'remote_policy': 'work_mode', 'work_mode': 'work_mode', 'healthcare_relevance': 'healthcare',
    'match_score': 'score', 'discovered_at': 'discovered_at', 'run_time': 'run_time',
    'new_records': 'new_records', 'source_range': 'source_range', 'potential_referrer': 'potential_referrer',
    'funding_round': 'funding_round', 'funding_date': 'funding_date', 'funding_source': 'funding_source',
    'hiring_evidence': 'hiring_evidence', 'referral_channel': 'referral_channel', 'public_profile_url': 'public_profile_url'
  };
  const safeText = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const safeUrl = v => { try { let u = new URL(String(v || '')); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const normKey = x => alias[x] || x;
  const keyFromHeader = x => normKey(String(x || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const fmt = x => String(x || '').match(/^\d{4}-\d\d-\d\d$/) ? new Date(`${x}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : (x || '—');
  const initials = s => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('');
  const nonempty = s => String(s ?? '').trim();
  const notice = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('visible'); clearTimeout(notice.timer); notice.timer = setTimeout(() => t.classList.remove('visible'), 3300); };
  function parseCSV(input) {
    const text = String(input).replace(/^\uFEFF/, '');
    const rows = []; let row = [], val = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { val += '"'; i++; }
        else if (c === '"') quoted = false;
        else val += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(val); val = ''; }
      else if (c === '\r' || c === '\n') {
        if (c === '\r' && text[i+1] === '\n') i++;
        row.push(val); val = '';
        if (row.some(x => x.trim())) rows.push(row);
        row = [];
      } else val += c;
    }
    if (quoted) throw Error('CSV has an unclosed quoted field.');
    if (val || row.length) { row.push(val); rows.push(row); }
    if (!rows.length) throw Error('This CSV is empty.');
    const headers = rows.shift().map(keyFromHeader);
    if (!headers.some(Boolean)) throw Error('No CSV header row found.');
    return rows.map(cells => Object.fromEntries(headers.map((k, i) => [k, (cells[i] || '').trim()])));
  }
  function exportCSV(items) {
    if (!items.length) { notice('No records to export yet'); return; }
    const columns = [...new Set(items.flatMap(x => Object.keys(x)))];
    const quote = s => { const v = String(s ?? ''); return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    return [columns.map(quote).join(','), ...items.map(row => columns.map(c => quote(row[c])).join(','))].join('\r\n');
  }
  function download(name, text, mime = 'text/csv;charset=utf-8') {
    const blob = new Blob(['\uFEFF', text], {type: mime}); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 7000);
  }
  function hydrate() {
    try {
      const raw = sessionStorage.getItem(SESSION) || localStorage.getItem(KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      for (const section of ['applications', 'startups', 'referrals', 'activity']) if (Array.isArray(obj[section])) state[section] = obj[section];
      if (Array.isArray(obj.jobs)) state.jobs = obj.jobs;
      state.persist = !!localStorage.getItem(KEY);
    } catch (err) { console.warn('Private local data could not be loaded', err); }
  }
  function save() {
    const data = JSON.stringify(Object.fromEntries(['applications', 'startups', 'referrals', 'activity', 'jobs'].map(k => [k, state[k]])));
    try {
      sessionStorage.setItem(SESSION, data);
      if (state.persist) localStorage.setItem(KEY, data);
      else localStorage.removeItem(KEY);
    } catch { notice('Browser storage unavailable. Export a CSV backup.'); }
  }
  function view(name) {
    if (!titles[name]) return;
    state.view = name;
    $$('.view').forEach(x => x.classList.toggle('active', x.id === `view-${name}`));
    $$('.nav-link').forEach(x => x.classList.toggle('active', x.dataset.view === name));
    $('#breadcrumb-title').textContent = titles[name];
    $('#sidebar').classList.remove('open');
    history.replaceState({}, '', `#${name}`);
    render();
  }
  function statusType(status) {
    const s = String(status || '').toLowerCase();
    if (/offer|under review|interview invited|accepted/.test(s)) return 'good';
    if (/reject|closed|mismatch|no matching/.test(s)) return 'bad';
    if (/request|pending|screen|interview/.test(s)) return 'warn';
    return '';
  }
  function statusPill(s) { return `<span class="status-pill ${statusType(s)}">${safeText(s || 'Unknown')}</span>`; }
  function isRemote(j) { return /remote/i.test(j.work_mode || '') && !/not verified|not specified/i.test(j.work_mode || ''); }
  function hasCloud(j, which) {
    const s = `${j.skills || ''} ${j.role || ''}`.toLowerCase();
    return which === 'aws' ? /\baws\b|\beks\b|\becs\b|\bec2\b|amazon|cloudformation/.test(s) : /azure|\baks\b|microsoft/.test(s);
  }
  function isHealthcare(j) { return /^(yes|adjacent)/i.test(j.healthcare || '') || /health|medtech|biotech|pharma|insurance/i.test(j.industry || ''); }
  function isOpen(a) { return !/reject|closed|mismatch|no matching|withdraw/i.test(a.status || ''); }
  function isInterview(a) { return /interview|screen|technical/i.test(a.status || '') || /interview/i.test(a.notes || ''); }
  function needsAttention(a) {
    return isOpen(a) && /follow|reply|respond|submit|fill|review|confirm|request|schedule|await|call|form|details/i.test(a.next_action || '') && !/no action|none|await recruitment decision/i.test(a.next_action || '');
  }
  function tile(label, value, sub, icon, primary = false) { return `<div class="stat-card ${primary ? 'primary' : ''}"><span class="stat-label">${safeText(label)}</span><span class="stat-icon">${icon}</span><div class="stat-value">${safeText(value)}</div><div class="stat-desc">${safeText(sub)}</div></div>`; }
  function smallTile(label, num) { return `<div class="mini-stat"><span>${safeText(label)}</span><strong>${safeText(num)}</strong></div>`; }
  function renderOverview() {
    const apps = state.applications, jobs = state.jobs;
    const offers = apps.filter(x => /offer/i.test(x.status || '')).length;
    const interviews = apps.filter(isInterview).length;
    const attention = apps.filter(needsAttention);
    $('#overview-stats').innerHTML = tile('TRACKED JOB LEADS', jobs.length, 'Live sheet job discoveries', '↗', true) + tile('RECRUITMENT CASES', apps.length, 'Applications and recruiter contacts', '▤') + tile('INTERVIEW SIGNALS', interviews, 'Cases with interview activity', '◉') + tile('OFFERS RECEIVED', offers, 'From application history', '✳');
    const stageGroups = [
      ['Offers', apps.filter(x => /offer/i.test(x.status || '')).length, 'dark'],
      ['Interview stage', apps.filter(x => /interview|screen/i.test(x.status || '')).length, ''],
      ['Under review', apps.filter(x => /under review|applied/i.test(x.status || '')).length, 'blue'],
      ['Details / follow-up', apps.filter(x => /request|pending|acknowledge|registration/i.test(x.status || '')).length, 'gold'],
      ['Closed / not selected', apps.filter(x => /reject|closed|mismatch|no matching/i.test(x.status || '')).length, '']
    ];
    const biggest = Math.max(1, ...stageGroups.map(x => x[1]));
    $('#stage-chart').innerHTML = apps.length ? stageGroups.map(([name, count, color]) => `<div class="bar-line"><span class="bar-label">${name}</span><div class="bar-track"><div class="bar-fill ${color}" style="width:${Math.max(0, count / biggest * 100)}%"></div></div><span class="bar-count">${count}</span></div>`).join('') : emptyMini('Application history is loading or the sheet is not publicly readable.');
    const awsOnly = jobs.filter(x => hasCloud(x, 'aws') && !hasCloud(x, 'azure')).length;
    const both = jobs.filter(x => hasCloud(x, 'aws') && hasCloud(x, 'azure')).length;
    const azureOnly = jobs.filter(x => hasCloud(x, 'azure') && !hasCloud(x, 'aws')).length;
    const other = Math.max(0, jobs.length - awsOnly - both - azureOnly);
    const total = Math.max(1, jobs.length);
    const slice = [awsOnly, azureOnly, both, other]; let last = 0;
    const colors = ['#254d3d', '#a7d39e', '#dabb83', '#e4eae1'];
    const gradient = slice.map((n, i) => { const start = last; last += n / total * 100; return `${colors[i]} ${start}% ${last}%`; }).join(',');
    $('#cloud-chart').innerHTML = `<div class="donut-layout"><div class="donut" style="background:conic-gradient(${gradient})"><div class="donut-hole"><strong>${jobs.length}</strong><small>job leads</small></div></div><div class="legend">${[['AWS only', awsOnly], ['Azure only', azureOnly], ['Multi-cloud', both], ['Other / unknown', other]].map(([k, n], i) => `<div class="legend-item"><span class="legend-color" style="background:${colors[i]}"></span>${k}<strong>${n}</strong></div>`).join('')}</div></div>`;
    $('#welcome-strip').style.display = apps.length ? 'none' : 'flex';
    $('#action-list').innerHTML = attention.length ? attention.slice(0, 5).map(a => `<div class="list-entry"><span class="entry-icon">${safeText(initials(a.company))}</span><span class="entry-main"><strong>${safeText(a.company)}</strong><small>${safeText(a.next_action || a.role)}</small></span>${statusPill(a.status)}</div>`).join('') : emptyMini(apps.length ? 'No actionable follow-ups detected.' : 'Application history has not loaded. Check data connection.');
    $('#featured-jobs').innerHTML = jobs.length ? [...jobs].sort((a,b) => Number(b.score||0)-Number(a.score||0)).slice(0, 5).map(j => `<div class="list-entry"><span class="entry-icon">${safeText(initials(j.company))}</span><span class="entry-main"><strong>${safeText(j.role)}</strong><small>${safeText(j.company)} · ${safeText(j.location)}</small></span><span class="entry-side">${safeText(j.score || '?')}/100</span></div>`).join('') : emptyMini('Job feed is unavailable.');
  }
  function emptyMini(str) { return `<div class="empty-mini">${safeText(str)}</div>`; }
  function emptyDataset(name) { return `<div class="empty-data"><div class="empty-icon">◌</div><strong>No ${safeText(name)} loaded</strong><p>The linked Google Sheets tab may be empty or not accessible anonymously.</p><button class="btn btn-primary" data-refresh>↻ Retry connection</button></div>`; }
  function renderJobs() {
    const jobs = state.jobs, remote = jobs.filter(isRemote).length, health = jobs.filter(isHealthcare).length;
    $('#job-stats').innerHTML = smallTile('TOTAL JOB LEADS', jobs.length) + smallTile('AWS ROLES', jobs.filter(j => hasCloud(j, 'aws')).length) + smallTile('AZURE ROLES', jobs.filter(j => hasCloud(j, 'azure')).length) + smallTile('REMOTE / HEALTHCARE', `${remote} / ${health}`);
    const q = $('#jobs-search').value.toLowerCase().trim(), filter = $('#jobs-filter').value;
    let list = jobs.filter(j => {
      if (q && !Object.values(j).join(' ').toLowerCase().includes(q)) return false;
      if (filter === 'aws') return hasCloud(j, 'aws');
      if (filter === 'azure') return hasCloud(j, 'azure');
      if (filter === 'remote') return isRemote(j);
      if (filter === 'healthcare') return isHealthcare(j);
      return true;
    });
    const sort = $('#jobs-sort').value;
    list.sort((a,b) => sort === 'company' ? (a.company||'').localeCompare(b.company||'') : sort === 'newest' ? (b.discovered_at||'').localeCompare(a.discovered_at||'') : Number(b.score||0)-Number(a.score||0));
    $('#jobs-result-count').textContent = `${list.length} OF ${jobs.length} OPPORTUNITIES`;
    $('#jobs-list').innerHTML = list.length ? list.map(j => {
      const url = safeUrl(j.apply_url || j.source_url);
      const tags = [j.experience, j.location, j.work_mode].filter(Boolean).filter(v=>!/not verified/i.test(v)).slice(0, 3);
      return `<article class="job-card"><div class="job-card-head"><div class="company-avatar">${safeText(initials(j.company))}</div><div><div class="job-company">${safeText(j.company)}</div><div class="job-role">${safeText(j.role)}</div></div></div><div class="job-tags">${tags.map(t=>`<span class="tag">${safeText(t)}</span>`).join('')}${isHealthcare(j)?'<span class="tag green">Healthcare</span>':''}</div><div class="job-company" title="${safeText(j.skills)}">${safeText((j.skills||'Skills unavailable').slice(0,110))}</div><div class="job-foot"><span class="job-fit"><strong>${safeText(j.score||'—')}/100</strong> estimated fit</span>${url?`<a class="apply-link" href="${safeText(url)}" target="_blank" rel="noopener noreferrer">View original ↗</a>`:'<span class="tag">Link unavailable</span>'}</div></article>`;
    }).join('') : emptyMini(jobs.length ? 'No results match these filters.' : 'No job leads loaded.');
  }
  function renderApplications() {
    const all = state.applications;
    $('#application-stats').innerHTML = smallTile('TOTAL CASES', all.length) + smallTile('ACTIVE CASES', all.filter(isOpen).length) + smallTile('INTERVIEW SIGNALS', all.filter(isInterview).length) + smallTile('OFFERS', all.filter(a=>/offer/i.test(a.status||'')).length);
    const filter = $('#applications-filter'); const current = filter.value;
    filter.innerHTML = '<option value="all">All statuses</option>' + [...new Set(all.map(a=>a.status).filter(Boolean))].sort().map(s=>`<option value="${safeText(s)}">${safeText(s)}</option>`).join('');
    filter.value = [...filter.options].some(o=>o.value===current) ? current : 'all';
    const q = $('#applications-search').value.toLowerCase().trim();
    const list = all.filter(a => (filter.value==='all'||a.status===filter.value) && (!q || Object.values(a).join(' ').toLowerCase().includes(q))).sort((a,b)=>(b.applied_at||'').localeCompare(a.applied_at||''));
    $('#applications-result-count').textContent = `${list.length} OF ${all.length} RECRUITMENT CASES`;
    $('#applications-list').innerHTML = list.length ? list.map(a=>{
      const id = all.indexOf(a); const link = safeUrl(a.apply_url);
      return `<tr><td><div class="table-primary">${safeText(a.company||'Unknown')}</div><div class="table-secondary">${safeText(a.role||'Unspecified role')}</div></td><td>${statusPill(a.status)}</td><td>${safeText(fmt(a.applied_at))}</td><td><div class="action-text">${safeText(a.next_action||'—')}</div></td><td><div class="row-actions"><button class="icon-btn" data-edit-index="${id}" title="View or edit" aria-label="Edit application">✎</button>${link?`<a class="icon-btn" href="${safeText(link)}" target="_blank" rel="noopener noreferrer" aria-label="View listing">↗</a>`:''}<button class="icon-btn danger" data-delete-index="${id}" title="Delete local record" aria-label="Delete record">×</button></div></td></tr>`;
    }).join('') : `<tr><td colspan="5">${emptyDataset('applications')}</td></tr>`;
  }
  function renderStartups() {
    const arr=state.startups;
    $('#startup-stats').innerHTML=smallTile('STARTUPS TRACKED',arr.length)+smallTile('HEALTHCARE / MEDTECH',arr.filter(isHealthcare).length)+smallTile('FUNDING SIGNALS',arr.filter(x=>x.funding_round||x.funding_date).length)+smallTile('DIRECT JOB LINKS',arr.filter(x=>safeUrl(x.apply_url)).length);
    const q=$('#startups-search').value.trim().toLowerCase();const list=arr.filter(x=>!q||Object.values(x).join(' ').toLowerCase().includes(q));
    $('#startups-list').innerHTML=list.length?list.map(x=>`<article class="detail-item"><div class="detail-head"><div><h3>${safeText(x.company)}</h3><p>${safeText(x.sector||'Sector not specified')} · ${safeText(x.role||'Role unverified')}</p></div>${x.match_score||x.score?`<span class="status-pill good">${safeText(x.match_score||x.score)}/100 fit</span>`:''}</div><div class="detail-meta">${[x.funding_round,x.funding_date,x.experience,x.healthcare].filter(Boolean).map(t=>`<span class="tag">${safeText(t)}</span>`).join('')}</div><p>${safeText(x.hiring_evidence||x.verification||'Hiring evidence not provided')}</p><div class="detail-foot"><span class="table-secondary">Source information from Google Sheets</span>${safeUrl(x.apply_url||x.source_url)?`<a class="apply-link" href="${safeText(safeUrl(x.apply_url||x.source_url))}" target="_blank" rel="noopener noreferrer">View source ↗</a>`:''}</div></article>`).join(''):emptyDataset('startup leads');
  }
  function renderReferrals() {
    const arr=state.referrals;
    $('#referral-stats').innerHTML=smallTile('REFERRAL LEADS',arr.length)+smallTile('CONTACTED',arr.filter(x=>/^(yes|true|contacted)$/i.test(x.contacted||'')).length)+smallTile('REPLIES RECORDED',arr.filter(x=>x.reply).length)+smallTile('HIGH PRIORITY',arr.filter(x=>/high|urgent/i.test(x.priority||'')).length);
    const q=$('#referrals-search').value.trim().toLowerCase();const list=arr.filter(x=>!q||Object.values(x).join(' ').toLowerCase().includes(q));
    $('#referrals-list').innerHTML=list.length?list.map(x=>`<article class="detail-item"><div class="detail-head"><div><h3>${safeText(x.company)}</h3><p>${safeText(x.role||'Role unspecified')}</p></div>${statusPill(x.priority||'Unprioritized')}</div><div class="detail-meta"><span class="tag">${safeText(x.referral_channel||'Referral channel unknown')}</span>${x.potential_referrer?`<span class="tag">${safeText(x.potential_referrer)}</span>`:''}${x.contacted?`<span class="tag">Contacted: ${safeText(x.contacted)}</span>`:''}</div><p>${safeText(x.reply||x.verification||'No outreach outcome recorded')}</p><div class="detail-foot"><span class="table-secondary">${safeText(x.relationship||'')}</span>${safeUrl(x.apply_url||x.public_profile_url)?`<a class="apply-link" href="${safeText(safeUrl(x.apply_url||x.public_profile_url))}" target="_blank" rel="noopener noreferrer">Open link ↗</a>`:''}</div></article>`).join(''):emptyDataset('referral leads');
  }
  function renderActivity() {
    const arr=state.activity;
    $('#activity-stats').innerHTML=smallTile('RECORDED RUNS',arr.length)+smallTile('COMPLETED',arr.filter(x=>/completed|success/i.test(x.status||'')).length)+smallTile('FAILED',arr.filter(x=>/fail|error/i.test(x.status||'')).length)+smallTile('RECORDS DISCOVERED',arr.reduce((s,x)=>s+(Number(x.new_records)||0),0));
    $('#activity-list').innerHTML=arr.length?[...arr].reverse().map(x=>`<tr><td>${safeText(fmt(x.run_time))}</td><td><span class="table-primary">${safeText(x.task||'—')}</span></td><td>${statusPill(x.status)}</td><td>${safeText(x.new_records||'0')}</td><td><span class="action-text">${safeText(x.notes||x.errors||'—')}</span></td></tr>`).join(''):`<tr><td colspan="5">${emptyDataset('run logs')}</td></tr>`;
  }
  function render() {
    $('#nav-jobs').textContent=state.jobs.length;$('#nav-applications').textContent=state.applications.length;
    $('#nav-startups').textContent=state.startups.length;$('#nav-referrals').textContent=state.referrals.length;
    if(state.view==='overview')renderOverview();
    if(state.view==='jobs')renderJobs();
    if(state.view==='applications')renderApplications();
    if(state.view==='startups')renderStartups();
    if(state.view==='referrals')renderReferrals();
    if(state.view==='activity')renderActivity();
  }
  function openImport(section='applications') {
    $('#import-dataset').value=section;$('#csv-file').value='';$('#file-label').textContent='Select a .csv export from Google Sheets';$('#import-message').textContent='';$('#remember-data').checked=state.persist;$('#import-dialog').showModal();
  }
  function openApplication(index = null) {
    const form=$('#application-form');form.reset();$('#application-form-title').textContent=index===null?'Add application':'Edit application';
    if(index!==null){const app=state.applications[index];if(!app)return;const statusSelect=$('#form-status');if(app.status && ![...statusSelect.options].some(o=>o.value===app.status)){const opt=document.createElement('option');opt.value=app.status;opt.textContent=app.status;statusSelect.append(opt);}for(const element of form.elements){if(element.name&&app[element.name]!==undefined)element.value=app[element.name]||'';}$('#form-application-id').value=String(index);}else $('#form-application-id').value='';
    $('#application-dialog').showModal();
  }
  async function handleImport(e) {
    e.preventDefault();const file=$('#csv-file').files[0];const dataset=$('#import-dataset').value;
    if(!file){$('#import-message').textContent='Select a CSV file first.';return;}
    if(file.size>7*1024*1024){$('#import-message').textContent='CSV exceeds 7 MB. Export a smaller file.';return;}
    try {
      const csv=await file.text();const rows=parseCSV(csv);if(!rows.length)throw Error('No data rows were found.');
      const needed=schemas[dataset];if(!needed.every(k=>k in rows[0]))throw Error(`Wrong CSV headers. Expected: ${needed.join(', ')}. Export the correct Google Sheets tab.`);
      const clean=rows.filter(x=>Object.values(x).some(v=>v));
      if(dataset==='jobs'){
        const map=new Map(state.jobs.map(j=>[(j.apply_url||`${j.company}|${j.role}`).toLowerCase(),j]));
        for(const j of clean)map.set((j.apply_url||`${j.company}|${j.role}`).toLowerCase(),j);
        state.jobs=[...map.values()];
      }else if(dataset==='applications'){
        const map=new Map(state.applications.map(j=>[j.application_id||`${j.company}|${j.role}|${j.applied_at}`,j]));
        for(const j of clean)map.set(j.application_id||`${j.company}|${j.role}|${j.applied_at}`,j);
        state.applications=[...map.values()];
      }else state[dataset]=clean;
      state.persist=$('#remember-data').checked;save();$('#import-dialog').close();render();notice(`${clean.length} ${dataset} records imported locally`);
    } catch(err) {$('#import-message').textContent=err.message||'CSV import failed.';}
  }
  function applicationSubmit(e){
    e.preventDefault();const form=e.currentTarget, f=new FormData(form), obj=Object.fromEntries(f.entries());const raw=$('#form-application-id').value;
    if(raw!==''){
      const old=state.applications[Number(raw)];state.applications[Number(raw)]={...old,...obj,application_id:old.application_id};
    }else{
      obj.application_id=`manual-${Date.now()}`;obj.last_checked=new Date().toISOString().slice(0,10);
      state.applications.push(obj);
    }
    save();$('#application-dialog').close();render();notice('Saved locally only. Update the Google Sheet to sync across devices.');
  }
  function attach() {
    $$('.nav-link,[data-view]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();view(b.dataset.view);}));
    $$('[data-goto]').forEach(b=>b.addEventListener('click',()=>view(b.dataset.goto)));
    $('#menu-toggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
    document.addEventListener('click',e=>{
      const importBtn=e.target.closest('[data-open-import]');if(importBtn)openImport(state.view==='overview'?'applications':state.view);
      if(e.target.closest('[data-refresh]'))syncSheets();
      const edit=e.target.closest('[data-edit-index]');if(edit)openApplication(Number(edit.dataset.editIndex));
      const del=e.target.closest('[data-delete-index]');if(del){const index=Number(del.dataset.deleteIndex);const a=state.applications[index];if(a&&confirm(`Delete ${a.company}'s local application record? This does not change Google Sheets.`)){state.applications.splice(index,1);save();render();notice('Local application deleted');}}
      if(e.target.closest('[data-close-dialog]'))e.target.closest('dialog').close();
    });
    $('#sync-button').addEventListener('click',syncSheets);
    $('#google-auth-button').addEventListener('click', () => accessToken ? signOut() : signIn());
    $('#csv-file').addEventListener('change',e=>$('#file-label').textContent=e.target.files[0]?.name||'Select a .csv export from Google Sheets');
    $('#import-form').addEventListener('submit',handleImport);
    $('#add-application').addEventListener('click',()=>openApplication());
    $('#application-form').addEventListener('submit',applicationSubmit);
    ['#jobs-search','#jobs-filter','#jobs-sort'].forEach(k=>$(k).addEventListener('input',renderJobs));
    ['#applications-search','#applications-filter'].forEach(k=>$(k).addEventListener('input',renderApplications));
    $('#startups-search').addEventListener('input',renderStartups);
    $('#referrals-search').addEventListener('input',renderReferrals);
    $('#export-applications').addEventListener('click',()=>{const csv=exportCSV(state.applications);if(csv)download(`job-manager-applications-${new Date().toISOString().slice(0,10)}.csv`,csv);});
    $('#export-overview').addEventListener('click',()=>{
      const data=Object.fromEntries(['jobs','applications','startups','referrals','activity'].map(k=>[k,state[k]]));
      download(`job-manager-private-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(data,null,2),'application/json');
    });
    window.addEventListener('hashchange',()=>{const x=location.hash.slice(1);if(titles[x])view(x);});
  }
  async function fetchSheet(dataset, url) {
    const response = await fetch(url, { cache: 'no-store', redirect: 'follow' });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const body = await response.text();
    if (/^\s*<!doctype html|^\s*<html/i.test(body)) throw Error('Google returned an HTML sign-in page instead of CSV');
    const rows = parseCSV(body);
    const required = schemas[dataset];
    if (!rows.length) return [];
    if (!required.every(k => k in rows[0])) throw Error('Unexpected columns or Google login response');
    return rows.filter(x => Object.values(x).some(v => v));
  }
  function updateAuthButton() {
    const button = $('#google-auth-button');
    button.textContent = accessToken ? 'Sign out of Google' : 'Sign in with Google';
    button.title = accessToken ? 'Disconnect Google Sheets' : 'Allow read-only access to your Google Sheet';
    button.disabled = !accessToken && !config.googleClientId;
  }
  function googleClient() {
    if (!config.googleClientId) throw Error('Set googleClientId in config.js to enable Google sign-in.');
    if (!window.google?.accounts?.oauth2) throw Error('Google sign-in could not load. Check your connection or browser blockers.');
    if (!tokenClient) tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: config.googleClientId,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      callback: () => {}
    });
    return tokenClient;
  }
  function signIn() {
    try {
      const client = googleClient();
      client.callback = response => {
        if (response.error || !response.access_token) {
          notice('Google sign-in failed: ' + (response.error || 'no access token'));
          return;
        }
        accessToken = response.access_token;
        updateAuthButton();
        syncSheets();
      };
      client.requestAccessToken({ prompt: '' });
    } catch (error) { notice(error.message); }
  }
  function signOut() {
    if (accessToken && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(accessToken, () => {});
    accessToken = null;
    updateAuthButton();
    syncSheets();
  }
  async function fetchPrivateSheet(dataset) {
    const sheetId = new URL(config.sheetUrl).pathname.match(/\/spreadsheets\/d\/([^/]+)/)?.[1];
    const tab = config.sheetTabs?.[dataset];
    if (!sheetId || !tab) throw Error('Sheet ID or tab name is missing in config.js');
    const range = encodeURIComponent("'" + tab.replace(/'/g, "''") + "'");
    const url = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(sheetId) + '/values/' + range;
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store' });
    if (!response.ok) {
      if (response.status === 401) { accessToken = null; updateAuthButton(); }
      throw Error('Google Sheets API HTTP ' + response.status);
    }
    const values = (await response.json()).values || [];
    if (!values.length) return [];
    const csv = values.map(row => row.map(value => {
      const v = String(value ?? '');
      return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(',')).join('\n');
    const rows = parseCSV(csv);
    if (rows.length && !schemas[dataset].every(key => key in rows[0])) throw Error('Unexpected columns in ' + tab);
    return rows.filter(row => Object.values(row).some(Boolean));
  }
  function mergeApplications(sheetRows) {
    // Keep phone calls/manually entered records that only exist in this browser.
    const localManual = state.applications.filter(a => String(a.application_id || '').startsWith('manual-'));
    const ids = new Set(sheetRows.map(a => a.application_id).filter(Boolean));
    return [...sheetRows, ...localManual.filter(a => !ids.has(a.application_id))];
  }
  async function syncSheets() {
    if (syncing) return;
    syncing = true;
    const button = $('#sync-button');
    button.disabled = true; button.textContent = '◌ Syncing…';
    const indicator = $('#feed-indicator');
    indicator.textContent = 'Syncing Google Sheets';
    const sections = ['jobs','applications','startups','referrals','activity'];
    const sources = config.sources || {};
    const responses = await Promise.allSettled(sections.map(async key => ({ key, rows: await (accessToken ? fetchPrivateSheet(key) : key === 'jobs' ? fetchSheet(key, sources[key]) : Promise.reject(Error('Sign in with Google to load private data'))) })));
    const errors = []; let loaded = 0;
    for (let i = 0; i < responses.length; i++) {
      const result = responses[i], key = sections[i];
      if (result.status === 'fulfilled') {
        const rows = result.value.rows;
        state[key] = key === 'applications' ? mergeApplications(rows) : rows;
        loaded++;
      } else {
        errors.push(key + ': ' + (result.reason?.message || 'unavailable'));
        if (key === 'jobs' && !state.jobs.length) {
          try { state.jobs = await fetchSheet('jobs', config.fallbackJobsCsv || './data/jobs.csv'); }
          catch(e) { errors.push('Backup jobs: ' + e.message); }
        }
      }
    }
    syncErrors = errors;
    indicator.textContent = errors.length ? `${loaded}/5 live · ${errors.length} blocked` : 'All 5 tabs · Live';
    indicator.title = errors.length ? errors.join('\n') : 'Read-only Google Sheets data loaded';
    $('#sync-banner').hidden = !errors.length;
    $('#sync-banner-text').textContent = errors.length
      ? (accessToken ? `Some tabs could not load (${errors.join(' · ')}). Check Google Sheet access and tab names.` : 'Sign in with Google to load private tabs. Public jobs remain available.')
      : 'All five Google Sheets tabs updated.';
    button.disabled = false; button.textContent = '↻ Refresh data';
    syncing = false;
    render();
    if (loaded) notice(`Updated ${loaded} Google Sheets tabs`);
  }
  async function initialize() {
    hydrate();attach();updateAuthButton();
    $('#today-label').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
    if(config.githubUrl)$('#github-link').href=config.githubUrl;
    view(titles[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
    await syncSheets();
  }
  initialize();
})();
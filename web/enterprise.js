'use strict';
// Presentation extensions share app.js controllers and never start work implicitly.

// The TransUnion loader, used for startup, page switches, requests and mismatch analysis.
function dcLoader(){return '<img class="tu-loader" src="/assets/transunion-loader.svg" alt="">';}
let completionTimer=null,completionJob=null,completionRemaining=5,ruleDraftPrompt=null;
const appPreloaderStarted=performance.now();
const navStages=['navFiles','navScope','navPipeline','navResults'];
const stageNames=['Files & headers','Keys & scope','Pipeline & logs','Analysis'];
const filesDetails=document.createElement('details');filesDetails.id='uploadedSources';filesDetails.open=true;
const sourceSummary=document.createElement('summary');sourceSummary.id='uploadedSourcesTitle';sourceSummary.textContent='Choose your source files';filesDetails.append(sourceSummary);
const uploadedSourcesBody=document.createElement('div');uploadedSourcesBody.className='uploaded-sources-body is-visible';filesDetails.append(uploadedSourcesBody);
const fileGrid=$('uploadPanel').querySelector('.file-grid');fileGrid.before(filesDetails);uploadedSourcesBody.append(fileGrid,$('uploadPanel').querySelector('.settings'));
let uploadedSourcesCloseTimer=null;
function setUploadedSourcesOpen(open,animate=true){
 clearTimeout(uploadedSourcesCloseTimer);
 if(open){
  filesDetails.open=true;
  if(!animate)uploadedSourcesBody.classList.add('is-visible');
  else requestAnimationFrame(()=>uploadedSourcesBody.classList.add('is-visible'));
  sourceSummary.setAttribute('aria-expanded','true');
 }else{
  uploadedSourcesBody.classList.remove('is-visible');sourceSummary.setAttribute('aria-expanded','false');
  if(!animate)filesDetails.open=false;
  else uploadedSourcesCloseTimer=setTimeout(()=>{if(!uploadedSourcesBody.classList.contains('is-visible'))filesDetails.open=false;},420);
 }
}
sourceSummary.setAttribute('aria-expanded','true');
sourceSummary.addEventListener('click',event=>{event.preventDefault();setUploadedSourcesOpen(!filesDetails.open||!uploadedSourcesBody.classList.contains('is-visible'));});
$('uploadPanel').append($('headersPanel'));
$('navHeaders').closest('li').hidden=true;
$('navFiles').setAttribute('aria-label','Files & headers');$('navFiles').querySelector('.step-name').textContent='Files & headers';
for(const [i,id] of navStages.entries()){$(id).style.setProperty('--step',i);$(id).title=stageNames[i];$(id).setAttribute('aria-keyshortcuts','Alt+'+(i+1));const digit=$(id).querySelector('.step-number-value');if(digit)digit.textContent=String(i+1);}
// Preview follows applied headers and remains an optional inline view.
const preview=document.querySelector('.inline-preview');$('keysPanel').append(preview);$('keysPanel').querySelector('.section-title').append($('navPreview'));
const workspaceTransitionLoader=document.createElement('div');workspaceTransitionLoader.id='workspaceTransitionLoader';workspaceTransitionLoader.className='workspace-transition-loader';workspaceTransitionLoader.hidden=true;workspaceTransitionLoader.setAttribute('role','status');workspaceTransitionLoader.setAttribute('aria-live','polite');workspaceTransitionLoader.innerHTML='<span class="workspace-loader-card">'+dcLoader()+'<strong>Opening workspace…</strong></span>';$('mainWorkspace').append(workspaceTransitionLoader);
let workspaceTransitionStarted=0,workspaceTransitionTimer=null,workspaceTransitionPainted=false;
function startWorkspaceTransition(label='Opening workspace…'){
 clearTimeout(workspaceTransitionTimer);workspaceTransitionStarted=performance.now();workspaceTransitionPainted=false;
 workspaceTransitionLoader.querySelector('strong').textContent=label;workspaceTransitionLoader.hidden=false;
 requestAnimationFrame(()=>workspaceTransitionLoader.classList.add('active'));
}
function finishWorkspaceTransition(){
 workspaceTransitionPainted=true;if(typeof activeRequests!=='undefined'&&activeRequests>0)return;
 const remaining=Math.max(0,260-(performance.now()-workspaceTransitionStarted));clearTimeout(workspaceTransitionTimer);
 workspaceTransitionTimer=setTimeout(()=>{workspaceTransitionLoader.classList.remove('active');setTimeout(()=>{if(!workspaceTransitionLoader.classList.contains('active'))workspaceTransitionLoader.hidden=true;},180);},remaining);
}
for(const id of ['navFiles','navScope','navPipeline','navResults','navProjects','navHistory','navContainers','navProfiles','navDocs','menuContinueComparison'])$(id)?.addEventListener('click',event=>{if(!event.currentTarget.disabled)startWorkspaceTransition(`Opening ${event.currentTarget.getAttribute('aria-label')||event.currentTarget.textContent.trim()}…`);},{capture:true});
function syncFilesStage(name){
  const ready=!!job&&['ready','queued','running','complete'].includes(job.state);
  $('uploadPanel').classList.toggle('files-ready',ready);
  if(ready&&filesDetails.dataset.job!==job.id){filesDetails.dataset.job=job.id;setUploadedSourcesOpen(false,false);}
  sourceSummary.textContent=ready?`${job.files.left.name}  ↔  ${job.files.right.name}`:'Choose your source files';
  if(ready){
    for(const side of ['left','right']){$(side+'Name').textContent=job.files[side].name;$(side+'Size').textContent=bytes(job.files[side].size)+(side in (job.source_paths||{})?' · Server path':' · Uploaded');$(side+'File').disabled=true;}
    fileGrid.hidden=false;$('serverSourceFields').hidden=true;filesDetails.querySelector('.source-mode').hidden=true;
    $('delimiter').disabled=$('encoding').disabled=true;syncCustomDelimiter();
  }
  const fileSettings=$('uploadFormatSettings');if(fileSettings)fileSettings.hidden=ready;

  $('navPreview').hidden=!job||job.headers_reviewed===false||name!=='keysPanel';
  if(name==='headersPanel'){$('navFiles').setAttribute('aria-current','step');$('navFiles').classList.add('active');}
  if(name!=='keysPanel'&&previewExpanded)$('navPreview').click();
}
// Top-right actions are stable across both setup cards.
const scopeTitle=$('keysPanel').querySelector('.section-title'),scopeActions=document.createElement('div');scopeActions.className='stage-actions';scopeActions.append($('openComparisonRules'),$('scopeNext'));scopeTitle.append(scopeActions);
function fitKeysWorkspace(){
 const target=$('keysPanel'),grid=target.querySelector('.scope-grid');
 target.style.removeProperty('height');
 if(target.hidden||innerWidth<=1050){grid.style.removeProperty('--scope-grid-height');return;}
 const top=grid.getBoundingClientRect().top;
 grid.style.setProperty('--scope-grid-height',Math.max(320,innerHeight-top-40)+'px');
 requestAnimationFrame(syncScopeScrollbars);
}
window.addEventListener('resize',fitKeysWorkspace);
function compactScopeAction(button,label,icon){
 button.classList.add('scope-icon-action');button.setAttribute('aria-label',label);button.title=label;
 // icon: a Lucide name, or drawn paths for callers that still pass them.
 button.innerHTML=`<span class="scope-action-label">${label}</span><span class="scope-action-icon" aria-hidden="true">${/^[a-z-]+$/.test(icon)?`<svg class="lucide" aria-hidden="true" focusable="false"><use href="/assets/lucide-sprite.svg#${icon}"/></svg>`:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>`}</span>`;
}
const previewIcons={open:'eye',close:'eye-off'};
compactScopeAction($('navPreview'),'Preview files',previewIcons.open);
compactScopeAction($('openComparisonRules'),'Comparison rules','<path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6"/>');
for(const node of [...$('keysPanel').childNodes])if(node.nodeType===3&&node.textContent.trim()==='null')node.remove();
$('keysPanel').querySelector('.panel-footer').hidden=true;
// Preview files belongs to Keys & scope only; it stays there, beside the page title.
const originalPanel=panel;panel=function(name){originalPanel(name);if(name==='keysPanel'){scopeActions.prepend($('navPreview'));$('keysPanel').append(preview);}const active=document.querySelector('#mainWorkspace>section:not([hidden]),#mainWorkspace>#results:not([hidden])');if(active&&!reducedWorkspaceMotion())active.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});requestAnimationFrame(()=>{fitKeysWorkspace();finishWorkspaceTransition();});};
// app.js writes plain text into the button on every toggle; put the icon and label back.
$('navPreview').addEventListener('click',()=>{$('keysPanel').classList.toggle('preview-expanded',previewExpanded);compactScopeAction($('navPreview'),previewExpanded?'Close preview':'Preview files',previewExpanded?previewIcons.close:previewIcons.open);});

// Read server files directly; browser transfers remain resumable and independent.
uploadedSourcesBody.insertAdjacentHTML('afterbegin','<div class="source-mode" role="group" aria-label="File source"><button id="computerSource" class="subtle" aria-pressed="true">Upload from computer</button><button id="serverSource" class="subtle" aria-pressed="false">Use server paths</button></div><div id="serverSourceFields" class="server-source-workspace" hidden><div class="server-path-grid"><label class="server-path-card"><span class="file-top"><span class="label">File 1</span><span class="file-symbol">1</span></span><span class="server-path-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="8" x="2" y="3" rx="2"/><rect width="20" height="8" x="2" y="13" rx="2"/><path d="M6 7h.01M6 17h.01"/></svg></span><span class="server-path-copy"><strong>File 1 server path</strong><small>CSV, DAT, Excel, Parquet or JSON</small></span><input id="leftServerPath" aria-label="File 1 server path" placeholder="/shared/extracts/ledger_sep.csv" autocomplete="off"></label><label class="server-path-card"><span class="file-top"><span class="label">File 2</span><span class="file-symbol">2</span></span><span class="server-path-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="8" x="2" y="3" rx="2"/><rect width="20" height="8" x="2" y="13" rx="2"/><path d="M6 7h.01M6 17h.01"/></svg></span><span class="server-path-copy"><strong>File 2 server path</strong><small>CSV, DAT, Excel, Parquet or JSON</small></span><input id="rightServerPath" aria-label="File 2 server path" placeholder="/shared/extracts/ledger_oct.parquet" autocomplete="off"></label></div><div class="server-source-actions"><span class="server-source-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span id="serverSourceHelp" role="status"></span></span><button id="useServerSources" class="primary">Load server files →</button></div></div>');
$('uploadPanel').querySelector('.enterprise-setup-actions').insertBefore($('useServerSources'),$('upload'));
$('useServerSources').hidden=true;
let sourceMode='computer';
let serverFilesEnabled=false,serverCheckTimer=null,serverCheckVersion=0;
function serverCheckMessage(message,state='idle'){$('serverSourceHelp').textContent=message;$('serverSourceFields').dataset.permissionState=state;}
async function checkServerSources(){
  const version=++serverCheckVersion,button=$('useServerSources'),left=$('leftServerPath').value.trim(),right=$('rightServerPath').value.trim();button.disabled=true;
  if(!serverFilesEnabled){serverCheckMessage('Server files are not enabled. Ask your administrator to list the allowed folders in source-roots.txt next to server.py, then restart the app.','error');return;}
  if(!left||!right){serverCheckMessage('Enter both server paths to check file access.','idle');return;}
  serverCheckMessage('Checking that both files are allowed and readable…','checking');
  try{const result=await api('/api/server-sources/check',{files:{left,right}});if(version!==serverCheckVersion)return;button.disabled=!result.valid;serverCheckMessage(`Access confirmed · ${result.files.left.name} and ${result.files.right.name}`,'valid');}
  catch(error){if(version!==serverCheckVersion)return;button.disabled=true;serverCheckMessage(error.message||'File access check failed.','error');}
}
function scheduleServerCheck(delay=350){clearTimeout(serverCheckTimer);serverCheckVersion++;$('useServerSources').disabled=true;serverCheckMessage(serverFilesEnabled?'Waiting to check both server paths…':'Server file access is not enabled by the administrator.','idle');serverCheckTimer=setTimeout(checkServerSources,delay);}
function setSourceMode(mode){if(job||uploading){showError('Start a new comparison to change its file source.');return;}sourceMode=mode;fileGrid.hidden=mode==='server';$('serverSourceFields').hidden=mode!=='server';$('uploadedSources').dataset.sourceMode=mode;$('computerSource').setAttribute('aria-pressed',String(mode==='computer'));$('serverSource').setAttribute('aria-pressed',String(mode==='server'));$('upload').hidden=mode==='server';$('useServerSources').hidden=mode!=='server';if(mode==='server')scheduleServerCheck(0);else{clearTimeout(serverCheckTimer);serverCheckVersion++;}const frame=mode==='server'?$('serverSourceFields'):fileGrid;if(frame&&typeof frame.animate==='function'&&!calmMotion())frame.animate([{opacity:.25,transform:'translateY(7px) scale(.995)'},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});}
$('computerSource').onclick=()=>setSourceMode('computer');$('serverSource').onclick=()=>setSourceMode('server');
for(const id of ['leftServerPath','rightServerPath'])$(id).addEventListener('input',()=>scheduleServerCheck());
$('useServerSources').disabled=true;
api('/api/source-options').then(config=>{serverFilesEnabled=config.enabled;serverCheckMessage(config.enabled?'Enter both paths to check access.':'Server files are not enabled. Ask your administrator to list the allowed folders in source-roots.txt next to server.py, then restart the app.');}).catch(error=>{serverFilesEnabled=false;serverCheckMessage(error.message||'Could not check server file access.','error');});
$('useServerSources').onclick=async()=>{
  const button=$('useServerSources');button.disabled=true;clearError();
  try{
    const result=await api('/api/server-sources',{files:{left:$('leftServerPath').value,right:$('rightServerPath').value},delimiter:selectedDelimiter(),encoding:$('encoding').value,header:$('headerRow').value});
    if(result.kind==='json'){
      for(const side of ['left','right'])files[side]={name:result.names[side]};
      $('jsonLeft').value=result.documents.left;$('jsonRight').value=result.documents.right;resetJsonDiscovery();invalidateJson();panel('jsonPanel');return;
    }
    job=result;localStorage.setItem('keywise-job',job.id);job=await api(endpoint('/finalize'),{});await attachUploadProject(job.id);hydratedId=null;hydrate();
    if(job.state==='selecting_sheets'){panel('uploadPanel');renderSheetSelection();}else{panel('headersPanel');renderHeaders();await loadProfiles();}
    $('computerSource').disabled=$('serverSource').disabled=true;
  }catch(error){showError(error);}finally{if(!job)scheduleServerCheck(0);}
};

// A delayed request indicator is attached inside an active modal when necessary.
const originalApi=api;let activeRequests=0,loaderTimer;
const requestLoader=document.createElement('div');requestLoader.className='tu-request-loader';requestLoader.hidden=true;requestLoader.setAttribute('role','status');requestLoader.innerHTML=dcLoader()+'<span>Loading…</span>';
// The corner "Loading…" is for requests that follow a click or key press and are still waiting after 0.4 s.
// Background checks (notifications, job status while a run is going) never show it.
let lastUserAction=-Infinity,foregroundRequests=0;
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{lastUserAction=performance.now();},{capture:true,passive:true});
api=async function(...args){
 const foreground=performance.now()-lastUserAction<600;
 activeRequests++;
 if(foreground&&++foregroundRequests===1)loaderTimer=setTimeout(()=>{const modal=[...document.querySelectorAll('dialog[open]')].at(-1);(modal||document.body).append(requestLoader);requestLoader.hidden=false;},400);
 try{return await originalApi(...args);}
 finally{
  if(foreground&&--foregroundRequests===0){clearTimeout(loaderTimer);requestLoader.hidden=true;}
  if(--activeRequests===0&&workspaceTransitionPainted)finishWorkspaceTransition();
 }
};

// A one-shot countdown follows a newly completed run, never a historical result.
// The countdown only follows a run this page watched finish, never a revisit of a completed job.
const watchedRuns=new Set();
const originalPipeline=renderPipeline;renderPipeline=async function(){await originalPipeline();
  if(['queued','running'].includes(job?.state))watchedRuns.add(job.id);
  if(job?.state==='complete'&&watchedRuns.has(job.id)&&!viewingHistoryJob&&$('tourCard')?.hidden!==false&&currentView==='runningPanel'&&completionJob!==job.id){
    clearInterval(completionTimer);completionJob=job.id;completionRemaining=5;
    $('viewResults').hidden=false;$('viewResults').textContent=`View results · ${completionRemaining}s`;
    const identity=job.id;completionTimer=setInterval(()=>{if(job?.id!==identity||currentView!=='runningPanel'){clearInterval(completionTimer);return;}completionRemaining--;if(completionRemaining<=0){clearInterval(completionTimer);transitionToResults().catch(showError);}else $('viewResults').textContent=`View results · ${completionRemaining}s`;},1000);
  }
};
$('viewResults').addEventListener('click',()=>clearInterval(completionTimer),{capture:true});

function clearRuleBuilder(){for(const id of ['ruleTrim','ruleCase','ruleNumericFormat'])$(id).checked=false;for(const id of ['ruleTolerance','ruleDateLeft','ruleDateRight'])$(id).value='';$('ruleTolerance').disabled=false;if($('ruleType')){$('ruleType').value='';$('ruleType').dispatchEvent(new Event('change'));}}
function hasRuleDraft(){return ['ruleTrim','ruleCase','ruleNumericFormat'].some(id=>$(id).checked)||['ruleTolerance','ruleDateLeft','ruleDateRight'].some(id=>$(id).value!=='')||!!$('ruleType')?.value;}
document.body.insertAdjacentHTML('beforeend','<dialog id="ruleDraftDialog" class="small-confirm" aria-labelledby="ruleDraftTitle"><h2 id="ruleDraftTitle">Rules have not been added</h2><p>Your current rule selection is still a draft.</p><div class="stage-actions"><button id="discardRuleDraft" class="subtle">Continue without these edits</button><button id="returnRuleDraft" class="primary">Return to add rules</button></div></dialog>');
function confirmRuleDraft(){if(!hasRuleDraft())return Promise.resolve(true);if(ruleDraftPrompt)return ruleDraftPrompt;ruleDraftPrompt=new Promise(resolve=>{const dialog=$('ruleDraftDialog');const finish=value=>{dialog.close();$('discardRuleDraft').onclick=$('returnRuleDraft').onclick=null;dialog.oncancel=null;ruleDraftPrompt=null;if(!value)$('addValueRule').focus();resolve(value);};$('discardRuleDraft').onclick=()=>{clearRuleBuilder();finish(true);};$('returnRuleDraft').onclick=()=>finish(false);dialog.oncancel=e=>{e.preventDefault();finish(false);};dialog.showModal();$('returnRuleDraft').focus();});return ruleDraftPrompt;}

// Overrides use the same focused editor pattern as column rules.
document.body.insertAdjacentHTML('beforeend','<dialog id="overrideEditor" class="comparison-rules-drawer" aria-labelledby="overrideEditorTitle"><div class="drawer-heading"><h2 id="overrideEditorTitle">Value overrides</h2><button id="closeOverrideEditor" class="subtle">Close</button></div><div class="comparison-rules-body"><label>Find column<input id="overrideEditorSearch" type="search" placeholder="Column name"></label><label>Column<select id="overrideEditorColumn"></select></label><div class="server-path-grid"><label>File 1 value<input id="overrideEditorLeft"></label><label>File 2 value<input id="overrideEditorRight"></label></div><p class="muted">Exact directional value pair. An empty input represents an empty value.</p><p id="overrideEditorError" role="status"></p></div><footer class="rules-drawer-footer"><button id="saveOverrideEditor" class="primary">Add override</button></footer></dialog>');
function filterOverrideEditor(){const select=$('overrideEditorColumn'),previous=select.value,q=$('overrideEditorSearch').value.toLowerCase();select.replaceChildren();for(const c of job.columns)if(!rerunDraft.keys.includes(c)&&!rerunDraft.ignore_columns.includes(c)&&c.toLowerCase().includes(q))select.add(new Option(c,c));if([...select.options].some(o=>o.value===previous))select.value=previous;}
function openOverrideEditor(){if(!rerunDraft)return;$('overrideEditorSearch').value=$('overrideEditorLeft').value=$('overrideEditorRight').value=$('overrideEditorError').textContent='';filterOverrideEditor();$('overrideEditor').showModal();$('overrideEditorSearch').focus();}
$('overrideEditorSearch').oninput=filterOverrideEditor;$('closeOverrideEditor').onclick=()=>$('overrideEditor').close();
$('saveOverrideEditor').onclick=()=>{const rule={column:$('overrideEditorColumn').value,left:$('overrideEditorLeft').value,right:$('overrideEditorRight').value};if(!rule.column){$('overrideEditorError').textContent='Select a value column.';return;}if(!rerunDraft.value_overrides.some(r=>JSON.stringify(r)===JSON.stringify(rule)))rerunDraft.value_overrides.push(rule);renderRerunRows('overrides');scheduleReviewPlan();$('overrideEditor').close();};
const originalRecomparison=openRecomparison;openRecomparison=function(){originalRecomparison();const box=$('rerun-scope'),keySelect=box.querySelector('select');if(keySelect)keySelect.disabled=true;const policy=[...box.querySelectorAll('label')].find(l=>l.firstChild?.textContent==='Duplicate keys');if(policy)policy.hidden=true;};
// Existing listener references the original controller; enforce locked keys on open too.
new MutationObserver(()=>{if($('rerunDialog').open){const select=$('rerun-scope').querySelector('select');if(select)select.disabled=true;for(const label of $('rerun-scope').querySelectorAll('label'))if(label.firstChild?.textContent==='Duplicate keys')label.hidden=true;}}).observe($('rerunDialog'),{attributes:true,attributeFilter:['open']});

// Project audit forms remain in Projects; the result action only attaches a project.
const originalProjectAudit=openProjectAudit;openProjectAudit=async function(identity,attach=false){
  if(currentView==='projectsPanel')return originalProjectAudit(identity,attach);
  const [recordData,catalog]=await Promise.all([api('/api/projects/records?id='+identity),api('/api/projects')]);const record=recordData.records[0];if(!record)throw Error('Comparison is not available.');
  openProjectDrawer('Attach to project');const body=$('projectDrawerBody'),label=document.createElement('label'),select=document.createElement('select');label.textContent='Project';select.append(new Option('No project',''));for(const [id,name] of projectOptions(catalog.projects))select.append(new Option(name,id));select.value=record.project_id||'';label.append(select);body.append(label);body.insertAdjacentHTML('beforeend',dateField('attachDate',record.as_of));body.append(projectButton('Attach comparison',async()=>{await api('/api/projects/records',{comparison_id:identity,project_id:select.value||null,status:record.audit_status,note:record.audit_note,reviewer:record.reviewer,as_of:$('attachDate').value||null});$('projectDrawer').close();},'primary'));
};
for(const button of $('results').querySelectorAll('button'))if(/Project & audit|Review and file/i.test(button.textContent))button.textContent='Attach to project';

// Rich console view reuses the exact log stream and existing pause/follow controls.
let consoleCategory='All';const categories=['All','Read','Compare','Write','Warn','Error'];
$('consoleLog').before(Object.assign(document.createElement('div'),{id:'consoleCategories',className:'console-categories'}));
for(const category of categories){const b=document.createElement('button');b.className='subtle';b.dataset.category=category;b.onclick=()=>{consoleCategory=category;const held=consolePaused;consolePaused=false;paintConsole();consolePaused=held;if(held)$('consoleStatus').textContent+=' · Display paused';};$('consoleCategories').append(b);}
const logDownload=document.createElement('button');logDownload.className='subtle';logDownload.textContent='Download log';logDownload.onclick=()=>saveJsonReport(logText,'text/plain','comparison.log');$('consoleCopy').after(logDownload);
function logCategory(line){return /error|failed/i.test(line)?'Error':/warn|duplicate/i.test(line)?'Warn':/report|writ|xlsx|html|excel/i.test(line)?'Write':/compar|review|retained|column/i.test(line)?'Compare':/sort|read|index|merge|keys/i.test(line)?'Read':'Read';}
paintConsole=function(){if(consolePaused)return;const search=$('consoleSearch').value.toLowerCase(),lines=logText.split('\n').filter(Boolean),counts=Object.fromEntries(categories.map(c=>[c,c==='All'?lines.length:lines.filter(l=>logCategory(l)===c).length]));for(const button of $('consoleCategories').children){const c=button.dataset.category;button.textContent=c+' '+counts[c];button.setAttribute('aria-pressed',String(c===consoleCategory));}const shown=lines.filter(l=>(consoleCategory==='All'||logCategory(l)===consoleCategory)&&(!search||l.toLowerCase().includes(search)));$('consoleLog').replaceChildren();const fragment=document.createDocumentFragment();for(const line of shown.slice(-1000)){const row=document.createElement('div');row.className='console-line';const tag=document.createElement('span');tag.className='console-tag '+logCategory(line).toLowerCase();tag.textContent=logCategory(line).toUpperCase();const text=document.createElement('span');text.textContent=line;row.append(tag,text);fragment.append(row);}$('consoleLog').append(fragment);if(!shown.length)$('consoleLog').textContent=search?'No matching log lines.':'Waiting for worker output…';if(consoleFollow)$('consoleLog').scrollTop=$('consoleLog').scrollHeight;$('consoleStatus').textContent=`${shown.length} lines · ${consoleFollow?'Following latest':'Scroll position held'} · ${consolePaused?'Paused':'Updating'}`;};

// Standard shortcuts: four visible stages, using physical codes on Mac Option.
document.addEventListener('keydown',event=>{if(event.defaultPrevented||document.querySelector('dialog[open]'))return;const key=applicationShortcut(event);if(key&&/^[1-4]$/.test(key)&&phaseViews.includes(currentView)){const button=$(navStages[Number(key)-1]);if(!button.disabled){event.preventDefault();event.stopImmediatePropagation();button.click();}}},{capture:true});
for(const dd of $('shortcutsDialog').querySelectorAll('dd'))dd.textContent=dd.textContent.replace('1–5','1–4');
if($('shortcutPreference')){$('shortcutPreference').value='on';$('shortcutPreference').closest('label').hidden=true;}localStorage.removeItem('compare-shortcuts');

// Full-app guide: it explains unavailable phases without creating sample jobs.
const tourSteps=[
 ['navNew','Compare files','Start a new comparison, or continue your last selection.'],
 ['uploadedSources','Choose file sources','Upload CSV, DAT, Excel, Parquet or JSON from your computer, or read files inside configured server directories.'],
 ['quickProfile','Profile templates','Save and reuse header mappings, keys, scope, overrides and value rules from Profile templates.'],
 ['uploadProject','Attach a project','Choose a shared project for this comparison, or create one here.'],
 ['navFiles','Files & headers','Files and editable headers share this stage. Expand the file summary to review sources. Only common headers proceed.'],
 ['navScope','Keys & scope','Choose keys, ignored columns, manual keys and ignore-key containers. Preview becomes available after applying headers.'],
 ['openComparisonRules','Comparison rules','Apply multiple rules to selected or all value columns. Add the configured selection before applying.'],
 ['navPipeline','Pipeline & console','Follow the active stages and searchable comparison logs. Comparison continues while you browse.'],
 ['navResults','Analysis','Review match-rate bands and mismatch counts. New completions open analysis after five seconds.'],
 ['recompareFab','Re-evaluate differences','Keys stay fixed. Adjust exclusions, value overrides or rules, then apply them to retained evidence.'],
 ['columnSummary','Column analysis','Select a mismatching column for its Mismatches and Patterns tabs. List keys filters to an exact value pair.'],
 ['noteComment','Comments','Column notes apply to the column. Key comments follow that key across mismatch columns and reports.'],
 ['exportMenu','Reports','Download one HTML report or one Excel workbook. Both include the current review and comments.'],
 ['navProjects','Projects','Shared project dashboards show recent comparisons, audit status, trends and timeline activity.'],
 ['navHistory','Job history','The team can browse saved jobs. Active uploads and job controls stay independent. Retention is configured by your administrator.'],
 ['navContainers','Ignore-key containers','Group excluded keys with a reason and include those details in the reports.'],
 ['navProfiles','Profile templates','Save reusable comparison configuration for future source files.'],
 ['navDocs','Docs & FAQ','Find instructions, replay this guide, and open the standard Windows/Mac shortcut guide.']
];
document.body.insertAdjacentHTML('beforeend','<div id="tourSpotlight" hidden></div><div id="tourCard" role="dialog" aria-labelledby="tourTitle" hidden><div class="tour-top"><span id="tourProgress"></span><button id="tourSkip" class="subtle">Skip tour</button></div><h2 id="tourTitle"></h2><p id="tourText"></p><div class="stage-actions"><button id="tourBack" class="subtle">Back</button><button id="tourNext" class="primary">Next →</button></div></div>');
let tourIndex=0,tourReturn;
function tourVisible(element){return element&&!element.closest('[hidden]')&&element.getClientRects().length&&getComputedStyle(element).visibility!=='hidden';}
function paintTour(){const [id,title,description]=tourSteps[tourIndex];let element=id==='quickProfile'?document.querySelector('.upload-profile>summary'):id==='noteComment'?$('columnSummary'):id==='exportMenu'?$('html'):$(id);if(!tourVisible(element))element=$(id==='openComparisonRules'?'navScope':id==='recompareFab'||id==='columnSummary'||id==='noteComment'||id==='exportMenu'?'navResults':'navFiles');const rect=element.getBoundingClientRect(),spot=$('tourSpotlight');Object.assign(spot.style,{left:Math.max(4,rect.left-5)+'px',top:Math.max(4,rect.top-5)+'px',width:Math.min(rect.width+10,innerWidth-8)+'px',height:Math.min(rect.height+10,innerHeight-8)+'px'});$('tourProgress').textContent=`${tourIndex+1} of ${tourSteps.length}`;$('tourTitle').textContent=title;$('tourText').textContent=description;$('tourBack').disabled=tourIndex===0;$('tourNext').textContent=tourIndex===tourSteps.length-1?'Finish tour':'Next →';const card=$('tourCard');card.style.left=Math.min(Math.max(16,rect.left),innerWidth-Math.min(380,innerWidth-32)-16)+'px';card.style.top=Math.max(16,Math.min(rect.bottom+18,innerHeight-260))+'px';}
function endTour(state){localStorage.setItem('compare-tour-v1',state);$('tourSpotlight').hidden=$('tourCard').hidden=true;tourReturn?.focus();}
function startTour(){clearInterval(completionTimer);tourReturn=document.activeElement;tourIndex=0;$('tourSpotlight').hidden=$('tourCard').hidden=false;paintTour();$('tourNext').focus();}
$('tourNext').onclick=()=>{if(tourIndex===tourSteps.length-1)endTour('complete');else{tourIndex++;paintTour();}};$('tourBack').onclick=()=>{tourIndex--;paintTour();};$('tourSkip').onclick=()=>endTour('skipped');
$('tourCard').onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();endTour('skipped');}if(event.key==='Tab'){const controls=[...$('tourCard').querySelectorAll('button:not(:disabled)')];const first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};window.addEventListener('resize',()=>{if(!$('tourCard').hidden)paintTour();});
const tourButton=document.createElement('button');tourButton.id='takeTour';tourButton.className='subtle';tourButton.textContent=localStorage.getItem('compare-tour-v1')?'Take a tour':'Take a tour · New';tourButton.onclick=startTour;const topbarActions=document.createElement('div');topbarActions.className='workspace-actions';$('keyboardHelp').before(topbarActions);topbarActions.append(tourButton,$('keyboardHelp'));
const workspaceHelp=document.createElement('details');workspaceHelp.id='workspaceHelp';workspaceHelp.className='workspace-help';workspaceHelp.innerHTML='<summary aria-label="Open help menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 1 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg><span>Help</span><svg class="help-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="workspace-help-menu" role="group" aria-label="Help actions"></div>';
topbarActions.append(workspaceHelp);workspaceHelp.querySelector('.workspace-help-menu').append(tourButton,$('keyboardHelp'));
tourButton.addEventListener('click',()=>workspaceHelp.open=false);$('keyboardHelp').addEventListener('click',()=>workspaceHelp.open=false);
const replay=tourButton.cloneNode(true);replay.id='replayTour';replay.textContent='Replay application tour';replay.onclick=startTour;$('docsPanel').querySelector('h2').after(replay);
// Re-index amended help content using the existing search controller.
for(const details of $('docsPanel').querySelectorAll('details'))if(/AI analysis package|AI findings/.test(details.textContent))details.remove();
for(const p of $('docsPanel').querySelectorAll('p')){p.textContent=p.textContent.replace('Open Column headers','Open Files & headers').replace('Results → AI analysis package','AI package (currently deferred)');}
const help=document.createElement('article');help.className='docs-card';help.setAttribute('data-doc-entry','');help.innerHTML='<h3>Team workspace and the comparison flow</h3><p>Files &amp; headers → Keys &amp; scope → Pipeline &amp; logs → Results. Preview files after applying the headers. Use a server path only for files in administrator-configured directories; original server files are read without changing or deleting them.</p><p>Job history and Projects are shared across the team. Uploads and cancellation/deletion controls remain with the creating browser. Retention defaults to seven days of inactivity; the administrator can change it. Project access restrictions are not configured yet.</p><p>After completion, results open in five seconds, or choose View results immediately. Recompare keeps keys locked and creates a new review using retained evidence. Restoring originally unretained columns or keys needs a fresh comparison.</p><p>Click a mismatch column for Mismatches and Patterns. List keys filters to one exact pair. Column notes and key comments appear in the relevant mismatch rows and exported reports. HTML includes pattern drawers; Excel includes Comparison Summary, TOC and one detailed sheet per mismatching column.</p>';
$('docsEmpty').before(help);docsEntries.push(help);docsIndex.push(help.textContent.toLowerCase());filterDocs();syncFilesStage(currentView);
// Keep the startup canvas in place until both the minimum brand animation and
// the saved workspace restoration are complete, preventing partially-built cards.
let workspaceRestored=false,preloaderMinimumReached=false;
function revealPreparedWorkspace(){
 const loader=$('appPreloader');if(!loader||!workspaceRestored||!preloaderMinimumReached)return;
 loader.classList.add('ready');setTimeout(()=>loader.remove(),240);
}
window.addEventListener('workspace-restored',()=>{workspaceRestored=true;revealPreparedWorkspace();},{once:true});
function finishAppLoading(){
 // A soft in-app restart only waits for real restoration work; a fresh visit keeps the branded minimum.
 const minimum=document.documentElement.classList.contains('soft-reload')?300:calmMotion()?1200:9000,remaining=Math.max(0,minimum-(performance.now()-appPreloaderStarted));
 setTimeout(()=>{preloaderMinimumReached=true;revealPreparedWorkspace();},remaining);
}
if(document.readyState==='complete')finishAppLoading();else window.addEventListener('load',finishAppLoading,{once:true});
$('phaseLabel').textContent='Step 1 of 4 · Files & headers';
$('analysisByColumn').textContent='Mismatches';$('analysisByPattern').textContent='Patterns';
$('analysisFilterDisclosure').append($('analysisByKey'));
$('analysisReset').addEventListener('click',event=>{if(!analysisPatternFilter)return;event.preventDefault();event.stopImmediatePropagation();analysisPatternFilter=null;analysisOffset=0;loadAnalysis();},{capture:true});
$('recompareFab').addEventListener('click',()=>{for(const item of job?.ignore_key_containers||[])if(!keyContainers.some(c=>c.id===item.id))keyContainers.push(item);},{capture:true});

// Stage cards adapt to actual work, including the shorter review-only branch.
const pipelineIcons={validate:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z"/><path d="m8 12 3 3 5-6"/>',read:'<path d="M5 5h10M5 10h7M5 15h5M17 4v15m-4-4 4 4 4-4"/>',compare:'<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',write:'<path d="M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6M9 16h6"/>',review:'<path d="M19 8a8 8 0 1 0 1 7M19 3v5h-5"/>',complete:'<path d="m5 12 5 5L20 7"/>'};
function decoratePipeline(){for(const li of $('pipelineStages').children){if(li.querySelector('.pipeline-label'))continue;const label=li.textContent.replace(/^[\d✓!]+\s*/,'');const kind=/valid/i.test(label)?'validate':/re-eval|retained|apply rules/i.test(label)?'review':/read|sort|index/i.test(label)?'read':/write|report/i.test(label)?'write':/complete/i.test(label)?'complete':'compare';li.dataset.kind=kind;li.replaceChildren();const icon=document.createElement('span');icon.className='pipeline-icon';icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+pipelineIcons[kind]+'</svg>';const title=document.createElement('strong');title.className='pipeline-label';title.textContent=label;const status=document.createElement('small');status.textContent=li.classList.contains('done')?'Completed':li.classList.contains('active')?'In progress':li.classList.contains('failed')?'Needs attention':'Waiting';li.append(icon,title,status);li.tabIndex=0;li.setAttribute('role','button');li.setAttribute('aria-label',label+' · '+status.textContent+' · Show stage logs');li.onclick=()=>{consoleCategory=kind==='write'?'Write':kind==='compare'||kind==='review'?'Compare':'Read';const held=consolePaused;consolePaused=false;paintConsole();consolePaused=held;if(held)$('consoleStatus').textContent+=' · Display paused';};li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();li.click();}};}}
const pipelineWithCountdown=renderPipeline;renderPipeline=async function(){await pipelineWithCountdown();decoratePipeline();};

// Match-rate bands in Results use exact column counts before rounding.
renderResultChart=function(summary){const counts=Object.values(summary.changed_cells_by_column),matched=summary.matched_keys||0;const bands=[['100% match',0,'#007b99'],['99% to <100%',0,'#69cbd8'],['95% to <99%',0,'#e9ba37'],['Below 95%',0,'#ce6256']];if(matched)for(const count of counts){bands[count===0?0:count*100<=matched?1:count*20<=matched?2:3][1]++;}let offset=0;const total=matched?counts.length:0;const slices=bands.filter(b=>b[1]).map(([name,n,color])=>{const size=100*n/total;const path=`<circle cx="80" cy="80" r="62" pathLength="100" fill="none" stroke="${color}" stroke-width="20" stroke-dasharray="${size} ${100-size}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)"><title>${name}: ${n}</title></circle>`;offset+=size;return path;});$('resultChartTitle').textContent='Column match distribution';$('resultKeyTotal').textContent=number(counts.length)+' compared value columns';$('resultDonut').innerHTML='<svg viewBox="0 0 160 160" role="img" aria-label="Column match distribution"><circle cx="80" cy="80" r="62" fill="none" stroke="#e5edf0" stroke-width="20"/>'+slices.join('')+`<text x="80" y="79" text-anchor="middle" class="result-chart-number">${matched?number(counts.length):'N/A'}</text><text x="80" y="98" text-anchor="middle" class="result-chart-caption">columns compared</text></svg>`;$('resultChartLegend').replaceChildren();for(const [label,n,color] of bands){const row=document.createElement('div'),swatch=document.createElement('span'),text=document.createElement('span'),value=document.createElement('strong');swatch.className='band-dot';swatch.style.background=color;text.textContent=label;value.textContent=matched?number(n):'—';row.append(swatch,text,value);$('resultChartLegend').append(row);}const note=document.createElement('p');note.textContent=matched?`${number(summary.changed_cells)} mismatched cells · ${number(summary.changed_rows)} keys with differences`:'No matched keys; column match rates are unavailable.';$('resultChartLegend').append(note);if(!reducedWorkspaceMotion())$('resultDonut').animate([{opacity:0,transform:'scale(.9)'},{opacity:1,transform:'scale(1)'}],{duration:550,easing:'cubic-bezier(.22,1,.36,1)'});};
$('historyPanel').querySelector('.section-title p:last-child').remove();
// A guide can visit shared libraries without changing the current job's data.
const positionTour=paintTour;paintTour=async function(){
 const index=tourIndex,id=tourSteps[index][0];let destination={navProjects:'projectsPanel',navHistory:'historyPanel',navContainers:'containersPanel',navProfiles:'profilesPanel',navDocs:'docsPanel'}[id];
 if(['uploadedSources','quickProfile','uploadProject','navFiles'].includes(id))destination='uploadPanel';
 if(['navScope','openComparisonRules'].includes(id)&&!$('navScope').disabled)destination='keysPanel';
 if(id==='navPipeline'&&!$('navPipeline').disabled)destination='runningPanel';
 if(['navResults','recompareFab','columnSummary','noteComment','exportMenu'].includes(id)&&job?.state==='complete')destination='results';
 $('tourNext').disabled=$('tourBack').disabled=true;
 try{if(destination&&currentView!==destination)await goView(destination);if(index!==tourIndex)return;positionTour();}catch(error){showError(error);}finally{$('tourNext').disabled=false;$('tourBack').disabled=tourIndex===0;}
};
$('comparisonRuleList').before(Object.assign(document.createElement('input'),{id:'configuredRuleSearch',type:'search',placeholder:'Find configured column rules'}));$('configuredRuleSearch').setAttribute('aria-label','Find configured column rules');
function filterConfiguredRules(){const q=$('configuredRuleSearch').value.toLowerCase();for(const row of $('comparisonRuleList').children)row.hidden=!row.textContent.toLowerCase().includes(q);}
$('configuredRuleSearch').oninput=filterConfiguredRules;new MutationObserver(filterConfiguredRules).observe($('comparisonRuleList'),{childList:true});

// Keep help search synchronized with the visible documentation after revisions.
docsEntries.splice(0,docsEntries.length,...$('docsPanel').querySelectorAll('[data-doc-entry]'));docsIndex.splice(0,docsIndex.length,...docsEntries.map(entry=>entry.textContent.toLowerCase()));filterDocs();

window.addEventListener("DOMContentLoaded",()=>{
// Video-aligned pipeline workspace: one canvas, with a terminal beside its stage rail.
const pipelinePanel=$('runningPanel'),pipelineHeading=pipelinePanel.querySelector('.section-title');
const pipelineActions=document.createElement('div');pipelineActions.className='pipeline-actions';
pipelineActions.append($('resumeComparison'),$('cancelComparison'));
if($('viewResults'))pipelineActions.append($('viewResults'));
for(const hint of pipelinePanel.querySelectorAll(':scope > p.muted:not([id])'))hint.remove();
pipelineHeading.append(pipelineActions);pipelinePanel.dataset.liveTab='console';
const terminal=document.createElement('section');terminal.id='pipelineTerminal';terminal.setAttribute('aria-label','Comparison console');
const terminalHeading=pipelinePanel.querySelector('.console-title');terminalHeading.querySelector('h3').textContent='Console';
const terminalLights=document.createElement('span');terminalLights.className='terminal-lights';terminalLights.setAttribute('aria-hidden','true');terminalLights.innerHTML='<i></i><i></i><i></i>';terminalHeading.prepend(terminalLights);
const terminalNow=document.createElement('span');terminalNow.id='terminalNow';terminalHeading.querySelector('h3').after(terminalNow);
const terminalTools=pipelinePanel.querySelector('.console-controls');
terminalHeading.append($('consoleFollow'),$('consolePause'),$('logDownload'));
logDownload.remove();$('logDownload').textContent='↓ Log';$('logDownload').setAttribute('aria-label','Download complete comparison log');
terminalTools.append($('consoleCategories'));$('consoleCopy').textContent='Copy';
const terminalProgress=document.createElement('div');terminalProgress.className='terminal-progress';terminalProgress.innerHTML='<span id="terminalPhase"></span><span id="terminalStageCount"></span><div class="terminal-progress-track"><span id="terminalProgressFill"></span></div>';
const terminalColumns=document.createElement('div');terminalColumns.className='terminal-columns';terminalColumns.innerHTML='<span>Category</span><span>Time · Message</span>';
terminal.append(terminalHeading,terminalTools,terminalProgress,terminalColumns,$('consoleLog'),$('consoleStatus'));pipelinePanel.append(terminal);
const pipelineView=renderPipeline;renderPipeline=async function(){await pipelineView();const total=$('pipelineStages').children.length,done=$('pipelineStages').querySelectorAll('.done').length;terminalNow.textContent=$('phase').textContent;$('terminalPhase').textContent=job.state==='complete'?'Results and reports are ready':$('processed').textContent;$('terminalStageCount').textContent=`${done} of ${total} stages complete`;$('terminalProgressFill').style.width=(total?done/total*100:0)+'%';terminalProgress.setAttribute('aria-label',`${done} of ${total} stages complete`);};
$('workspaceSidebar').querySelector('.brand').setAttribute('aria-label','TransUnion Data Compare home');
$('workspaceSidebar').querySelector('.sidebar-product').textContent='DATA COMPARE';

},{once:true});

// The brand is the sidebar toggle; keep the existing accessible keyboard control.
const sidebarBrand=$('workspaceSidebar').querySelector('.sidebar-brand');
sidebarBrand.append($('sidebarToggle'));
sidebarBrand.querySelector('.brand').removeAttribute('href');
sidebarBrand.querySelector('.brand').setAttribute('aria-hidden','true');
$('sidebarToggle').title='Toggle sidebar · Alt / Option + B';
$('workspaceSidebar').querySelector('.sidebar-footer').hidden=true;
// Expanded navigation uses an inline dropdown; the compact rail uses a flyout.
$('navNew').after($('comparisonMenu'));
$('comparisonMenu').setAttribute('aria-label','Comparison actions');
$('menuNewComparison').textContent='New comparison';
$('menuContinueComparison').textContent='Continue last comparison';
const comparisonChevron=document.createElement('span');comparisonChevron.className='comparison-chevron';comparisonChevron.setAttribute('aria-hidden','true');comparisonChevron.textContent='⌄';$('navNew').append(comparisonChevron);
$('navNew').querySelector('.comparison-chevron').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
$('sidebarToggle').addEventListener('click',closeComparisonMenu);

// Lucide icons come from a local sprite so the on-prem application stays offline.
// Older call sites use short names; map them onto Lucide's own icon ids.
const lucideNames={compare:'file-diff',projects:'folder-kanban',history:'history',package:'package-x',profiles:'layout-template',docs:'book-open',files:'files',scope:'key-round',pipeline:'workflow',results:'chart-column',upload:'file-up',shield:'shield-check',sliders:'sliders-horizontal',chevron:'chevron-right',check:'check',option:'circle'};
function lucide(name,className=''){return `<svg class="lucide ${className}" aria-hidden="true" focusable="false"><use href="/assets/lucide-sprite.svg#${lucideNames[name]||name}"/></svg>`;}
// The sidebar keeps its original icon artwork.
const sidebarIconPaths={
 compare:'<rect width="8" height="14" x="3" y="5" rx="2"/><path d="M7 8v2M7 14v2M14 8h7M14 12h7M14 16h7"/>',
 projects:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M8 17v-3m4 3v-6m4 6V9"/>',
 history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
 package:'<path d="m7.5 4.27 9 5.15M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
 profiles:'<path d="M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3"/><rect width="6" height="4" x="9" y="3" rx="1"/><path d="M9 12h6M9 16h6"/>',
 docs:'<path d="M12 7v14M3 5h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v14h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3Z"/>'
};
for(const [id,name] of Object.entries({navNew:'compare',navProjects:'projects',navHistory:'history',navContainers:'package',navProfiles:'profiles',navDocs:'docs'})){
 const icon=$(id)?.querySelector('.side-icon');if(icon)icon.innerHTML=`<svg class="" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sidebarIconPaths[name]}</svg>`;
}
for(const [id,name] of Object.entries({navFiles:'files',navScope:'scope',navPipeline:'pipeline',navResults:'results'})){
 const button=$(id);if(!button)continue;const marker=button.querySelector('.step-number-value')||button.querySelector('span');if(marker){marker.innerHTML=lucide(name,'workflow-lucide');marker.classList.add('workflow-icon');}
}

// Give every single-choice form select the same accessible TransUnion menu.
// The original select remains the source of truth so existing comparison code is unchanged.
const enhancedSelects=new Set();
let openSelectWidget=null;
function closeSelectWidget(widget,returnFocus=false){
 if(!widget)return;
 widget.classList.remove('is-open');
 widget.querySelector('.tu-select-menu').hidden=true;
 widget.querySelector('.tu-select-trigger').setAttribute('aria-expanded','false');
 if(openSelectWidget===widget)openSelectWidget=null;
 if(returnFocus)widget.querySelector('.tu-select-trigger').focus();
}
function enhanceSelect(select){
 if(!select||enhancedSelects.has(select)||select.multiple||Number(select.size)>1||select.hidden||select.id==='analysisMode')return;
 enhancedSelects.add(select);
 const widget=document.createElement('span');widget.className='tu-select';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='tu-select-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
 const value=document.createElement('span');value.className='tu-select-value';
 const arrow=document.createElement('span');arrow.className='tu-select-chevron';arrow.innerHTML=lucide('chevron');
 const menu=document.createElement('span');menu.className='tu-select-menu';menu.setAttribute('role','listbox');menu.hidden=true;
 select.parentNode.insertBefore(widget,select);widget.append(trigger,menu,select);select.classList.add('tu-native-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 trigger.append(value,arrow);
 const ownerLabel=select.closest('label');
 const directLabel=ownerLabel?[...ownerLabel.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent.trim()).filter(Boolean).join(' '):'';
 const label=select.getAttribute('aria-label')||directLabel||select.id||'Choose option';trigger.setAttribute('aria-label',label);
 function sync(){
  const chosen=select.options[select.selectedIndex]||select.options[0];
  value.textContent=chosen?.textContent||'Choose option';
  trigger.disabled=select.disabled;
  trigger.setAttribute('aria-disabled',String(select.disabled));
 }
 function build(){
  menu.replaceChildren();
  [...select.options].forEach((option,index)=>{
   const item=document.createElement('button');item.type='button';item.className='tu-select-option';item.setAttribute('role','option');item.setAttribute('aria-selected',String(option.selected));item.disabled=option.disabled;
   item.innerHTML=`<span class="tu-option-icon">${lucide(option.selected?'check':'option')}</span><span class="tu-option-label"></span>`;
   item.querySelector('.tu-option-label').textContent=option.textContent;
   item.addEventListener('click',event=>{event.preventDefault();select.selectedIndex=index;select.dispatchEvent(new Event('change',{bubbles:true}));sync();closeSelectWidget(widget,true);});
   menu.append(item);
  });
 }
 function open(){
  if(trigger.disabled)return;
  if(openSelectWidget&&openSelectWidget!==widget)closeSelectWidget(openSelectWidget);
  build();
  const rect=trigger.getBoundingClientRect(),estimatedHeight=Math.min(226,menu.childElementCount*42+10);
  widget.classList.toggle('opens-up',window.innerHeight-rect.bottom<estimatedHeight+12&&rect.top>estimatedHeight+12);
  menu.hidden=false;widget.classList.add('is-open');trigger.setAttribute('aria-expanded','true');openSelectWidget=widget;
  const selected=menu.querySelector('[aria-selected=true]')||menu.querySelector('button:not(:disabled)');selected?.focus();
 }
 trigger.addEventListener('click',event=>{event.preventDefault();widget.classList.contains('is-open')?closeSelectWidget(widget,true):open();});
 trigger.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp','Enter',' '].includes(event.key)){event.preventDefault();open();}});
 menu.addEventListener('keydown',event=>{
  const items=[...menu.querySelectorAll('button:not(:disabled)')];const current=items.indexOf(document.activeElement);
  if(event.key==='Escape'){event.preventDefault();closeSelectWidget(widget,true);}
  else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();items[(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();}
  else if(event.key==='Home'){event.preventDefault();items[0]?.focus();}
  else if(event.key==='End'){event.preventDefault();items.at(-1)?.focus();}
 });
 select.addEventListener('change',sync);
 select.addEventListener('input',sync);
 new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','label']});
 sync();
}
function enhanceAllSelects(root=document){root.querySelectorAll?.('select').forEach(enhanceSelect);}
enhanceAllSelects();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1){if(node.matches?.('select'))enhanceSelect(node);enhanceAllSelects(node);}}))).observe(document.body,{childList:true,subtree:true});
document.addEventListener('pointerdown',event=>{if(openSelectWidget&&!openSelectWidget.contains(event.target))closeSelectWidget(openSelectWidget);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&openSelectWidget)closeSelectWidget(openSelectWidget,true);});

// Ignore-key containers use the same compact menu language as file settings,
// while preserving checkbox multi-selection and the existing draft state.
const containerChoices=$('containerChoices');
const containerPicker=document.createElement('span');containerPicker.className='tu-select container-multiselect';
const containerTrigger=document.createElement('button');containerTrigger.type='button';containerTrigger.className='tu-select-trigger';containerTrigger.setAttribute('aria-haspopup','listbox');containerTrigger.setAttribute('aria-expanded','false');containerTrigger.setAttribute('aria-controls','containerChoices');containerTrigger.setAttribute('aria-label','Choose ignore key containers');
const containerValue=document.createElement('span');containerValue.className='tu-select-value';
const containerChevron=document.createElement('span');containerChevron.className='tu-select-chevron';containerChevron.innerHTML=lucide('chevron');
containerChoices.parentNode.insertBefore(containerPicker,containerChoices);containerPicker.append(containerTrigger,containerChoices);containerTrigger.append(containerValue,containerChevron);
containerChoices.classList.add('tu-select-menu','container-multiselect-menu');containerChoices.setAttribute('role','listbox');containerChoices.setAttribute('aria-multiselectable','true');containerChoices.hidden=true;
function syncContainerPicker(){
 const checks=[...containerChoices.querySelectorAll('input[type=checkbox]')],chosen=checks.filter(input=>input.checked).length;
 containerValue.textContent=!checks.length?'No saved containers':chosen?`${chosen} container${chosen===1?'':'s'} selected`:'Select containers';
 containerTrigger.classList.toggle('has-selection',chosen>0);
 for(const label of containerChoices.querySelectorAll('.container-option'))label.setAttribute('role','option');
 checks.forEach(input=>input.closest('.container-option')?.setAttribute('aria-selected',String(input.checked)));
}
function toggleContainerPicker(){
 if(containerPicker.classList.contains('is-open')){closeSelectWidget(containerPicker,true);return;}
 if(openSelectWidget&&openSelectWidget!==containerPicker)closeSelectWidget(openSelectWidget);
 containerPicker.classList.remove('opens-up');
 containerChoices.hidden=false;containerPicker.classList.add('is-open');containerTrigger.setAttribute('aria-expanded','true');openSelectWidget=containerPicker;
}
containerTrigger.addEventListener('click',event=>{event.preventDefault();toggleContainerPicker();});
containerTrigger.addEventListener('keydown',event=>{if(['ArrowDown','Enter',' '].includes(event.key)){event.preventDefault();toggleContainerPicker();}});
containerChoices.addEventListener('change',syncContainerPicker);
new MutationObserver(syncContainerPicker).observe(containerChoices,{childList:true,subtree:true,attributes:true,attributeFilter:['checked','disabled']});
syncContainerPicker();

const scopeScrollbarSync=[];
function syncScopeScrollbars(){for(const sync of scopeScrollbarSync)sync();}
function installScopeScrollbar(scroller){
 const card=scroller.closest('.scope-card'),rail=document.createElement('span'),thumb=document.createElement('span');
 rail.className='tu-scroll-rail';rail.setAttribute('aria-hidden','true');thumb.className='tu-scroll-thumb';rail.append(thumb);card.append(rail);
 function sync(){
  if(scroller.offsetParent===null)return;
  const overflow=scroller.scrollHeight-scroller.clientHeight>2;rail.hidden=false;rail.classList.toggle('is-idle',!overflow);thumb.classList.toggle('is-idle',!overflow);
  const cardBox=card.getBoundingClientRect(),listBox=scroller.getBoundingClientRect(),height=Math.max(0,listBox.height);
  rail.style.top=(listBox.top-cardBox.top)+'px';rail.style.right='3px';rail.style.height=height+'px';
  if(!overflow){thumb.style.height=Math.max(34,height-2)+'px';thumb.style.transform='translateY(1px)';return;}
  const thumbHeight=Math.max(34,height*(scroller.clientHeight/scroller.scrollHeight)),travel=Math.max(0,height-thumbHeight),range=Math.max(1,scroller.scrollHeight-scroller.clientHeight);
  thumb.style.height=thumbHeight+'px';thumb.style.transform=`translateY(${travel*(scroller.scrollTop/range)}px)`;
 }
 scroller.addEventListener('scroll',sync,{passive:true});
 rail.addEventListener('pointerdown',event=>{if(event.target===thumb)return;const box=rail.getBoundingClientRect(),ratio=Math.max(0,Math.min(1,(event.clientY-box.top)/box.height));scroller.scrollTop=ratio*(scroller.scrollHeight-scroller.clientHeight);});
 thumb.addEventListener('pointerdown',event=>{event.preventDefault();thumb.classList.add('is-dragging');thumb.setPointerCapture(event.pointerId);const startY=event.clientY,startScroll=scroller.scrollTop,travel=Math.max(1,rail.clientHeight-thumb.clientHeight),range=Math.max(1,scroller.scrollHeight-scroller.clientHeight);const move=e=>{scroller.scrollTop=startScroll+(e.clientY-startY)*range/travel;};const stop=e=>{thumb.classList.remove('is-dragging');thumb.releasePointerCapture?.(e.pointerId);thumb.removeEventListener('pointermove',move);thumb.removeEventListener('pointerup',stop);thumb.removeEventListener('pointercancel',stop);};thumb.addEventListener('pointermove',move);thumb.addEventListener('pointerup',stop);thumb.addEventListener('pointercancel',stop);});
 new MutationObserver(()=>requestAnimationFrame(sync)).observe(scroller,{childList:true,subtree:true});
 new ResizeObserver(sync).observe(scroller);scopeScrollbarSync.push(sync);requestAnimationFrame(sync);
}
installScopeScrollbar($('keyList'));installScopeScrollbar($('ignoreColumnList'));

// A compact, format-neutral upload experience keeps both sources visible in one view.
const uploadTitle=$('uploadPanel').querySelector('.section-title>div');
uploadTitle.querySelector('.upload-intro')?.remove();
for(const [side,label] of [['left','File 1'],['right','File 2']]){
 const card=$(side+'Card');
 if(!card.querySelector('.file-drop-icon')){
  const icon=document.createElement('span');icon.className='file-drop-icon';icon.innerHTML=lucide('upload');
  const types=document.createElement('span');types.className='file-type-line';types.textContent='CSV · DAT · Excel · Parquet · JSON';
  card.querySelector('.file-top').after(icon);card.querySelector('.muted').after(types);
  card.querySelector('.label').textContent=label;
  const picker=card.querySelector('input[type=file]');
  const name=card.querySelector('strong');
  if(picker)picker.setAttribute('aria-label',`Choose ${label}: CSV, DAT, Excel, Parquet or JSON`);
  if(name&&!files[side])name.textContent=`Choose ${label}`;
  const arrow=card.querySelector('.browse>span');if(arrow)arrow.innerHTML=lucide('chevron');
 }
}
const formatNote=$('uploadPanel').querySelector('.settings p');
formatNote?.remove();
const exactPill=$('uploadPanel').querySelector('.section-title>.pill');
exactPill?.remove();
const uploadSettings=$('uploadPanel').querySelector('.settings');
const uploadFormatSettings=document.createElement('details');uploadFormatSettings.id='uploadFormatSettings';uploadFormatSettings.className='upload-format-settings';
uploadFormatSettings.innerHTML=`<summary aria-label="Text file settings" title="Delimiter, encoding and header row">${lucide('sliders')}</summary><div class="file-settings-menu"><div class="file-settings-heading"><span>${lucide('sliders')}</span><div><strong>Text file settings</strong><small>CSV, DAT, TXT and TSV files</small></div></div><p>Auto-detect reads the first 1 MB of each file. You can review and change the result per file on the next step.</p></div>`;
$('uploadPanel').querySelector('.enterprise-setup-actions').prepend(uploadFormatSettings);
uploadFormatSettings.querySelector('.file-settings-menu').append(uploadSettings);
uploadFormatSettings.hidden=!!job&&['ready','queued','running','complete'].includes(job.state);
document.addEventListener('pointerdown',event=>{if(uploadFormatSettings.open&&!uploadFormatSettings.contains(event.target))uploadFormatSettings.open=false;});
uploadFormatSettings.addEventListener('keydown',event=>{if(event.key==='Escape'&&!openSelectWidget){uploadFormatSettings.open=false;uploadFormatSettings.querySelector('summary').focus();}});

// Dense enterprise analysis dashboard. Icons use the same offline Lucide line language.
const analysisIcons={
 overview:'<path d="M3 3v18h18"/><path d="M7 16l4-5 4 3 5-7"/>',
 equal:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
 rows:'<path d="M4 6h16M4 12h10M4 18h7"/><path d="m17 14 4 4m0-4-4 4"/>',
 cells:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18m6-12v12"/>',
 left:'<path d="M9 6 3 12l6 6M3 12h14"/><path d="M21 5v14"/>',
 right:'<path d="m15 6 6 6-6 6M7 12h14"/><path d="M3 5v14"/>',
 columns:'<path d="M4 5h16M4 12h10M4 19h13"/><circle cx="19" cy="12" r="2"/>',
 reports:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
 download:'<path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 21h14"/>',
 project:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'
};
const analysisSvg=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${analysisIcons[name]}</svg>`;
const analysisMetricMap={
 'Equal keys':['equal','Matched keys with identical values'],
 'Unequal keys':['rows','Matched keys with at least one difference'],
 'Changed cells':['cells','Individual value changes'],
 'Only in File 1':['left','Keys found in File 1 only'],
 'Only in File 2':['right','Keys found in File 2 only']
};
function enhanceAnalysisDashboard(){
 const results=$('results');if(!results||!job?.summary)return;results.classList.add('analysis-dashboard');
 const heading=results.querySelector('.result-heading'),copy=heading?.firstElementChild;
 if(copy&&!copy.classList.contains('analysis-heading-copy')){copy.classList.add('analysis-heading-copy');const icon=document.createElement('span');icon.className='analysis-heading-icon';icon.innerHTML=analysisSvg('overview');copy.prepend(icon);}
 const project=heading?.querySelector('button');if(project&&!project.querySelector('svg'))project.insertAdjacentHTML('afterbegin',analysisSvg('project'));
 const cards=[...$('metrics').children];
 for(const card of cards){
  const label=card.querySelector('small')?.textContent||'',config=analysisMetricMap[label];if(!config)continue;
  if(!card.querySelector('.analysis-metric-icon')){const icon=document.createElement('span');icon.className='analysis-metric-icon';icon.innerHTML=analysisSvg(config[0]);card.prepend(icon);const hint=document.createElement('span');hint.className='analysis-metric-hint';hint.textContent=config[1];card.append(hint);}
 }
 const summary=job.summary,matched=Math.max(0,Number(summary.matched_keys||0)),changeCounts=[...$('columnSummary').querySelectorAll('.column-row strong')].map(node=>Number(node.textContent.replace(/[^0-9.-]/g,''))||0),maxChange=Math.max(1,...changeCounts);
 for(const row of $('columnSummary').querySelectorAll('.column-row')){
  if(row.querySelector('.analysis-column-meter'))continue;
  const count=Number((row.querySelector('strong')?.textContent||'0').replace(/[^0-9.-]/g,''))||0;
  const matchRate=matched?Math.max(0,100-count*100/matched):0;
  row.dataset.risk=matchRate<95?'high':matchRate<99?'medium':'low';
  const meta=document.createElement('span');meta.className='analysis-column-rate';meta.textContent=matched?`${matchRate.toFixed(matchRate>99?2:1)}% match`:'No matched keys';
  const meter=document.createElement('span');meter.className='analysis-column-meter';const fill=document.createElement('i');fill.style.width=Math.max(3,count*100/maxChange)+'%';meter.append(fill);
  row.append(meta,meter);
 }
 const columnTitle=results.querySelector('.column-panel .section-title h2');if(columnTitle)columnTitle.innerHTML=analysisSvg('columns')+'<span>Differences by column</span>';
 const reportTitle=results.querySelector('.download-panel h2');if(reportTitle)reportTitle.innerHTML=analysisSvg('reports')+'<span>Reports</span>';
 for(const button of results.querySelectorAll('.download-button'))if(!button.querySelector('.analysis-download-icon')){const icon=document.createElement('span');icon.className='analysis-download-icon';icon.innerHTML=analysisSvg('download');button.append(icon);}
 results.querySelector('.download-panel>p:not(.eyebrow):not(.export-status):not(.fine)')?.remove();
}
const analysisSummaryRender=renderSummary;
renderSummary=function(){analysisSummaryRender();enhanceAnalysisDashboard();};
if(job?.state==='complete')enhanceAnalysisDashboard();

// Design system, phase 1: the app shell and Files & headers adopt tokens/components/shell.css.
// Presentation only; every control keeps its id, listeners and controller.
for(const element of [document.querySelector('.workspace-topbar'),document.querySelector('#mainWorkspace>.heading'),$('comparisonFlow'),$('uploadPanel'),$('headersPanel'),$('sheetPanel')])element?.classList.add('ds');
function setLucide(target,name){if(target)target.innerHTML=lucide(name);}
// Help behind an info icon: shown on hover, focus or click, closed with Escape or by leaving the icon.
function addInfo(row,id,name,content){
 const info=document.createElement('button'),tip=document.createElement('div');
 info.type='button';info.className='ds-info';info.setAttribute('aria-label',name);info.setAttribute('aria-describedby',id);info.append(lucideNode('info'));
 tip.className='ds-info-tip';tip.id=id;tip.setAttribute('role','tooltip');tip.append(...content);row.append(info,tip);
 info.addEventListener('click',()=>row.classList.toggle('is-open'));info.addEventListener('blur',()=>row.classList.remove('is-open'));
 info.addEventListener('keydown',event=>{if(event.key==='Escape'&&row.classList.contains('is-open')){event.preventDefault();event.stopPropagation();row.classList.remove('is-open');}});
}
function lucideNode(name,className){const holder=document.createElement('span');holder.innerHTML=lucide(name,className);return holder.firstElementChild;}
setLucide($('navNew').querySelector('.comparison-chevron'),'chevron-down');
// Compare files menu: one inner wrapper lets the menu animate the space it takes, so the items below
// move with it. Closing plays the same motion in reverse before hiding (expanded sidebar only).
{
 const menu=$('comparisonMenu'),inner=document.createElement('div');inner.className='ds-menu-inner';inner.append(...menu.childNodes);menu.append(inner);
 let closingTimer=null;
 const finishClose=()=>{clearTimeout(closingTimer);menu.classList.remove('is-closing');menu.hidden=true;};
 menu.addEventListener('animationend',event=>{if(event.target===menu&&menu.classList.contains('is-closing'))finishClose();});
 // Clicking "Compare files" while the menu is still closing reopens it from where it is.
 $('navNew').addEventListener('click',event=>{if(!menu.classList.contains('is-closing'))return;event.stopImmediatePropagation();clearTimeout(closingTimer);menu.classList.remove('is-closing');$('navNew').setAttribute('aria-expanded','true');},{capture:true});
 closeComparisonMenu=function(){
  $('navNew').setAttribute('aria-expanded','false');
  if(menu.classList.contains('is-closing'))return;
  if(menu.hidden)return;
  const animate=!document.body.classList.contains('sidebar-collapsed')&&!calmMotion();
  if(!animate){menu.hidden=true;return;}
  menu.classList.add('is-closing');closingTimer=setTimeout(finishClose,650);
 };
}
// Top bar: Lucide help icons.
{
 const summary=$('workspaceHelp').querySelector('summary');
 summary.querySelector('svg:not(.help-chevron)')?.replaceWith(lucideNode('circle-help'));
 summary.querySelector('.help-chevron')?.replaceWith(lucideNode('chevron-down','help-chevron'));
 $('takeTour').prepend(lucideNode('compass'));$('keyboardHelp').prepend(lucideNode('keyboard'));
}
// Stepper: numbered captions, completed steps and a progress line.
for(const [index,id] of navStages.entries())$(id).querySelector('.step-name')?.setAttribute('data-step',index+1);
function syncStepProgress(){
 const items=navStages.map(id=>$(id).closest('li'));const active=items.findIndex(li=>li.querySelector('.phase-button.active'));
 items.forEach((li,index)=>li.classList.toggle('is-complete',active>index&&!li.querySelector('.phase-button').disabled));
 $('comparisonFlow').style.setProperty('--ds-progress',active<0?0:(active+1)/items.length);
}
new MutationObserver(syncStepProgress).observe($('comparisonFlow'),{subtree:true,attributes:true,attributeFilter:['class','disabled']});syncStepProgress();
// Sources collapse: one inner wrapper lets the body animate its grid row to the content's real height.
{const inner=document.createElement('div');inner.className='uploaded-sources-inner';inner.append(...uploadedSourcesBody.childNodes);uploadedSourcesBody.append(inner);}
// Files: format note icon, source toggle, "vs" marker, format chips and Lucide icons.
{
 const status=$('detectedFileStatus');
 if(status){
  // app.js rewrites this text; keep the icon in front of it, and show the note only for a mismatched
  // pair or the JSON size limit (the idle default and detected-format echo add nothing).
  const decorate=()=>{status.classList.toggle('is-default',/^File format is detected automatically\.$|column headers are read after upload\.$/.test(status.textContent));if(status.firstElementChild?.matches('svg.lucide'))return;const message=status.textContent;status.replaceChildren(lucideNode('info'),Object.assign(document.createElement('span'),{textContent:message}));};
  decorate();new MutationObserver(decorate).observe(status,{childList:true});
 }
 const mode=$('uploadPanel').querySelector('.source-mode');mode.classList.add('ds-segmented');
 $('computerSource').prepend(lucideNode('upload'));$('serverSource').prepend(lucideNode('server'));
 for(const button of [$('computerSource'),$('serverSource')])button.classList.remove('subtle');
 // Both source modes share the same two-card layout with a ⇄ marker between the cards.
 for(const first of [$('leftCard'),$('leftServerPath').closest('.server-path-card')]){const vs=document.createElement('span');vs.className='ds-vs';vs.setAttribute('aria-hidden','true');vs.innerHTML=lucide('arrow-left-right');first.after(vs);}
 for(const line of $('uploadPanel').querySelectorAll('.file-type-line'))line.replaceChildren(...line.textContent.split('·').map(type=>Object.assign(document.createElement('span'),{textContent:type.trim()})));
 for(const icon of $('uploadPanel').querySelectorAll('.server-path-icon'))setLucide(icon,'hard-drive');
 $('uploadPanel').querySelector('.server-source-note>svg')?.replaceWith(lucideNode('lock'));
 $('uploadPanel').querySelector('.upload-profile>summary>svg')?.replaceWith(lucideNode('layout-template'));
 setLucide($('uploadPanel').querySelector('.profile-menu-icon'),'layout-template');
 // Manage templates is an icon button beside the template picker; its click handler is unchanged.
 const manage=$('manageProfiles'),picker=$('quickProfile').closest('.tu-select')||$('quickProfile'),pickerRow=document.createElement('div');
 pickerRow.className='ds-profile-row';picker.before(pickerRow);pickerRow.append(picker,manage);
 manage.className='ds-icon-btn';manage.type='button';manage.setAttribute('aria-label','Manage templates');manage.title='Manage templates';manage.innerHTML=lucide('settings');
 // The profile note only appears once a template is chosen or applied.
 const profileStatus=$('quickProfileStatus'),syncProfileStatus=()=>profileStatus.classList.toggle('is-idle',/^(Applied after both files|No template selected)/.test(profileStatus.textContent));
 new MutationObserver(syncProfileStatus).observe(profileStatus,{childList:true,characterData:true,subtree:true});syncProfileStatus();
 for(const [summary,label] of [[$('uploadFormatSettings').querySelector('summary'),'Text settings'],[$('uploadPanel').querySelector('.upload-profile>summary'),'Profile templates']]){
  summary.removeAttribute('title');summary.prepend(Object.assign(document.createElement('span'),{className:'ds-action-label',textContent:label}));
 }
 setLucide($('headerSearchToggle'),'search');
 // Reset edits: icon action that slides open to show its label (same motion as the upload toolbar).
 const reset=$('headerReset');reset.classList.remove('subtle');reset.classList.add('ds-expand-action');reset.type='button';reset.setAttribute('aria-label','Reset edits');
 reset.replaceChildren(Object.assign(document.createElement('span'),{className:'ds-action-label',textContent:'Reset edits'}),lucideNode('rotate-ccw'));
 // Server cards match the drop-zone height; the access note appears only once it has a result.
 new ResizeObserver(([entry])=>{const height=entry.borderBoxSize?.[0]?.blockSize||entry.target.offsetHeight;if(height)$('uploadPanel').style.setProperty('--ds-source-card-height',height+'px');}).observe($('leftCard'));
 const serverNote=$('serverSourceHelp'),serverActions=serverNote.closest('.server-source-actions');
 const syncServerNote=()=>serverActions.classList.toggle('is-prompt',/^Enter both/.test(serverNote.textContent));
 new MutationObserver(syncServerNote).observe(serverNote,{childList:true,characterData:true,subtree:true});syncServerNote();
}

// Pipeline & logs: "Console view" switch, off whenever the page opens. On shows the stage rail beside the live
// console; off shows the stage graph across the full panel. Switching animates between the two: each stage icon
// travels from the horizontal graph to its place in the vertical rail while the console slides in from the right,
// and back again when the console is switched off.
window.addEventListener('DOMContentLoaded',()=>{
 const pipelinePanel=$('runningPanel'),actions=pipelinePanel.querySelector('.pipeline-actions');if(!actions)return;
 try{localStorage.removeItem('compare-console-view');}catch(error){}
 const toggle=document.createElement('button');toggle.type='button';toggle.id='consoleViewToggle';toggle.className='ds-switch';toggle.setAttribute('role','switch');
 toggle.innerHTML='<span class="ds-switch-label">Console view</span><span class="ds-switch-track" aria-hidden="true"><span class="ds-switch-thumb"></span></span>';
 const apply=on=>{pipelinePanel.dataset.liveTab=on?'console':'graph';toggle.setAttribute('aria-checked',String(on));};
 const graphIcons=()=>new Map([...document.querySelectorAll('#pipelineGraph .pg-node[data-kind]')].map(node=>[node.dataset.kind,node.querySelector('.pg-icon')]).filter(([,icon])=>icon));
 const railIcons=()=>new Map([...$('pipelineStages').children].map(li=>[li.dataset.kind,li.querySelector('.pipeline-icon')]).filter(([kind,icon])=>kind&&icon));
 // A travelling copy keeps the icon's look outside its stylesheet context: computed styles are copied over (CSSOM,
 // which the Content-Security-Policy allows).
 const copied=['boxSizing','display','alignItems','justifyContent','paddingTop','paddingRight','paddingBottom','paddingLeft','backgroundColor','backgroundImage','color','borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','borderTopStyle','borderRightStyle','borderBottomStyle','borderLeftStyle','borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','boxShadow','fill','stroke','strokeWidth'];
 function ghostOf(element){
  const copy=element.cloneNode(true),sources=[element,...element.querySelectorAll('*')],targets=[copy,...copy.querySelectorAll('*')];
  sources.forEach((source,index)=>{const computed=getComputedStyle(source),style=targets[index].style;for(const name of copied)style[name]=computed[name];if(index){style.width=computed.width;style.height=computed.height;}});
  copy.removeAttribute('id');return copy;
 }
 // The flight in progress, if any. Settling it shows every icon in place and removes the travelling copies, so a
 // new switch (or a page that stops drawing frames while hidden) never leaves icons hidden or copies behind.
 let flight=null,generation=0;
 // Connector lines are ::after pseudo-elements; where those cannot be animated the lines simply appear.
 const pseudoAnimations=(()=>{try{const probe=document.body.animate([{opacity:1},{opacity:1}],{duration:1,pseudoElement:'::after'});const supported=probe.effect?.pseudoElement==='::after';probe.cancel();return supported;}catch(error){return false;}})();
 function settle(){
  if(!flight)return;
  const current=flight;flight=null;clearTimeout(current.timer);
  current.animations.forEach(animation=>animation.cancel());
  current.targets.forEach(target=>{target.style.visibility='';});
  current.layer.remove();current.resolve();
 }
 function fly(pairs,extra=[]){
  settle();
  const layer=document.createElement('div');layer.className='ds-console-flight';layer.setAttribute('aria-hidden','true');document.body.append(layer);
  let resolve;const done=new Promise(next=>{resolve=next;});
  // extra: the slide and fade of the same switch, settled together with the icons.
  const animations=[...extra],targets=[];
  pairs.forEach(({ghost,from,to,target},index)=>{
   Object.assign(ghost.style,{position:'fixed',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',margin:'0',transformOrigin:'0 0'});
   layer.append(ghost);target.style.visibility='hidden';targets.push(target);
   const move=`translate(${(to.left-from.left).toFixed(1)}px,${(to.top-from.top).toFixed(1)}px) scale(${(to.width/from.width).toFixed(3)},${(to.height/from.height).toFixed(3)})`;
   const animation=ghost.animate([{transform:'none'},{transform:move}],{duration:900,delay:index*100,easing:'cubic-bezier(.45,0,.15,1)',fill:'forwards'});
   animation.finished.then(()=>{target.style.visibility='';ghost.remove();},()=>{});
   animations.push(animation);
  });
  const extraEnd=Math.max(0,...extra.map(animation=>{const timing=animation.effect.getTiming();return (timing.delay||0)+(Number(timing.duration)||0);}));
  const current={layer,animations,targets,resolve,timer:setTimeout(()=>{if(flight===current)settle();},Math.max(900+pairs.length*100,extraEnd)+500)};
  flight=current;
  Promise.all(animations.map(animation=>animation.finished.catch(()=>{}))).then(()=>{if(flight===current)settle();});
  return done;
 }
 const pairsFor=(starts,ends)=>starts.filter(([kind])=>ends.has(kind)).map(([kind,ghost,from])=>({ghost,from,to:ends.get(kind).getBoundingClientRect(),target:ends.get(kind)}));
 // Every switch starts from a settled card: earlier flights, slides and fades are finished at once.
 function settleAll(){
  settle();
  for(const element of [$('pipelineTerminal'),$('pipelineGraph'),...$('pipelineStages').children])element.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
 }
 function turnOn(){
  const starts=[...graphIcons()].map(([kind,icon])=>[kind,ghostOf(icon),icon.getBoundingClientRect()]).filter(([,,rect])=>rect.width);
  apply(true);
  const pairs=pairsFor(starts,railIcons()).sort((a,b)=>a.to.top-b.to.top);
  const labels=[...$('pipelineStages').children].map((li,index)=>li.animate([{opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],{duration:480,delay:420+index*100,easing:'ease-out',fill:'backwards'}));
  const slide=$('pipelineTerminal').animate([{opacity:0,transform:'translateX(64px)'},{opacity:1,transform:'none'}],{duration:800,delay:200,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
  // The rail's connector lines then flow downward one after another, at one steady speed, from the first stage to
  // the last, starting as the first icon lands.
  const lines=pseudoAnimations?[...$('pipelineStages').children].slice(0,-1).map((li,index)=>li.animate([{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0 0)'}],{pseudoElement:'::after',duration:280,delay:900+index*280,easing:'linear',fill:'backwards'})):[];
  fly(pairs,[...labels,slide,...lines]);
 }
 async function turnOff(run){
  const terminal=$('pipelineTerminal');
  const slide=terminal.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(64px)'}],{duration:340,easing:'ease-in',fill:'forwards'});
  // Continue when the console has slid out, or after its duration if the page is not drawing frames.
  await Promise.race([slide.finished.catch(()=>{}),new Promise(next=>setTimeout(next,400))]);
  if(run!==generation)return;  // a newer switch took over
  const starts=[...railIcons()].map(([kind,icon])=>[kind,ghostOf(icon),icon.getBoundingClientRect()]).filter(([,,rect])=>rect.width);
  apply(false);
  slide.cancel();
  const pairs=pairsFor(starts,graphIcons()).sort((a,b)=>a.to.left-b.to.left);
  const fade=$('pipelineGraph').animate([{opacity:0},{opacity:1}],{duration:620,delay:150,easing:'ease-out',fill:'backwards'});
  fly(pairs,[fade]);
 }
 toggle.addEventListener('click',()=>{
  const on=toggle.getAttribute('aria-checked')!=='true',run=++generation;
  settleAll();
  if(reducedWorkspaceMotion()||pipelinePanel.hidden){apply(on);return;}
  toggle.setAttribute('aria-checked',String(on));
  if(on)turnOn();else turnOff(run);
 });
 actions.prepend(toggle);apply(false);
});

// Pipeline graph (Console view off): start → stages → end on one line, with the Re-evaluate branch
// below Write results and Analysis. Built from #pipelineStages after every refresh, so it always
// shows the same stages and states as the console rail; that list stays available to screen readers.
{
 const graph=document.createElement('div');graph.id='pipelineGraph';graph.setAttribute('aria-hidden','true');
 $('pipelineStages').after(graph);
 const reusedNote='Reused from original run';
 function describe(li){
  const kind=li.dataset.kind,label=li.querySelector('.pipeline-label')?.textContent||li.textContent;
  const read=/file 1/i.test(label)?['Read File 1','Rows and keys']:/file 2/i.test(label)?['Read File 2','Rows and keys']:/both/i.test(label)?['Read & sort','Both files']:['Read & index','Keys of both files'];
  const text={validate:['Validate','Check configuration'],read,compare:['Compare','Match keys, find changes'],write:['Write results','Results & HTML report'],complete:['Analysis','View results'],review:['Re-evaluate Differences','Apply rules to retained evidence']}[kind]||[label,''];
  const state=['done','active','failed'].find(name=>li.classList.contains(name))||'pending';
  return {kind,title:text[0],subtitle:text[1],state};
 }
 const readPercent={job:null,value:null};
 const icons={validate:'shield-check',read:'arrow-down-narrow-wide',compare:'arrow-left-right',write:'file-text',complete:'flag',review:'refresh-cw'};
 function node(stage,column,extra=''){
  const live=stage.kind==='compare'&&stage.state==='active'&&job?.progress?.rows!==undefined?`<b>${number(job.progress.rows)} keys</b>`
   :stage.kind==='read'&&stage.state==='active'&&readPercent.value!==null?`<b>${readPercent.value}% read</b>`
   :stage.kind==='write'&&stage.state==='active'&&/HTML/.test(job?.progress?.phase||'')?'<b>Building HTML report</b>':'';
  return `<div class="pg-node is-${stage.state} ${extra}" data-col="${column}" data-kind="${stage.kind}"><span class="pg-box"><span class="pg-port pg-port-in"></span>${lucide(icons[stage.kind]||'circle','pg-icon')}<span class="pg-port pg-port-out"></span></span><strong>${stage.title}</strong><small>${stage.subtitle}</small>${live}</div>`;
 }
 function render(){
  // The read percentage stays on the Read box between progress lines that do not carry one.
  if(readPercent.job!==job?.id)Object.assign(readPercent,{job:job?.id,value:null});
  if(Number.isFinite(job?.progress?.percent))readPercent.value=job.progress.percent;
  const items=[...$('pipelineStages').children].map(describe);
  const review=items.find(stage=>stage.kind==='review');
  let main=items.filter(stage=>stage.kind!=='review');
  // A review re-run reuses the original read and compare work; show those stages as reused.
  if(review)main=[{kind:'validate',title:'Validate',subtitle:reusedNote,state:'reused'},{kind:'read',title:'Read & index',subtitle:reusedNote,state:'reused'},{kind:'compare',title:'Compare',subtitle:reusedNote,state:'reused'},...main];
  const branch=review||{kind:'review',title:'Re-evaluate Differences',subtitle:'Skipped for this run',state:'skipped'};
  const reached=state=>['done','active','failed','reused'].includes(state);
  const endState=job?.state==='complete'?'done':job?.state==='error'?'failed':'pending';
  let html=`<div class="pg-terminal pg-start${main.some(stage=>reached(stage.state))||job?.state!=='queued'?' is-on':''}" data-col="1">${lucide('play')}</div>`;
  main.forEach((stage,i)=>{const column=2+i*2;html+=`<span class="pg-link${reached(stage.state)?' is-on':''}" data-col="${column}"></span>`+node(stage,column+1);});
  const endColumn=2+main.length*2;
  html+=`<span class="pg-link${endState!=='pending'?' is-on':''}" data-col="${endColumn}"></span><div class="pg-terminal pg-end is-${endState}" data-col="${endColumn+1}">${lucide(endState==='done'?'check':endState==='failed'?'x':'square')}</div>`;
  // The branch leaves after Compare and rejoins after Analysis, as in the reference design.
  const write=main.findIndex(stage=>stage.kind==='write'),analysis=main.findIndex(stage=>stage.kind==='complete');
  if(write>=0&&analysis>=0){const from=3+write*2,to=4+analysis*2;html+=`<div class="pg-branch is-${branch.state}" data-from="${from}" data-to="${to}">${node(branch,0,'pg-branch-node')}</div>`;}
  // Columns: start, then connector + node pairs, then connector + end.
  graph.style.gridTemplateColumns=['var(--pg-terminal)',...main.flatMap(()=>['minmax(28px,1fr)','var(--pg-node-col)']),'minmax(28px,1fr)','var(--pg-terminal)'].join(' ');
  graph.innerHTML=html;
  // Grid placement goes through CSSOM: the page's Content-Security-Policy blocks inline style attributes.
  for(const element of graph.querySelectorAll('[data-col]'))if(element.dataset.col!=='0')element.style.gridColumn=element.dataset.col;
  for(const element of graph.querySelectorAll('[data-from]'))element.style.gridColumn=`${element.dataset.from} / ${element.dataset.to}`;
 }
 const previous=renderPipeline;renderPipeline=async function(){await previous();render();};
}

// Recompare button: Lucide list-restart icon on a cyan tile, title and hint, and the keyboard shortcut.
// Classes, listeners and the idle collapse in app.js are unchanged.
{
 const fab=$('recompareFab'),mac=/Mac|iPhone|iPad/.test(navigator.platform);
 fab.innerHTML=`<span class="fab-icon" aria-hidden="true">${lucide('list-restart')}</span><span class="fab-caption"><strong>Recompare</strong><small>Adjust rules · originals kept</small></span><kbd class="fab-key" aria-hidden="true">${mac?'⌥':'Alt'} R</kbd>`;
 fab.removeAttribute('title');
}

// Recompare dialog: the Recompare pill opens into the dialog in three steps. The expanded pill glides from its
// corner to the centre of the screen, widens to the dialog's width, then grows to its height while its corners
// settle to the dialog's radius; the dialog's content fades in last. Closing plays the same steps in reverse
// and the pill returns to its corner. One shell in a top-layer overlay does the motion with Web Animations;
// it is a visual copy, hidden from assistive technology, and removed when the animation ends.
{
 const dialog=$('rerunDialog'),fab=$('recompareFab'),nativeShow=dialog.showModal.bind(dialog),nativeClose=dialog.close.bind(dialog);
 const reduced=()=>calmMotion();
 const OPEN_MS=1000,CLOSE_MS=900,GLIDE=.4,WIDEN=.7,EASE='cubic-bezier(.45,0,.2,1)';
 let running=null;
 function build(){
  const d=dialog.getBoundingClientRect(),computed=getComputedStyle(dialog);
  const overlay=document.createElement('div');overlay.className='ds-morph';overlay.setAttribute('aria-hidden','true');overlay.setAttribute('popover','manual');
  // The pill is the Recompare button at its expanded size, whatever its idle state. It keeps the button's id so
  // every #recompareFab style applies; it is added last, so lookups by id still find the real button first.
  const pill=fab.cloneNode(true);pill.classList.remove('fab-compact','fab-ready');pill.classList.add('ds-morph-pill');
  pill.hidden=false;pill.removeAttribute('style');pill.setAttribute('tabindex','-1');
  const shell=document.createElement('div');shell.className='ds-morph-shell';
  for(const name of ['backgroundColor','boxShadow'])shell.style[name]=computed[name];
  shell.style.borderColor=computed.borderTopColor;shell.style.borderWidth=computed.borderTopWidth;
  shell.append(pill);overlay.append(shell);document.body.append(overlay);
  try{overlay.showPopover();}catch(error){}
  const pw=pill.offsetWidth,ph=pill.offsetHeight,f=!fab.hidden&&fab.getClientRects().length?fab.getBoundingClientRect():null;
  const radius=parseFloat(computed.borderTopLeftRadius)||16;
  const from=f?{x:f.right-pw/2,y:f.top+f.height/2}:{x:innerWidth/2,y:innerHeight-ph};
  const to={x:d.left+d.width/2,y:d.top+d.height/2};
  const pose=(c,w,h,r,offset)=>({offset,easing:EASE,width:w+'px',height:h+'px',borderRadius:r+'px',transform:`translate(${(c.x-w/2).toFixed(2)}px,${(c.y-h/2).toFixed(2)}px)`});
  // Closed (pill in its corner) to open (the dialog's box).
  const frames=[pose(from,pw,ph,ph/2,0),pose(to,pw,ph,ph/2,GLIDE),pose(to,d.width,ph,ph/2,WIDEN),pose(to,d.width,d.height,radius,1)];
  const pillFrames=[{offset:0,opacity:1},{offset:GLIDE,opacity:1},{offset:GLIDE+.14,opacity:0},{offset:1,opacity:0}];
  return {overlay,shell,pill,frames,pillFrames};
 }
 function play(direction,duration){
  if(running)running.cancel();
  const state=build();let stopped=false,done;
  const finished=new Promise(resolve=>{done=resolve;});
  const options={duration,direction,fill:'both'};
  const animations=[state.shell.animate(state.frames,options),state.pill.animate(state.pillFrames,options)];
  const end=()=>{if(stopped)return;stopped=true;clearTimeout(fallback);animations.forEach(item=>item.cancel());try{state.overlay.hidePopover();}catch(error){}state.overlay.remove();running=null;done();};
  // A hidden tab may never finish its animations; never leave the dialog stuck mid-morph.
  const fallback=setTimeout(end,duration+400);
  animations[0].finished.then(end,end);
  running={cancel:end,finished};
  return running;
 }
 const content=()=>[...dialog.children].filter(child=>!child.classList.contains('tu-request-loader'));
 dialog.showModal=function(){
  nativeShow();if(reduced())return;
  dialog.style.visibility='hidden';fab.style.visibility='hidden';
  dialog.animate([{opacity:0},{opacity:1}],{duration:OPEN_MS*.7,easing:'ease-out',pseudoElement:'::backdrop'});
  play('normal',OPEN_MS).finished.then(()=>{
   dialog.style.visibility='';fab.style.visibility='';
   for(const child of content())child.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});
  });
 };
 let closing=false;
 async function morphClose(){
  if(!dialog.open||$('startRerun').disabled||closing)return;
  if(reduced()){nativeClose();return;}
  closing=true;
  try{
   await Promise.race([Promise.all(content().map(child=>child.animate([{opacity:1},{opacity:0}],{duration:160,easing:'ease-in',fill:'forwards'}).finished)),new Promise(resolve=>setTimeout(resolve,400))]);
   fab.style.visibility='hidden';
   const animation=play('reverse',CLOSE_MS);dialog.style.visibility='hidden';
   dialog.animate([{opacity:1},{opacity:0}],{duration:CLOSE_MS*.8,easing:'ease-in',fill:'forwards',pseudoElement:'::backdrop'});
   await animation.finished;
  }finally{
   nativeClose();dialog.style.visibility='';fab.style.visibility='';
   dialog.getAnimations({subtree:true}).forEach(item=>item.cancel());closing=false;
  }
 }
 // A larger close button with a Lucide cross; it turns red on hover.
 {const close=$('closeRerun');close.innerHTML=lucide('x');close.classList.add('ds-dialog-close');close.title='Close';}
 $('closeRerun').addEventListener('click',event=>{event.stopImmediatePropagation();morphClose();},{capture:true});
 dialog.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();morphClose();},{capture:true});
 // Alt/⌥ R (and R when not typing) toggles: it opens Recompare, and pressing it again closes it.
 document.addEventListener('keydown',event=>{
  if(!dialog.open||event.repeat||event.ctrlKey||event.metaKey)return;
  const typing=event.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  if(event.code==='KeyR'&&(event.altKey||!typing)){event.preventDefault();event.stopImmediatePropagation();morphClose();}
 },{capture:true});
}

// Analysis: Reports is a header button beside "Attach to project". The existing download panel
// (Excel/HTML buttons, statuses, cancel controls and handlers) moves into its popover unchanged.
{
 const panel=$('results').querySelector('.download-panel'),heading=$('results').querySelector('.result-heading');
 const menu=document.createElement('details');menu.id='reportsMenu';menu.className='ds-reports';
 menu.innerHTML=`<summary aria-label="Export reports">${lucide('download')}<span>Export</span>${lucide('chevron-down','ds-reports-chevron')}</summary><div class="ds-reports-popover" role="group" aria-label="Export reports"></div>`;
 menu.querySelector('.ds-reports-popover').append(panel);
 // Export options: one row per format with its icon, description and live status. The original buttons,
 // status lines and cancel controls move into the rows, so app.js keeps updating them as before.
 panel.querySelector('.report-help')?.remove();panel.querySelector('.fine')?.remove();
 const popoverHead=document.createElement('div');popoverHead.className='ds-export-head';popoverHead.innerHTML='<strong>Export</strong><span>Reports include the current review and comments.</span>';
 const options=document.createElement('div');options.className='ds-export-options';
 for(const [kind,icon,cancel] of [['excel','file-spreadsheet','cancelExcel'],['html','file-code','cancelHtml']]){
  // The panel is still detached here, so look controls up inside it rather than with $().
  const find=id=>panel.querySelector('#'+id),button=find(kind),status=find(kind+'Status'),row=document.createElement('div');row.className='ds-export-option';
  const title=button.querySelector('strong'),subtitle=button.querySelector('small');
  const copy=document.createElement('span');copy.className='ds-export-copy';copy.append(title,subtitle,status);
  button.replaceChildren(lucideNode(icon,'ds-export-icon'),copy,lucideNode('download','ds-export-go'));
  row.append(button,find(cancel));options.append(row);
 }
 panel.replaceChildren(popoverHead,options,...[...panel.children].filter(child=>child.matches('#openAnalysis,.csv-links,.eyebrow,h2')&&(child.hidden=true)));
 const place=()=>{const attach=[...heading.querySelectorAll('button')].find(button=>/Attach to project/.test(button.textContent));if(attach)attach.after(menu);else heading.append(menu);};
 place();
 document.addEventListener('pointerdown',event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;});
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.stopPropagation();menu.open=false;menu.querySelector('summary').focus();}});
}

// Analysis redesign: ranked column table (rank · column · mismatch · share of mismatches · count) and a
// "Column health" summary. Rows keep their buttons and click handlers; bar widths go through CSSOM
// because the Content-Security-Policy blocks inline style attributes.
function redesignAnalysis(){
 const results=$('results'),summary=job?.summary;if(!results||!summary)return;
 const list=$('columnSummary'),rows=[...list.querySelectorAll('.column-row')];
 const matched=Math.max(0,Number(summary.matched_keys||0)),counts=rows.map(row=>Number((row.querySelector('strong')?.textContent||'0').replace(/[^0-9.-]/g,''))||0),maxCount=Math.max(1,...counts);
 list.classList.add('ds-column-table');
 if(!list.previousElementSibling?.classList.contains('ds-column-head')&&rows.length){const head=document.createElement('div');head.className='ds-column-head';head.setAttribute('aria-hidden','true');head.innerHTML='<span>#</span><span>Column</span><span>Mismatch</span><span>Share of mismatches</span><span>Changes</span>';list.before(head);}
 rows.forEach((row,index)=>{
  if(row.dataset.dsDone)return;row.dataset.dsDone='1';
  const name=row.firstElementChild?.textContent||'',count=counts[index],rate=matched?Math.max(0,100-count*100/matched):0;
  const risk=rate<95?'high':rate<99?'medium':'low';
  row.dataset.risk=risk;row.classList.add('ds-column-row');
  const rank=Object.assign(document.createElement('span'),{className:'ds-rank',textContent:String(index+1)});
  const label=Object.assign(document.createElement('span'),{className:'ds-col-name',textContent:name});label.title=name;
  // Mismatch rate to four decimals; a column with any mismatch never reads as 0.0000%.
  const mismatch=matched?count*100/matched:0,mismatchText=count&&mismatch<0.00005?'<0.0001%':mismatch.toFixed(4)+'%';
  const pill=Object.assign(document.createElement('span'),{className:'ds-rate is-'+risk,textContent:matched?mismatchText:'—'});
  pill.title=matched?`${(100-mismatch).toFixed(4)}% match`:'';
  const bar=document.createElement('span');bar.className='ds-share';const fill=document.createElement('i');fill.style.width=Math.max(2,count*100/maxCount)+'%';bar.append(fill);
  const value=document.createElement('span');value.className='ds-count';value.innerHTML=`<b></b><small>changes</small>`;value.querySelector('b').textContent=number(count);
  const go=document.createElement('span');go.className='ds-go';go.innerHTML=lucide('chevron-right');
  row.replaceChildren(rank,label,pill,bar,value,go);
 });
 // The changes column fits the widest count, so large numbers never run into the share bars; one width for
 // every row and the header keeps the table aligned.
 const fitCounts=()=>{const widths=[...list.querySelectorAll('.ds-count')].map(cell=>[...cell.children].reduce((sum,part)=>sum+part.getBoundingClientRect().width,4));const widest=Math.max(0,...widths);if(widest)list.parentElement.style.setProperty('--ds-count-col',Math.max(92,Math.ceil(widest))+'px');};
 fitCounts();requestAnimationFrame(fitCounts);
 // Column health replaces the donut with a stacked bar and per-band rows.
 const panel=results.querySelector('.result-chart-panel');if(!panel)return;
 const all=Object.values(summary.changed_cells_by_column||{}),total=all.length;
 const bands=[['100% match','perfect'],['99% to <100%','low'],['95% to <99%','medium'],['Below 95%','high']].map(([label,key])=>({label,key,count:0}));
 if(matched)for(const count of all)bands[count===0?0:count*100<=matched?1:count*20<=matched?2:3].count++;
 let health=panel.querySelector('.ds-health');
 if(!health){health=document.createElement('div');health.className='ds-health';panel.append(health);}
 const perfect=bands[0].count;
 health.innerHTML=`<div class="ds-health-hero"><strong>${number(perfect)}<span> / ${number(total)}</span></strong><p>value columns match 100%</p></div><div class="ds-stack" role="img"></div><ul class="ds-bands"></ul><p class="ds-health-foot"></p>`;
 const stack=health.querySelector('.ds-stack'),list2=health.querySelector('.ds-bands');
 stack.setAttribute('aria-label',bands.map(b=>`${b.label}: ${b.count}`).join(', '));
 for(const band of bands){
  if(band.count){const seg=document.createElement('span');seg.className='is-'+band.key;seg.style.flexGrow=String(band.count);seg.title=`${band.label}: ${band.count}`;stack.append(seg);}
  const li=document.createElement('li');li.className='is-'+band.key+(band.count?'':' is-empty');
  li.innerHTML='<span class="ds-dot"></span><span class="ds-band-label"></span><span class="ds-band-bar"><i></i></span><b></b>';
  li.querySelector('.ds-band-label').textContent=band.label;li.querySelector('b').textContent=number(band.count);
  li.querySelector('i').style.width=(total?band.count*100/total:0)+'%';list2.append(li);
 }
 health.querySelector('.ds-health-foot').textContent=`${number(summary.changed_cells||0)} mismatched cells · ${number(summary.changed_rows||0)} keys with differences`;
 const title=panel.querySelector('h2');if(title)title.textContent='Match Mismatch Overview';
 // Columns pie: each slice is the number of value columns in one match-rate band, so the slices add up to
 // every compared column. The legend carries the counts, so the band rows below it are not repeated.
 const pie=document.createElement('div');pie.className='ds-pie';
 const svgNS='http://www.w3.org/2000/svg',svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','-1 -1 2 2');svg.setAttribute('role','img');
 svg.setAttribute('aria-label',total&&matched?'Columns by match rate: '+bands.map(band=>`${band.label}: ${number(band.count)}`).join(', '):'No columns to compare');
 let angle=-Math.PI/2;
 if(!total||!matched){const ring=document.createElementNS(svgNS,'circle');ring.setAttribute('r','1');ring.setAttribute('class','is-none');svg.append(ring);}
 else for(const band of bands){
  if(!band.count)continue;const share=band.count/total;let shape;
  if(share>=1){shape=document.createElementNS(svgNS,'circle');shape.setAttribute('r','1');}
  else{const end=angle+share*2*Math.PI,large=share>.5?1:0;shape=document.createElementNS(svgNS,'path');
   shape.setAttribute('d',`M0 0L${Math.cos(angle)} ${Math.sin(angle)}A1 1 0 ${large} 1 ${Math.cos(end)} ${Math.sin(end)}Z`);angle=end;}
  shape.setAttribute('class','is-'+band.key);const tip=document.createElementNS(svgNS,'title');tip.textContent=`${band.label}: ${number(band.count)} columns (${percentText(band.count,total)})`;shape.append(tip);svg.append(shape);
 }
 const legend=document.createElement('ul');legend.className='ds-pie-legend';
 for(const band of bands){
  const li=document.createElement('li');li.className='is-'+band.key+(band.count?'':' is-empty');
  li.innerHTML='<span class="ds-dot"></span><span class="ds-pie-label"></span><b></b><small></small>';
  li.querySelector('.ds-pie-label').textContent=band.label;li.querySelector('b').textContent=number(band.count);li.querySelector('small').textContent=total&&matched?percentText(band.count,total):'—';
  legend.append(li);
 }
 const pieHead=document.createElement('p');pieHead.className='ds-health-sub';pieHead.textContent='Columns by match rate';
 pie.append(svg,legend);
 health.querySelector('.ds-stack')?.remove();health.querySelector('.ds-bands')?.remove();
 health.prepend(pieHead,pie);
}
{const previousRender=renderSummary;renderSummary=function(){previousRender();redesignAnalysis();};if(job?.state==='complete')redesignAnalysis();}

// Verdict: the page opens with the answer, as the HTML report does: overall cell match and a plain sentence.
function renderVerdict(){
 const results=$('results'),summary=job?.summary,heading=results?.querySelector('.result-heading');if(!heading||!summary)return;
 const byColumn=Object.entries(summary.changed_cells_by_column||{}),total=byColumn.length,matched=Number(summary.matched_keys||0);
 const cells=Number(summary.changed_cells||0),leftOnly=Number(summary.left_only||0),rightOnly=Number(summary.right_only||0);
 const changed=byColumn.filter(([,count])=>count).length,malformed=Number(summary.malformed_records||0);
 let rate='N/A',state,tone,sentence;
 if(matched&&total){
  const overall=100*(1-cells/(matched*total));
  // A run with any mismatch never reads as a clean 100%.
  rate=cells&&overall.toFixed(4)==='100.0000'?'>99.9999%':overall.toFixed(4)+'%';
 }
 if(!matched||!total){state='Not enough to compare';tone='is-empty';sentence=!matched?'No keys were found in both files, so match rates cannot be calculated.':'No value columns are in scope.';}
 else if(malformed&&!(changed||leftOnly||rightOnly)){state='Values match; records were skipped';tone='is-warn';sentence=`All ${number(total)} compared columns match for the <strong>${number(matched)}</strong> keys found in both files. Review the skipped records before approving this comparison.`;}
 else if(changed||leftOnly||rightOnly){
  state='Differences found';tone='is-diff';
  const parts=[changed?`<strong>${number(cells)}</strong> mismatched ${cells===1?'cell':'cells'} across <strong>${number(changed)}</strong> of ${number(total)} columns`:'Every compared column matches'];
  if(leftOnly||rightOnly)parts.push(`<strong>${number(leftOnly)}</strong> keys only in File 1 and <strong>${number(rightOnly)}</strong> only in File 2`);
  sentence=parts.join('; ')+`. ${number(matched)} keys were found in both files.`;
 }
 else{state='No differences';tone='is-clean';sentence=`All ${number(total)} compared columns match for the <strong>${number(matched)}</strong> keys found in both files.`;}
 let verdict=heading.querySelector('.ds-verdict');
 if(!verdict){verdict=document.createElement('section');verdict.className='ds-verdict';verdict.setAttribute('aria-label','Verdict');heading.append(verdict);}
 verdict.innerHTML=`<div class="ds-verdict-rate"><strong></strong><span>Overall cell match</span></div><div class="ds-verdict-copy"><span class="ds-verdict-state"></span><p>${sentence}</p></div>`;
 // Skipped records are never folded into a clean result: say how many, why, and where the audit is.
 if(malformed){
  const skipped=Number(summary.skipped_keys||0),unknown=Number(summary.unidentified_records||0);
  const note=document.createElement('div');note.className='ds-verdict-skipped';note.setAttribute('role','note');
  const copy=document.createElement('p');
  // Two reasons share this notice: a row with the wrong number of fields, or a row whose key is blank.
  const parts=[skipped&&`${number(skipped)} ${skipped===1?'key':'keys'}`,unknown&&`${number(unknown)} ${unknown===1?'row':'rows'} with no usable key`].filter(Boolean);
  copy.append(Object.assign(document.createElement('strong'),{textContent:`Skipped ${parts.join(' and ')||number(malformed)+' rows'}`}),
   ` because ${malformed===1?'a row':'some rows'} could not be read for comparison. ${skipped+unknown===1?'It is':'They are'} left out of every count above, in both files. The download lists the reason for each.`);
  const link=Object.assign(document.createElement('a'),{href:downloadUrl('skipped_keys.csv'),className:'ds-verdict-skipped-link',textContent:'Download skipped records'});
  note.append(lucideNode('triangle-alert'),copy,link);verdict.querySelector('.ds-verdict-copy').after(note);
 }
 verdict.querySelector('strong').textContent=rate;
 const stateNode=verdict.querySelector('.ds-verdict-state');stateNode.textContent=state;stateNode.className='ds-verdict-state '+tone;
}
{const previousRender=renderSummary;renderSummary=function(){previousRender();renderVerdict();};if(job?.state==='complete')renderVerdict();}

// Keyboard: single keys, no modifiers, so navigation is one press. They work identically on Mac and Windows
// and are ignored while typing, in a dialog, or when shortcuts are switched off. The existing Alt/⌥
// shortcuts in app.js keep working for people who already use them.
{
 const pages={c:'navNew',p:'projectsPanel',h:'historyPanel',k:'containersPanel',t:'profilesPanel',d:'docsPanel'};
 const steps=['navFiles','navScope','navPipeline','navResults'];
 const usable=el=>el&&!el.disabled&&!el.closest('[hidden],[inert]')&&el.getClientRects().length>0;
 const typing=target=>target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]');
 document.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.isComposing||event.defaultPrevented)return;
  if(typing(event.target)||document.querySelector('dialog[open]')||$('tourCard')?.hidden===false)return;
  try{if(localStorage.getItem('compare-shortcuts')==='off')return;}catch(error){}
  const key=event.key.length===1?event.key.toLowerCase():event.key;
  let target=null;
  if(/^[1-4]$/.test(key))target=$(steps[Number(key)-1]);
  else if(key==='['||key===']'){
   const current=steps.findIndex(id=>$(id).classList.contains('active'));if(current<0)return;
   const direction=key===']'?1:-1;
   for(let i=current+direction;i>=0&&i<steps.length;i+=direction)if(usable($(steps[i]))){target=$(steps[i]);break;}
  }
  else if(key==='c'){event.preventDefault();$('menuContinueComparison')?.click();return;}
  else if(pages[key]){event.preventDefault();goView(pages[key]).catch(showError);return;}
  else if(key==='r')target=$('recompareFab');
  else if(key==='b')target=$('sidebarToggle');
  else if(key==='?')target=$('keyboardHelp');
  else if(key==='/'){
   const view=document.querySelector('#mainWorkspace>section:not([hidden])')||document;
   const search=[...view.querySelectorAll('input[type="search"],input.search')].find(usable);
   if(search){event.preventDefault();search.focus();}
   else if(currentView==='headersPanel'||!$('headersPanel').hidden){event.preventDefault();$('headerSearchToggle').click();$('headerSearch').focus();}
   return;
  }
  if(!target||!usable(target))return;
  event.preventDefault();target.click();
 });
 // The guide lists the single keys, grouped by what they do.
 const dialog=$('shortcutsDialog'),list=dialog.querySelector('dl');
 const rows=[
  ['Navigate',[['Files & headers · Keys & scope · Pipeline · Analysis',['1','2','3','4']],['Previous / next step',['[',']']],['Continue current comparison',['C']],['Projects',['P']],['Job history',['H']],['Ignore key containers',['K']],['Profile templates',['T']],['Docs & FAQ',['D']]]],
  ['Actions',[['Search on this page',['/']],['Recompare (Analysis)',['R']],['Toggle sidebar',['B']],['This guide',['?']],['Close drawer or menu',['Esc']]]],
  ['Everywhere',[['Move between controls',['Tab','⇧ Tab']],['Activate',['Enter','Space']],['Move within tabs or steps',['← →']]]]
 ];
 list.replaceChildren();list.classList.add('ds-shortcut-list');
 for(const [group,items] of rows){
  const heading=document.createElement('dt');heading.className='ds-shortcut-group';heading.textContent=group;list.append(heading,document.createElement('dd'));
  for(const [label,keys] of items){const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');keys.forEach((k,i)=>{if(i)dd.append(Object.assign(document.createElement('span'),{className:'ds-key-sep',textContent:k.length===1&&keys[0].length===1?'':'/'}));dd.append(Object.assign(document.createElement('kbd'),{textContent:k}));});list.append(dt,dd);}
 }
 const note=[...dialog.querySelectorAll('p')].find(p=>/Windows|Mac|while typing/.test(p.textContent));
 if(note)note.textContent='Single keys, the same on Mac and Windows. They pause while you type in a field.';
 $('keyboardHelp')?.querySelector('kbd')&&($('keyboardHelp').querySelector('kbd').textContent='?');
 for(const [key,id] of [['1','navFiles'],['2','navScope'],['3','navPipeline'],['4','navResults'],['P','navProjects'],['H','navHistory'],['K','navContainers'],['T','navProfiles'],['D','navDocs'],['R','recompareFab'],['B','sidebarToggle']])$(id)?.setAttribute('aria-keyshortcuts',key);
 const fabKey=$('recompareFab')?.querySelector('.fab-key');if(fabKey)fabKey.textContent='R';
}

// Sidebar: Projects gets a dropdown listing every project (loaded when opened). Choosing one opens it
// in Projects; with no projects the list says so. The Projects row itself still navigates as before.
{
 const row=document.createElement('div');row.className='ds-side-row';$('navProjects').before(row);row.append($('navProjects'));
 const toggle=document.createElement('button');toggle.type='button';toggle.className='ds-side-expander';toggle.setAttribute('aria-label','Show projects');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','projectsSideMenu');toggle.innerHTML=lucide('chevron-down');
 row.append(toggle);
 const menu=document.createElement('div');menu.id='projectsSideMenu';menu.className='ds-side-submenu';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Projects');menu.hidden=true;row.after(menu);
 const inner=document.createElement('div');inner.className='ds-menu-inner';menu.append(inner);
 // Foot of the dropdown: start a project, or open the full list.
 function footer(){
  const foot=document.createElement('div');foot.className='sb-menu-foot';
  const create=document.createElement('button');create.type='button';create.className='sb-foot-new';create.append(lucideNode('plus'),document.createTextNode('New project'));
  create.addEventListener('click',async()=>{close();try{await goView('projectsPanel');createProjectDrawer();}catch(error){showError(error);}});
  const all=document.createElement('button');all.type='button';all.className='sb-foot-all';all.textContent='All projects';
  all.addEventListener('click',()=>{close();$('navProjects').click();});
  foot.append(create,all);return foot;
 }
 async function fill(){
  inner.replaceChildren(Object.assign(document.createElement('p'),{className:'ds-side-empty',textContent:'Loading projects…'}));
  let projects=[];try{projects=(await api('/api/projects')).projects||[];}catch(error){inner.replaceChildren(Object.assign(document.createElement('p'),{className:'ds-side-empty',textContent:'Projects could not be loaded.'}));return;}
  if(!projects.length){inner.replaceChildren(Object.assign(document.createElement('p'),{className:'ds-side-empty',textContent:'No projects yet'}),footer());return;}
  // Subprojects sit under their parent, never as projects of their own. A parent shows how many are signed off.
  const byId=new Map(projects.map(project=>[project.id,project]));
  const entry=(project,child)=>{
   const item=document.createElement('button');item.type='button';item.setAttribute('role','menuitem');item.className='ds-side-subitem'+(child?' is-child':'');
   const subs=project.subprojects||[],done=subs.filter(sub=>sub.status==='signed_off').length;
   const name=Object.assign(document.createElement('span'),{textContent:project.name}),count=Object.assign(document.createElement('small'),{textContent:subs.length?`${done}/${subs.length}`:String(project.comparisons??0)});
   // Every project shows its status dot (subprojects get theirs where they are listed).
   if(!child)item.append(Object.assign(document.createElement('i'),{className:'ds-side-dot is-'+project.status,title:project.status_label||''}));
   item.title=subs.length?`${project.name} · ${done} of ${subs.length} subprojects signed off`:`${project.name} · ${project.comparisons??0} comparisons`;
   item.append(name,count);
   item.onclick=async()=>{close();try{await goView('projectsPanel');await selectProject(project.id);}catch(error){showError(error);}};
   return item;
  };
  // A parent's subprojects fold away under it: the name opens the parent, the chevron slides its list open.
  // Every group starts closed.
  const items=[];
  for(const project of projects.filter(project=>!project.parent_id)){
   const subs=(project.subprojects||[]).filter(sub=>byId.has(sub.id));
   if(!subs.length){items.push(entry(project,false));continue;}
   const group=document.createElement('div');group.className='ds-side-group';
   const head=document.createElement('div');head.className='ds-side-group-row';
   const caret=document.createElement('button');caret.type='button';caret.className='ds-side-caret';caret.append(lucideNode('chevron-down'));
   const list=document.createElement('div');list.className='ds-side-children';list.id='sideGroup'+project.id;
   const listInner=document.createElement('div');listInner.className='ds-side-children-inner';list.append(listInner);
   for(const sub of subs){const item=entry(byId.get(sub.id),true);item.prepend(Object.assign(document.createElement('i'),{className:'ds-side-dot is-'+sub.status,title:sub.status_label}));listInner.append(item);}
   caret.setAttribute('aria-controls',list.id);
   const set=open=>{group.classList.toggle('is-open',open);caret.setAttribute('aria-expanded',String(open));caret.setAttribute('aria-label',`${open?'Hide':'Show'} ${project.name}’s subprojects`);
    list.inert=!open;};
   set(false);
   caret.addEventListener('click',event=>{event.stopPropagation();set(!group.classList.contains('is-open'));});
   head.append(entry(project,false),caret);group.append(head,list);items.push(group);
  }
  inner.replaceChildren(...items,footer());
 }
 let closeTimer=null;
 function close(){
  toggle.setAttribute('aria-expanded','false');row.classList.remove('is-open');
  if(menu.hidden||menu.classList.contains('is-closing'))return;
  if(document.body.classList.contains('sidebar-collapsed')||calmMotion()){menu.hidden=true;return;}
  menu.classList.add('is-closing');
  const finish=()=>{clearTimeout(closeTimer);if(menu.classList.contains('is-closing')){menu.classList.remove('is-closing');menu.hidden=true;}};
  menu.addEventListener('animationend',event=>{if(event.target===menu)finish();},{once:true});closeTimer=setTimeout(finish,650);
 }
 toggle.addEventListener('click',event=>{
  event.stopPropagation();
  if(document.body.classList.contains('sidebar-collapsed')){$('navProjects').click();return;}
  if(menu.classList.contains('is-closing')){clearTimeout(closeTimer);menu.classList.remove('is-closing');toggle.setAttribute('aria-expanded','true');row.classList.add('is-open');return;}
  if(!menu.hidden){close();return;}
  menu.hidden=false;toggle.setAttribute('aria-expanded','true');row.classList.add('is-open');fill();
 });
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){close();toggle.focus();}});
 new MutationObserver(()=>{if(document.body.classList.contains('sidebar-collapsed'))close();}).observe(document.body,{attributes:true,attributeFilter:['class']});
}

// Library pages: Ignore key containers and Profile templates. A creation card sits beside a searchable
// library of cards. The original inputs and buttons stay the source of truth; cards drive them.
{
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const libraryHeader=(title,subtitle,searchLabel)=>{const head=el('div','ds-lib-head');const copy=el('div');copy.append(el('h3','',title),el('p','',subtitle));const search=el('label','ds-lib-search');search.innerHTML=lucide('search');const input=el('input');input.type='search';input.placeholder=searchLabel;input.setAttribute('aria-label',searchLabel);search.append(input);const count=el('span','ds-badge');head.append(copy,search,count);return {head,input,count};};
 const empty=(icon,title,text)=>{const box=el('div','ds-lib-empty');box.innerHTML=lucide(icon);box.append(el('strong','',title),el('span','',text));return box;};

 // ── Ignore key containers ──
 const cPanel=$('containersPanel');cPanel.classList.add('ds','ds-library');
 cPanel.querySelector(':scope>.eyebrow')?.remove();cPanel.querySelector(':scope>h2')?.remove();
 const grid=cPanel.querySelector('.enterprise-container-grid'),[form,library]=grid.children;
 form.classList.add('ds-lib-form');library.classList.add('ds-lib-list');
 const formHead=el('div','ds-lib-form-head');formHead.innerHTML=`<span class="ds-lib-form-icon">${lucide('package-x')}</span>`;const fh=el('div');fh.append(el('h3','','New container'),el('p','','Group keys to exclude, with a reason that appears in reports.'));formHead.append(fh);form.prepend(formHead);
 const addHint=(id,text)=>{const field=$(id);const hint=el('small','ds-field-hint',text);(field.closest('label')||field).after(hint);return hint;};
 // How to write the keys sits behind an info icon beside the label; under the field only the key count shows.
 const parsed=addHint('containerValues','');parsed.classList.add('ds-parse-count');parsed.setAttribute('role','status');
 {
  const label=cPanel.querySelector('label[for=containerValues]'),row=el('div','ds-info-row');
  const line=(text,example)=>{const p=el('p','',text);p.append(el('code','',example));return p;};
  label.before(row);row.append(label);
  addInfo(row,'containerValuesTip','How to enter key values',[line('Separate keys with commas:','001, 002, 003'),line('For keys made of several columns, use JSON:','[["001","A"],["002","B"]]')]);
 }
 const countKeys=()=>{const text=$('containerValues').value.trim();let n=0;if(text){if(text.startsWith('[')){try{n=new Set(JSON.parse(text).map(key=>JSON.stringify(key))).size;}catch(e){n=-1;}}else n=new Set(text.split(',').map(v=>v.trim()).filter(Boolean)).size;}parsed.textContent=n<0?'Check the JSON format':n?`${n} key${n===1?'':'s'} detected`:'';parsed.classList.toggle('is-error',n<0);};
 $('containerValues').addEventListener('input',countKeys);
 $('saveContainer').prepend(lucideNode('plus'));
 cPanel.querySelector('.enterprise-guidance')?.remove();
 // The key-column count follows the values: JSON tuples give their length, plain values mean one key column.
 $('containerWidth').closest('label').hidden=true;
 $('saveContainer').addEventListener('click',()=>{const text=$('containerValues').value.trim();let width=1;if(text.startsWith('[')){try{const first=JSON.parse(text)[0];if(Array.isArray(first))width=first.length;}catch(error){}}$('containerWidth').value=String(width);},{capture:true});
 library.querySelector('h3')?.remove();
 const cHead=libraryHeader('Saved containers','Select these in Keys & scope to exclude their keys from a comparison.','Find a container');library.prepend(cHead.head);
 function paintContainers(){
  const list=$('containerLibrary'),q=cHead.input.value.trim().toLowerCase();
  const cards=[...list.querySelectorAll('.container-card')];cHead.count.textContent=`${cards.length} saved`;
  list.querySelector('.ds-lib-empty')?.remove();
  if(!cards.length){list.replaceChildren(empty('package-x','No containers yet','Create one on the left. It will be available to every comparison in this workspace.'));return;}
  let shown=0;
  for(const card of cards){
   if(!card.dataset.ds){card.dataset.ds='1';const item=keyContainers.find(c=>c.name===card.querySelector('h4')?.textContent);
    const top=el('div','ds-card-top');top.innerHTML=`<span class="ds-card-icon">${lucide('package-x')}</span>`;top.append(card.querySelector('h4'));
    if(item){const n=String(item.values||'').trim().startsWith('[')?(()=>{try{return JSON.parse(item.values).length;}catch(e){return null;}})():String(item.values||'').split(',').filter(v=>v.trim()).length;const meta=el('div','ds-card-meta');meta.append(el('span','ds-badge',n===null?'Keys':`${n} key${n===1?'':'s'}`));if(item.key_width>1)meta.append(el('span','ds-badge',`${item.key_width}-column keys`));top.append(meta);}
    card.prepend(top);const summary=card.querySelector('summary');if(summary)summary.textContent='View keys';}
   const match=!q||card.textContent.toLowerCase().includes(q);card.hidden=!match;if(match)shown++;
  }
  if(!shown)list.append(empty('search','No matching containers','Try a shorter search.'));
 }
 // Repaint when app.js rebuilds the list; the observer pauses while painting so it never re-triggers itself.
 const libraryObserver=new MutationObserver(()=>paintContainersSafely());
 function paintContainersSafely(){libraryObserver.disconnect();try{paintContainers();}finally{libraryObserver.observe($('containerLibrary'),{childList:true});}}
 cHead.input.addEventListener('input',paintContainersSafely);paintContainersSafely();

 // ── Profile templates ──
 const pPanel=$('profilesPanel');pPanel.classList.add('ds','ds-library');
 pPanel.querySelector(':scope>h2')?.remove();pPanel.querySelector(':scope>p')?.remove();
 const controls=$('profileControls'),legacy=controls.querySelector('.feature-box');legacy.hidden=true;
 const layout=el('div','enterprise-container-grid ds-lib-grid');controls.append(layout);
 const saveCard=el('section','ds-lib-form');
 const sHead=el('div','ds-lib-form-head');sHead.innerHTML=`<span class="ds-lib-form-icon">${lucide('layout-template')}</span>`;const sh=el('div');sh.append(el('h3','','Save as template'),el('p','','Store the current comparison’s headers, keys, scope and rules for reuse.'));sHead.append(sh);
 // Hold references: $() only finds elements attached to the document, and these move before the layout is attached.
 const nameInput=$('profileName'),saveButton=$('saveProfile'),statusLine=$('profileStatus');
 const nameLabel=el('label','','Template name');nameLabel.append(nameInput);nameInput.placeholder='e.g. Monthly bureau refresh';
 const saveNote=el('small','ds-field-hint');
 saveCard.append(sHead,nameLabel,saveNote,saveButton,statusLine);
 saveButton.className='primary';saveButton.textContent='Save template';saveButton.prepend(lucideNode('plus'));
 const libraryCard=el('section','ds-lib-list');const pHead=libraryHeader('Template library','Apply a template to the comparison you are configuring, or pick one on the Files & headers step.','Find a template');
 const cards=el('div','ds-template-grid');libraryCard.append(pHead.head,cards);layout.append(saveCard,libraryCard);
 let profiles=[];
 const syncSaveNote=()=>{const can=!!job&&['ready','complete'].includes(job.state);saveNote.textContent=can?`From: ${job.files?.left?.name||'current comparison'}`:'Load files and configure a comparison first, then save it here.';};
 function paintProfiles(){
  syncSaveNote();const q=pHead.input.value.trim().toLowerCase(),canApply=job?.state==='ready';
  pHead.count.textContent=`${profiles.length} saved`;cards.replaceChildren();
  if(!profiles.length){cards.append(empty('layout-template','No templates yet','Configure a comparison, then save it here to reuse its setup.'));return;}
  const shown=profiles.filter(p=>!q||p.name.toLowerCase().includes(q));
  if(!shown.length){cards.append(empty('search','No matching templates','Try a shorter search.'));return;}
  for(const profile of shown){
   const c=profile.config||{},card=el('article','ds-template-card');
   const top=el('div','ds-card-top');top.innerHTML=`<span class="ds-card-icon">${lucide('layout-template')}</span>`;top.append(el('h4','',profile.name));
   const facts=el('dl','ds-template-facts');
   const fact=(label,value)=>{facts.append(el('dt','',label),el('dd','',value));};
   fact('Keys',(c.keys||[]).join(', ')||'—');
   fact('Ignored columns',String((c.ignore_columns||[]).length));
   fact('Rules · overrides',`${(c.comparison_rules||[]).length} · ${(c.value_overrides||[]).length}`);
   const actions=el('div','ds-template-actions');
   const apply=el('button','primary','Apply');apply.type='button';apply.disabled=!canApply;apply.title=canApply?'Apply to the current comparison':'Load files first, then apply';
   apply.onclick=()=>{$('profileSelect').value=profile.id;$('profileSelect').dispatchEvent(new Event('change',{bubbles:true}));$('applyProfile').disabled=false;$('applyProfile').click();};
   const del=el('button','subtle');del.type='button';del.setAttribute('aria-label',`Delete ${profile.name}`);del.title='Delete template';del.append(lucideNode('trash-2'));
   del.onclick=()=>{$('profileSelect').value=profile.id;$('deleteProfile').click();};
   actions.append(apply,del);card.append(top,facts,actions);cards.append(card);
  }
 }
 pHead.input.addEventListener('input',paintProfiles);
 const previousLoad=loadProfiles;loadProfiles=async function(){await previousLoad();try{profiles=(await api('/api/profiles')).profiles||[];}catch(error){profiles=[];}paintProfiles();};
 api('/api/profiles').then(result=>{profiles=result.profiles||[];paintProfiles();}).catch(()=>paintProfiles());
}

// Keys & scope (phase 2): one title with a live summary of the match, three cards sized to the window whose
// lists scroll inside, numbered key order, container chips and a manual-key count. Every control keeps its
// id and handler; this only adds presentation and reads app.js state.
{
 const scopePanel=$('keysPanel');scopePanel.classList.add('ds','ds-scope');
 const titleBlock=scopePanel.querySelector('.section-title>div');titleBlock.replaceChildren();
 const summary=document.createElement('div');summary.className='ds-scope-summary';summary.setAttribute('aria-live','polite');titleBlock.append(summary);
 $('columnCount').hidden=true;
 const cards=[...scopePanel.querySelectorAll('.scope-grid>.scope-card')];
 const [keyCard,ignoreCard,excludeCard]=cards;
 const hints=['Rows are matched on these columns, in this order.','Left out of the value comparison.','Rows with these key values are skipped in both files.'];
 const titles=['Match keys','Ignore columns','Exclude keys'];
 cards.forEach((card,index)=>{
  const heading=card.querySelector('.scope-card-heading');heading.querySelector('.scope-card-index')?.remove();
  const h3=heading.querySelector('h3');h3.textContent=titles[index];
  const hint=document.createElement('p');hint.className='ds-card-hint';hint.textContent=hints[index];h3.after(hint);
  card.querySelector('.tu-scroll-rail')?.remove();
 });
 $('createContainerFromScope').innerHTML=lucide('plus')+'<span>New container</span>';
 // Chips for chosen containers and a count of manual keys.
 const chips=document.createElement('div');chips.className='ds-chip-row';excludeCard.querySelector('.ignore-key-section').append(chips);
 const manualCount=document.createElement('small');manualCount.className='ds-field-hint';$('ignoreKeys').after(manualCount);
 $('ignoreKeys').closest('label')?.firstChild&&($('ignoreKeys').closest('label').firstChild.textContent='Manual keys ');
 const countManual=()=>{const text=$('ignoreKeys').value.trim();if(!text)return 0;if(text.startsWith('['))try{return JSON.parse(text).length;}catch(error){return -1;}return text.split(',').map(v=>v.trim()).filter(Boolean).length;};
 function chip(text,kind){const node=document.createElement('span');node.className='ds-chip'+(kind?' is-'+kind:'');node.textContent=text;return node;}
 function syncScope(){
  if(typeof job==='undefined'||!job?.columns)return;
  const keys=[...selected],ignored=[...ignoredColumns],chosen=keyContainers.filter(item=>selectedContainers.has(item.id)),manual=countManual();
  // Numbered order on selected keys (composite keys match in this order).
  for(const label of $('keyList').querySelectorAll('.key-option')){const name=label.querySelector('span')?.textContent,position=keys.indexOf(name);label.classList.toggle('is-selected',position>=0);if(position>=0)label.dataset.order=String(position+1);else delete label.dataset.order;}
  for(const label of $('ignoreColumnList').querySelectorAll('.key-option')){const input=label.querySelector('input'),span=label.querySelector('span');label.classList.toggle('is-selected',!!input?.checked);const isKey=/ \(key\)$/.test(span?.textContent||'');label.classList.toggle('is-key',isKey);if(isKey&&!label.querySelector('.ds-key-tag')){span.textContent=span.textContent.replace(/ \(key\)$/,'');label.append(Object.assign(document.createElement('em'),{className:'ds-key-tag',textContent:'key'}));}}
  for(const label of $('keyList').querySelectorAll('.key-option')){const input=label.querySelector('input');label.classList.toggle('is-locked',!!input?.disabled&&!input.checked&&ignoredColumns.has(label.querySelector('span')?.textContent));}
  summary.replaceChildren();
  const block=(label,content)=>{const item=document.createElement('div');item.className='ds-summary-item';item.append(Object.assign(document.createElement('span'),{className:'ds-summary-label',textContent:label}),content);summary.append(item);};
  const keyLine=document.createElement('span');keyLine.className='ds-summary-value';
  if(keys.length)keys.forEach((key,i)=>{if(i)keyLine.append(Object.assign(document.createElement('span'),{className:'ds-summary-plus',textContent:'+'}));keyLine.append(chip(key,'key'));});
  else keyLine.append(Object.assign(document.createElement('span'),{className:'ds-summary-empty',textContent:'Choose at least one key'}));
  block('Match on',keyLine);
  block('Ignored',Object.assign(document.createElement('strong'),{textContent:`${ignored.length} column${ignored.length===1?'':'s'}`}));
  const excluded=chosen.length+(manual>0?1:0);
  block('Excluded keys',Object.assign(document.createElement('strong'),{textContent:excluded?`${chosen.length} container${chosen.length===1?'':'s'}${manual>0?` + ${manual} manual`:''}`:'None'}));
  block('Compared',Object.assign(document.createElement('strong'),{textContent:`${Math.max(0,job.columns.length-keys.length-ignored.length)} of ${job.columns.length} columns`}));
  chips.replaceChildren(...chosen.map(item=>chip(item.name,'container')));
  manualCount.textContent=manual<0?'Check the JSON format for composite keys.':manual?`${manual} key${manual===1?'':'s'} entered`:'Comma-separated values, or JSON tuples for composite keys.';
  manualCount.classList.toggle('is-error',manual<0);
 }
 // Coalesce bursts of changes into one update after the current task (no animation-frame dependency).
 let scopeQueued=false;const schedule=()=>{if(scopeQueued)return;scopeQueued=true;setTimeout(()=>{scopeQueued=false;syncScope();},0);};
 for(const name of ['renderKeys','renderIgnoredColumns','renderSelected','loadContainers']){const original=window[name];if(typeof original!=='function')continue;window[name]=function(...args){const result=original.apply(this,args);if(result&&typeof result.then==='function')result.then(schedule);else schedule();return result;};}
 scopePanel.addEventListener('change',schedule);scopePanel.addEventListener('input',schedule);
 new MutationObserver(schedule).observe($('containerChoices'),{subtree:true,attributes:true,attributeFilter:['checked']});
 // Preview opens between the summary and the cards (the earlier panel() hook appends it at the end).
 const placePreview=()=>{const preview=scopePanel.querySelector('.inline-preview');if(preview)scopePanel.querySelector('.scope-grid').before(preview);};
 const previousPanel=window.panel;
 window.panel=function(name){const result=previousPanel.apply(this,arguments);if(name==='keysPanel'){placePreview();schedule();}return result;};
 placePreview();schedule();
}

// Comparison rules drawer: design-system presentation, icon close button and numbered build steps.
{
 const drawer=$('comparisonRulesDrawer');drawer.classList.add('ds','ds-drawer');
 drawer.querySelector('.drawer-heading .eyebrow')?.remove();
 const title=$('comparisonRulesTitle'),sub=document.createElement('p');sub.className='ds-drawer-sub';sub.textContent='Normalise values before they are compared. Keys and ignored columns are excluded.';title.after(sub);
 const close=$('closeComparisonRules');close.className='ds-icon-btn';close.setAttribute('aria-label','Close comparison rules');close.innerHTML=lucide('x');
 drawer.querySelector('.comparison-rules-body>p.muted')?.remove();
 const builder=drawer.querySelector('.comparison-rule-builder');
 const step=(n,text)=>{const h=document.createElement('div');h.className='ds-step-head';h.innerHTML=`<span>${n}</span><strong></strong>`;h.querySelector('strong').textContent=text;return h;};
 builder.prepend(step(1,'Choose columns'));
 const second=step(2,'Choose how values are normalised');builder.querySelector('.rule-options')?.before(second);
 builder.querySelector('.compact-help')?.remove();
 addInfo(second,'ruleCombineTip','How rules combine',['Trim and case rules run before number or date rules.','New rules are added to the ones a column already has. A new tolerance or date format replaces the old one.','A column can have number rules or date rules, not both.'].map(text=>Object.assign(document.createElement('p'),{textContent:text})));
 $('addValueRule').className='primary';$('addValueRule').prepend(lucideNode('plus'));
}

// Delimited text files: each header card shows the delimiter, encoding and header row used for that file,
// detected or chosen, and can change them before the comparison starts. Header-less extracts can take the
// other file's column names in one step.
{
 const delimiterNames={',':'Comma (,)','|':'Pipe (|)','\t':'Tab',';':'Semicolon (;)','\x01':'Ctrl-A (\\x01)','\x1f':'Unit separator','~':'Tilde (~)','^':'Caret (^)'};
 const encodingNames={'utf-8-sig':'UTF-8','utf-16':'UTF-16','cp1252':'Windows-1252'};
 const fileFormat=side=>job?.files?.[side]?.format||(/\.parquet$/i.test(job?.files?.[side]?.name||'')?'parquet':/\.xls[xm]$/i.test(job?.files?.[side]?.name||'')?'excel':'csv');
 function dialectEditor(side){
  const form=document.createElement('form');form.className='ds-dialect-editor';form.hidden=true;
  const option=(value,label)=>Object.assign(document.createElement('option'),{value,textContent:label});
  const field=(label,select)=>{const wrap=document.createElement('label');wrap.append(label,select);return wrap;};
  const delimiter=document.createElement('select');delimiter.append(...Object.entries(delimiterNames).map(([value,label])=>option(value,label)),option('custom','Custom…'),option('fixed','Fixed width…'));
  const encoding=document.createElement('select');encoding.append(...Object.entries(encodingNames).map(([value,label])=>option(value,label)));
  const header=document.createElement('select');header.append(option('yes','Header'),option('no','Data'));
  const custom=Object.assign(document.createElement('input'),{maxLength:1,autocomplete:'off',spellcheck:false,placeholder:'^',className:'ds-dialect-custom'});custom.setAttribute('aria-label','Custom delimiter character');
  const actions=document.createElement('div');actions.className='ds-dialect-actions';
  const cancel=Object.assign(document.createElement('button'),{type:'button',className:'subtle',textContent:'Cancel'});
  const apply=Object.assign(document.createElement('button'),{type:'submit',className:'primary',textContent:'Apply'});
  const status=document.createElement('p');status.className='ds-dialect-status';status.setAttribute('role','status');
  actions.append(status,cancel,apply);
  const delimiterField=field('Delimiter',delimiter);delimiterField.append(custom);
  // Fixed width: a layout from column positions or a COBOL copybook; the file is converted once on Apply.
  const fixedBox=document.createElement('div');fixedBox.className='ds-fixed';fixedBox.hidden=true;
  fixedBox.innerHTML='<label><span>Layout</span><select class="ds-fixed-format"><option value="positions">Column positions</option><option value="copybook">COBOL copybook</option></select></label><label><span>Encoding</span><select class="ds-fixed-encoding"><option value="utf-8">UTF-8</option><option value="cp1252">Windows-1252</option><option value="latin-1">Latin-1</option><option value="cp037">EBCDIC (cp037)</option></select></label><label><span>Record length</span><input class="ds-fixed-length" type="number" min="0" value="0" inputmode="numeric" title="0 means one record per line"></label><label class="ds-fixed-wide"><span class="ds-fixed-hint"></span><textarea class="ds-fixed-layout" rows="4" spellcheck="false"></textarea></label><label class="ds-fixed-check"><input type="checkbox" class="ds-fixed-trim" checked><span>Trim padding spaces</span></label>';
  const fixedFormat=fixedBox.querySelector('.ds-fixed-format'),fixedLayout=fixedBox.querySelector('.ds-fixed-layout');
  const syncFixedFormat=()=>{const copybook=fixedFormat.value==='copybook';fixedBox.querySelector('.ds-fixed-hint').textContent=copybook?'Paste the copybook (DISPLAY fields; FILLER is skipped)':'One field per line: name,start,length (start at 1)';fixedLayout.placeholder=copybook?'01  ACCOUNT-RECORD.\n    05  ACCT-ID    PIC X(10).\n    05  BALANCE    PIC S9(9)V99.':'account_id,1,10\nname,11,30\nbalance,41,12';};
  fixedFormat.addEventListener('change',syncFixedFormat);syncFixedFormat();
  const encodingField=field('Encoding',encoding),headerField=field('First row',header);
  form.append(delimiterField,encodingField,headerField,fixedBox,actions);
  const syncCustom=()=>{custom.hidden=delimiter.value!=='custom';const fixed=delimiter.value==='fixed';fixedBox.hidden=!fixed;encodingField.hidden=headerField.hidden=fixed;form.classList.toggle('is-fixed',fixed);};
  delimiter.addEventListener('change',()=>{syncCustom();if(!custom.hidden)custom.focus();});
  form.load=chosen=>{
   const known=chosen.delimiter in delimiterNames;delimiter.value=chosen.fixed?'fixed':known?chosen.delimiter:'custom';custom.value=known?'':chosen.delimiter;
   if(chosen.fixed){fixedFormat.value=chosen.fixed.format;fixedLayout.value=chosen.fixed.layout||'';fixedBox.querySelector('.ds-fixed-encoding').value=chosen.fixed.encoding;fixedBox.querySelector('.ds-fixed-length').value=chosen.fixed.record_length||0;fixedBox.querySelector('.ds-fixed-trim').checked=chosen.fixed.trim!==false;for(const select of fixedBox.querySelectorAll('select'))select.dispatchEvent(new Event('change'));}
   encoding.value=chosen.encoding in encodingNames?chosen.encoding:'utf-8-sig';header.value=chosen.header===false?'no':'yes';status.textContent='';syncCustom();
   for(const select of [delimiter,encoding,header])select.dispatchEvent(new Event('change'));
  };
  cancel.addEventListener('click',()=>setDialectEditing(side,false));
  form.addEventListener('keydown',event=>{if(event.key==='Escape'&&!openSelectWidget){event.preventDefault();setDialectEditing(side,false);}});
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(delimiter.value==='fixed'){
    if(!fixedLayout.value.trim()){status.textContent='Paste the layout first.';fixedLayout.focus();return;}
    apply.disabled=true;status.textContent='Converting…';status.classList.remove('is-error');
    try{
     job=await api(endpoint('/fixed-width'),{side,format:fixedFormat.value,layout:fixedLayout.value,encoding:fixedBox.querySelector('.ds-fixed-encoding').value,record_length:Number(fixedBox.querySelector('.ds-fixed-length').value)||0,trim:fixedBox.querySelector('.ds-fixed-trim').checked});
     // The conversion runs in the background; follow it here until the file is ready.
     while(job.state==='preparing'){status.textContent=job.preparation_message||'Converting…';await new Promise(resolve=>setTimeout(resolve,700));job=await api(endpoint());}
     if(job.fixed_width_error?.side===side)throw Error(job.fixed_width_error.message);
     headerDraftJob=null;hydratedId=null;$('headerChangesTable').dataset.job='';
     setDialectEditing(side,false);hydrate();renderHeaders();syncNavigation();
     if(typeof notify==='function')notify('success','Fixed-width file converted',job.preparation_message||'');
    }catch(error){status.textContent=error.message;status.classList.add('is-error');}
    finally{apply.disabled=false;}
    return;
   }
   const value=delimiter.value==='custom'?custom.value:delimiter.value;
   if([...value].length!==1||['\r','\n','\0','"'].includes(value)){status.textContent='Enter one delimiter character. Line breaks, null and double quotes are not supported.';custom.focus();return;}
   apply.disabled=true;status.textContent='Reading column names…';status.classList.remove('is-error');
   const other=side==='left'?'right':'left',kept=headerDirty&&headerDraftJob===job.id?headerDraft[other]:null;
   try{
    job=await api(endpoint('/dialect'),{side,delimiter:value,encoding:encoding.value,header:header.value==='yes'});
    headerDraftJob=null;hydratedId=null;$('headerChangesTable').dataset.job='';
    setDialectEditing(side,false);hydrate();renderHeaders();
    // Unsaved renames on the other file survive a dialect change on this one.
    if(kept&&kept.length===headerDraft[other].length){headerDraft[other]=kept;headerDirty=true;renderHeaders();}
    syncNavigation();
   }catch(error){status.textContent=error.message;status.classList.add('is-error');}
   finally{apply.disabled=false;}
  });
  form.openFixed=()=>{delimiter.value='fixed';delimiter.dispatchEvent(new Event('change'));fixedLayout.focus();};
  return form;
 }
 const parts={};
 for(const side of ['left','right']){
  const section=$(side==='left'?'headerLeftList':'headerRightList').closest('section');
  const strip=document.createElement('div');strip.className='ds-dialect';
  strip.innerHTML=`<span class="ds-dialect-icon">${lucide('file-text')}</span><span class="ds-dialect-summary"></span><span class="ds-dialect-badge">${lucide('sparkle')}Detected</span><button type="button" class="ds-dialect-change">${lucide('pencil')}<span>Change</span></button>`;
  const hint=document.createElement('div');hint.className='ds-dialect-hint';hint.hidden=true;
  hint.innerHTML=`${lucide('info')}<span class="ds-dialect-hint-text"></span><button type="button" class="ds-dialect-borrow"></button>`;
  const editor=dialectEditor(side);
  section.querySelector('h3').after(strip,editor,hint);
  for(const select of editor.querySelectorAll('select'))enhanceSelect(select);
  strip.querySelector('.ds-dialect-change').addEventListener('click',()=>setDialectEditing(side,editor.hidden));
  hint.querySelector('.ds-dialect-borrow').addEventListener('click',()=>{
   if(hint.dataset.mode==='fixed'){setDialectEditing(side,true);editor.openFixed();return;}
   const other=side==='left'?'right':'left';headerDraft[side]=[...headerDraft[other]];headerDirty=true;headerPage=0;renderHeaders();
  });
  parts[side]={section,strip,hint,editor};
 }
 function setDialectEditing(side,open){
  const {section,strip,editor}=parts[side];
  if(open)editor.load(job.dialects?.[side]||{delimiter:job.delimiter,encoding:job.encoding,header:true});
  editor.hidden=!open;section.classList.toggle('is-editing-dialect',open);
  strip.querySelector('.ds-dialect-change').setAttribute('aria-expanded',String(open));
  if(open)editor.querySelector('.tu-select-trigger')?.focus();else strip.querySelector('.ds-dialect-change').focus({preventScroll:true});
 }
 function renderDialects(){
  if(!job?.files)return;
  for(const side of ['left','right']){
   const {strip,hint,editor}=parts[side],format=fileFormat(side),chosen=job.dialects?.[side],text=format==='csv'&&chosen;
   const other=side==='left'?'right':'left',otherNumber=side==='left'?2:1;
   strip.querySelector('.ds-dialect-summary').textContent=format==='excel'?`Excel worksheet · ${job.files[side].sheet||''}`:format==='parquet'?'Parquet · typed columns':
    chosen?.fixed?`Fixed width · ${number(chosen.fixed.fields)} fields · ${number(chosen.fixed.records)} records · ${({'utf-8':'UTF-8',cp1252:'Windows-1252','latin-1':'Latin-1',cp037:'EBCDIC'})[chosen.fixed.encoding]||chosen.fixed.encoding}`:
    chosen?`${delimiterNames[chosen.delimiter]||`Custom (${chosen.delimiter})`} · ${encodingNames[chosen.encoding]||chosen.encoding} · ${chosen.header===false?'No header row':'Header row'}`:'Delimited text';
   strip.querySelector('.ds-dialect-badge').hidden=!(text&&chosen.detected?.length);
   strip.querySelector('.ds-dialect-badge').title=text&&chosen.detected?.length?'Detected from the first 1 MB: '+chosen.detected.join(', '):'';
   strip.querySelector('.ds-dialect-change').hidden=!text||job.state!=='ready';
   if(!text||job.state!=='ready')editor.hidden=true;
   const headerless=text&&chosen.header===false&&!chosen.fixed,sameWidth=headerDraft?.[side]?.length===headerDraft?.[other]?.length;
   const borrowed=headerless&&sameWidth&&headerDraft[side].every((name,index)=>name===headerDraft[other][index]);
   // A .dat or .txt file read as a single column is probably fixed width.
   const singleColumn=text&&!chosen.fixed&&/\.(dat|txt)$/i.test(job.files[side].name)&&(job.source_headers?.[side]?.length===1);
   hint.dataset.mode=singleColumn?'fixed':'borrow';
   hint.hidden=!(singleColumn||(headerless&&!borrowed));
   hint.querySelector('.ds-dialect-hint-text').textContent=!(singleColumn||headerless)?'':singleColumn?'Read as a single column. If this is a fixed-width file, define its layout.':sameWidth?'No header row, so columns are numbered.':`No header row, so columns are numbered. Rename them to match File ${otherNumber}.`;
   const borrow=hint.querySelector('.ds-dialect-borrow');borrow.hidden=job.state!=='ready'||(!singleColumn&&!sameWidth);borrow.textContent=singleColumn?'Define layout':`Use File ${otherNumber} names`;
  }
 }
 const renderHeadersWithoutDialects=renderHeaders;
 renderHeaders=function(){renderHeadersWithoutDialects();renderDialects();};
 if(job)renderDialects();
}

// Column headers fill the window on desktop sizes: the header cards, and the preview when it is open,
// share exactly the height left below everything else, so the page itself does not scroll.
{
 const panel=$('headersPanel'),editors=panel.querySelector('.header-editors'),main=$('mainWorkspace');
 const narrow=matchMedia('(max-width:800px)');
 let frame=0;
 function fitHeaderCards(){
  frame=0;
  if(panel.hidden||!editors.offsetParent)return;
  const preview=panel.querySelector('.inline-preview');
  if(narrow.matches){
   // Stacked cards: remember their height with the preview closed; when it opens each card halves
   // and the preview takes exactly the height they gave up.
   panel.style.removeProperty('--ds-headers-space');
   if(!preview?.classList.contains('is-open'))panel.style.setProperty('--ds-headers-stacked',Math.round(editors.getBoundingClientRect().height)+'px');
   return;
  }
  // The main area has a minimum height, so the content bottom is its last in-flow child plus spacing.
  const below=child=>{const style=getComputedStyle(child);return style.display==='none'||style.position==='fixed'||style.position==='absolute'?0:child.getBoundingClientRect().bottom+parseFloat(style.marginBottom);};
  const contentBottom=Math.max(...[...main.children].map(below))+parseFloat(getComputedStyle(main).paddingBottom);
  const flexible=editors.getBoundingClientRect().height+(preview?.getBoundingClientRect().height||0);
  const space=Math.round(Math.min(720,Math.max(260,innerHeight-(contentBottom+scrollY-flexible))));
  panel.style.setProperty('--ds-headers-space',space+'px');
 }
 // A timer rather than an animation frame: it also runs in background tabs, after layout settles.
 const schedule=()=>{if(!frame)frame=setTimeout(fitHeaderCards,16);};
 addEventListener('resize',schedule);narrow.addEventListener?.('change',schedule);
 // Re-measure when anything above or below the cards changes height (status banners, the source bar).
 const observer=new ResizeObserver(schedule);
 for(const element of [main,$('uploadPanel'),panel.querySelector('.section-title'),$('headerLayoutStatus'),panel.querySelector('.list-navigation')])if(element)observer.observe(element);
 const renderHeadersBeforeFit=renderHeaders;renderHeaders=function(){renderHeadersBeforeFit();schedule();};
 schedule();
}

// Comparison rules drawer, two panes: rules are built on the left while the configured rules stay visible
// on the right. Each pane scrolls on its own, so nothing important falls below the fold.
{
 const drawer=$('comparisonRulesDrawer'),body=drawer.querySelector('.comparison-rules-body'),builder=drawer.querySelector('.comparison-rule-builder');
 const panes=document.createElement('div');panes.className='ds-rules-panes';
 const configured=document.createElement('section');configured.className='ds-rules-configured';configured.setAttribute('aria-label','Configured rules');
 builder.before(panes);panes.append(builder,configured);
 configured.append(body.querySelector(':scope>.section-title'),$('configuredRuleSearch'),$('ruleEditorEmpty'),$('comparisonRuleList'));
 $('ruleEditorEmpty').textContent='No rules yet. Values are compared as exact text.';
 // The add button says how many columns it will change.
 const add=$('addValueRule'),addText=document.createElement('span');
 for(const node of [...add.childNodes])if(node.nodeType===Node.TEXT_NODE)node.remove();
 add.append(addText);
 function syncAddLabel(){
  const all=$('ruleTargetScope').value==='all',count=all?eligibleRuleColumns().length:$('ruleColumnChoices').querySelectorAll('input:checked').length;
  addText.textContent=all?`Add rules to all ${count} columns`:count?`Add rules to ${count} column${count===1?'':'s'}`:'Add rules to selection';
 }
 const renderChoicesBeforeLabel=renderRuleColumnChoices;
 renderRuleColumnChoices=function(){renderChoicesBeforeLabel();syncAddLabel();};
 $('ruleTargetScope').addEventListener('change',syncAddLabel);
 // After rules are added the column selection clears too, ready for the next set of columns.
 const clearBuilderBeforeColumns=clearRuleBuilder;
 clearRuleBuilder=function(){clearBuilderBeforeColumns();for(const input of $('ruleColumnChoices').querySelectorAll('input:checked'))input.checked=false;renderRuleColumnChoices();};
 const cancel=Object.assign(document.createElement('button'),{type:'button',className:'subtle',textContent:'Cancel'});
 cancel.addEventListener('click',()=>drawer.close());$('applyComparisonRules').before(cancel);
}

// Mismatch review drawer: a wide data drawer. One toolbar row, a table that fills the height with compact
// rows and icon actions, and comments in a collapsible footer, so most mismatches are visible at once.
{
 const drawer=$('analysisDrawer'),panel=$('analysisPanel');
 if(drawer&&panel&&$('analysisFilterDisclosure')){
  drawer.classList.add('ds','ds-mismatch');
  const close=$('closeAnalysisDrawer');close.className='ds-icon-btn';close.innerHTML=lucide('x');
  drawer.querySelector('.analysis-drawer-eyebrow')?.remove();
  const tabs=panel.querySelector('.analysis-tabs'),filter=$('analysisFilterDisclosure'),back=$('analysisReset');
  const toolbar=document.createElement('div');toolbar.className='ds-mismatch-toolbar';tabs.before(toolbar);
  // The selection line repeats the title, except when one key is open: then it names that key.
  const selection=$('analysisSelection'),where=document.createElement('div');where.className='ds-mismatch-where';
  back.classList.add('ds-toolbar-btn','ds-back-btn');
  toolbar.append(tabs,where,back);where.append(selection);
  const syncWhere=()=>{selection.hidden=!$('analysisKey').value;};
  new MutationObserver(syncWhere).observe(selection,{childList:true,characterData:true,subtree:true});syncWhere();
  // Keys is a third view beside Mismatches and Patterns. Its key search shows only in that view.
  const byKey=$('analysisByKey');byKey.textContent='Keys';$('analysisByPattern').before(byKey);
  for(const view of [$('analysisByColumn'),$('analysisByPattern')])view.addEventListener('click',()=>{filter.open=false;});
  // "What is included in this view?" is not shown; its elements stay for the code that fills them.
  panel.querySelector('.analysis-help').hidden=true;
  // Row actions become labelled icon buttons; a single-column view drops its repeated Column column.
  const table=$('analysisTable');
  const icons={'All mismatches for this key':'scan-search','Comment':'message-square-text','View mismatching keys':'chevron-right','View this key':'chevron-right'};
  function enhanceTable(){
   const rows=[...table.rows];if(!rows.length)return;
   const head=[...rows[0].cells],columnIndex=head.findIndex(cell=>cell.textContent==='Column');
   const single=columnIndex>=0&&$('analysisMode').value==='columns'&&!!$('analysisColumn').value;
   for(const row of rows)if(row.cells[columnIndex])row.cells[columnIndex].hidden=single;
   head.at(-1)?.classList.add('ds-actions-head');
   for(const row of rows.slice(1)){
    row.cells[row.cells.length-1]?.classList.add('ds-actions-cell');
    for(const cell of row.cells)if(!cell.title&&cell.textContent.length>40)cell.title=cell.textContent;
   }
   for(const button of table.querySelectorAll('td button:not([data-ds-icon])')){
    const label=button.textContent.trim(),icon=icons[label];if(!icon)continue;
    button.dataset.dsIcon='1';button.classList.add('ds-row-action');button.title=label;button.setAttribute('aria-label',label);
    if(icon==='chevron-right'){button.classList.add('has-text');button.replaceChildren(Object.assign(document.createElement('span'),{textContent:'Open'}),lucideNode(icon));}
    else button.replaceChildren(lucideNode(icon));
   }
  }
  new MutationObserver(enhanceTable).observe(table,{childList:true});
  // Loader: while the disk index is prepared, or a page takes more than a moment, the table area shows
  // progress (cells indexed, percent and time left) instead of an empty table.
  const results=panel.querySelector('.analysis-results'),status=$('analysisStatus');
  const loader=document.createElement('div');loader.className='ds-analysis-loader';loader.hidden=true;loader.setAttribute('role','status');loader.setAttribute('aria-live','polite');
  loader.innerHTML=dcLoader()+'<strong class="ds-analysis-loader-title"></strong><span class="ds-analysis-loader-detail"></span><div class="ds-analysis-progress" hidden><i></i></div><span class="ds-analysis-loader-eta"></span>';
  results.querySelector('.table-scroll').before(loader);loader.append($('cancelAnalysis'));
  const bar=loader.querySelector('.ds-analysis-progress'),fill=bar.querySelector('i');
  let progress=null,samples=[],showTimer=0;
  analysisProgress=result=>{
   progress=result&&result.state!=='complete'?result:null;
   if(progress&&Number.isFinite(progress.done)&&progress.total)samples=[...samples.filter(s=>s.done<=progress.done).slice(-6),{done:progress.done,at:performance.now()}];
   paint();
  };
  function paint(){
   const preparing=!!progress;
   loader.querySelector('.ds-analysis-loader-title').textContent=preparing?'Preparing mismatch analysis':'Loading mismatches';
   loader.querySelector('.ds-analysis-loader-detail').textContent=preparing?(progress.message||'Preparing…'):'Fetching this page of results…';
   const total=progress?.total,done=progress?.done,known=preparing&&total>0&&Number.isFinite(done);
   bar.hidden=!known;let eta='';
   if(known){
    const share=Math.min(1,done/total);fill.style.width=(share*100).toFixed(1)+'%';
    const first=samples[0],last=samples.at(-1),rate=first&&last&&last.at>first.at?(last.done-first.done)/((last.at-first.at)/1000):0;
    const left=rate>0?(total-done)/rate:0;
    eta=`${Math.floor(share*100)}% indexed`+(left>5?` · about ${left<90?Math.round(left)+' s':Math.round(left/60)+' min'} left`:'');
   }
   loader.querySelector('.ds-analysis-loader-eta').textContent=eta;
  }
  function syncLoader(){
   const loading=status.classList.contains('loading-status');
   if(!loading){clearTimeout(showTimer);showTimer=0;progress=null;samples=[];loader.hidden=true;results.classList.remove('is-loading');return;}
   paint();
   if(progress){clearTimeout(showTimer);showTimer=0;loader.hidden=false;results.classList.add('is-loading');}
   else if(loader.hidden&&!showTimer)showTimer=setTimeout(()=>{showTimer=0;if(status.classList.contains('loading-status')){loader.hidden=false;results.classList.add('is-loading');}},250);
  }
  new MutationObserver(syncLoader).observe(status,{attributes:true,attributeFilter:['class'],childList:true,characterData:true,subtree:true});
  // The index starts building as soon as the Analysis page opens, so the drawer is usually ready.
  const renderSummaryBeforeIndex=renderSummary;
  renderSummary=function(){
   renderSummaryBeforeIndex();
   if(job?.state==='complete'&&job.summary?.changed_cells>0&&(!job.analysis||job.analysis.state==='not_started'))api(endpoint('/analysis'),{}).then(state=>{if(job)job.analysis=state;}).catch(()=>{});
  };
  // Comments & findings: a collapsible footer that shows how many comments are saved.
  const comments=panel.querySelector('.review-comments'),summary=comments.querySelector('summary');
  const badge=Object.assign(document.createElement('span'),{className:'ds-count-badge'});
  summary.replaceChildren(lucideNode('message-square-text'),Object.assign(document.createElement('span'),{textContent:'Comments & findings'}),badge,lucideNode('chevron-down','ds-summary-chevron'));
  const syncCount=()=>{const count=(typeof analysisNotesCache!=='undefined'&&analysisNotesCache?.length)||0;badge.textContent=count?`${count} saved`:'';badge.hidden=!count;};
  const loadNotesBeforeCount=loadNotes;loadNotes=async function(){await loadNotesBeforeCount();syncCount();};syncCount();
  comments.open=false;
  // The footer slides up when opened (by its header or a row's Comment button) and back down when closed.
  const nativeOpen=Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype,'open');
  // A gentle ease-in-out: slow start, smooth middle, soft landing.
  const easing='cubic-bezier(.45,0,.2,1)';let slide=null;
  function slideComments(opening){
   const from=comments.getBoundingClientRect().height,borders=comments.offsetHeight-comments.clientHeight;
   slide?.cancel();comments.classList.toggle('is-expanded',opening);comments.classList.add('is-sliding');
   if(opening)nativeOpen.set.call(comments,true);
   const to=opening?comments.getBoundingClientRect().height:summary.offsetHeight+borders,duration=calmMotion()?0:opening?720:560;
   slide=comments.animate([{height:from+'px'},{height:to+'px'}],{duration,easing});
   if(opening)for(const part of comments.children)if(part!==summary)part.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration,delay:calmMotion()?0:120,easing,fill:'backwards'});
   const finish=()=>{slide=null;comments.classList.remove('is-sliding');};
   slide.onfinish=()=>{finish();if(!opening)nativeOpen.set.call(comments,false);};slide.oncancel=finish;
  }
  summary.addEventListener('click',event=>{event.preventDefault();slideComments(!comments.classList.contains('is-expanded'));});
  // app.js opens the footer by setting .open; route that through the same slide.
  Object.defineProperty(comments,'open',{configurable:true,get(){return nativeOpen.get.call(this);},set(value){
   if(value&&!comments.classList.contains('is-expanded'))slideComments(true);
   else if(!value){slide?.cancel();comments.classList.remove('is-expanded');nativeOpen.set.call(this,false);}
  }});
 }
}

// Attach to project: a popover anchored to its button instead of a full drawer. One click files the
// comparison (its audit status, notes and reviewer are kept), a project can be created inline, and the
// button shows the project the comparison is filed under. Projects keeps the full audit drawer.
{
 const wraps=[];
 function setupAttach(button,identityOf){
  if(!button||button.dataset.attachTrigger)return;
  button.dataset.attachTrigger='1';
  const wrap=document.createElement('span');wrap.className='ds-attach';button.before(wrap);wrap.append(button);
  button.classList.add('ds-attach-btn');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
  const label=Object.assign(document.createElement('span'),{className:'ds-attach-label',textContent:'Attach to project'});
  button.replaceChildren(lucideNode('folder'),label,lucideNode('chevron-down','ds-attach-chevron'));
  const popover=document.createElement('div');popover.className='ds-attach-popover';popover.hidden=true;popover.setAttribute('role','dialog');popover.setAttribute('aria-label','Attach to project');
  wrap.append(popover);wraps.push({wrap,button,label,popover,identityOf});
 }
 function showLabel(entry,name){
  entry.label.textContent=name||'Attach to project';entry.wrap.classList.toggle('is-attached',!!name);
  entry.button.title=name?`Filed in ${name}. Click to change.`:'';
 }
 function close(entry,focus=false){if(entry.popover.hidden)return;entry.popover.hidden=true;entry.button.setAttribute('aria-expanded','false');if(focus)entry.button.focus();}
 async function render(entry,identity){
  const [recordData,catalog]=await Promise.all([api('/api/projects/records?id='+identity),api('/api/projects')]);
  const record=recordData.records[0];if(!record)throw Error('Comparison is not available.');
  const projects=catalog.projects||[],popover=entry.popover;popover.replaceChildren();
  const head=document.createElement('div');head.className='ds-attach-head';
  head.innerHTML='<strong>Attach to project</strong><span>Group this comparison with related runs. Its audit status and notes are kept.</span>';
  const search=Object.assign(document.createElement('input'),{type:'search',placeholder:'Find a project',className:'ds-attach-search'});search.setAttribute('aria-label','Find a project');search.hidden=projects.length<7;
  const list=document.createElement('div');list.className='ds-attach-list';list.setAttribute('role','listbox');list.setAttribute('aria-label','Projects');
  const status=Object.assign(document.createElement('p'),{className:'ds-attach-status'});status.setAttribute('role','status');
  const nameOf=id=>{const project=projects.find(item=>item.id===id),parent=project?.parent_id&&projects.find(item=>item.id===project.parent_id);return project?(parent?`${parent.name} › ${project.name}`:project.name):'';};
  async function attach(projectId,name){
   status.textContent='Saving…';status.dataset.tone='';
   try{
    await api('/api/projects/records',{comparison_id:identity,project_id:projectId||null,status:record.audit_status,note:record.audit_note,reviewer:record.reviewer});
    record.project_id=projectId||null;showLabel(entry,name);
    for(const option of list.querySelectorAll('.ds-attach-option'))option.setAttribute('aria-selected',String(option.dataset.id===record.project_id));
    status.textContent=projectId?`Filed in ${name}.`:'Removed from project.';status.dataset.tone='success';
    setTimeout(()=>close(entry,true),650);
   }catch(error){status.textContent=error.message;status.dataset.tone='error';}
  }
  // A parent only groups: it's a heading, and its subprojects are the choices under it.
  const byId=new Map(projects.map(project=>[project.id,project]));
  const option_=(project,parent)=>{
   const option=document.createElement('button');option.type='button';option.className='ds-attach-option'+(parent?' is-child':'');option.dataset.id=project.id;
   option.dataset.search=`${parent?.name||''} ${project.name}`.toLowerCase();
   option.setAttribute('role','option');option.setAttribute('aria-selected',String(project.id===record.project_id));
   if(parent)option.setAttribute('aria-label',`${parent.name}, ${project.name}`);
   const name=Object.assign(document.createElement('span'),{className:'ds-attach-name',textContent:project.name});name.title=parent?`${parent.name} › ${project.name}`:project.name;
   option.append(lucideNode('folder'),name,lucideNode('check','ds-attach-check'));
   const label=parent?`${parent.name} › ${project.name}`:project.name;
   option.addEventListener('click',()=>{if(project.id!==record.project_id)attach(project.id,label);else close(entry,true);});
   list.append(option);
  };
  for(const project of projects.filter(project=>!project.parent_id)){
   const subs=(project.subprojects||[]).filter(sub=>byId.has(sub.id));
   if(!subs.length){option_(project,null);continue;}
   const group=document.createElement('div');group.className='ds-attach-group';group.dataset.group=project.id;group.setAttribute('role','presentation');
   group.append(lucideNode('folder-kanban'),Object.assign(document.createElement('span'),{textContent:project.name}));list.append(group);
   for(const sub of subs)option_(byId.get(sub.id),project);
  }
  const empty=Object.assign(document.createElement('p'),{className:'ds-attach-empty',textContent:'No projects yet. Create the first one below.'});empty.hidden=!!projects.length;
  search.addEventListener('input',()=>{
   const q=search.value.toLowerCase();
   for(const option of list.querySelectorAll('.ds-attach-option'))option.hidden=!option.dataset.search.includes(q);
   for(const group of list.querySelectorAll('.ds-attach-group'))group.hidden=![...list.querySelectorAll('.ds-attach-option')].some(option=>!option.hidden&&option.dataset.search.startsWith((group.textContent||'').toLowerCase()+' '));
  });
  list.addEventListener('keydown',event=>{
   if(!['ArrowDown','ArrowUp'].includes(event.key))return;event.preventDefault();
   const options=[...list.querySelectorAll('.ds-attach-option')].filter(option=>!option.hidden),index=options.indexOf(document.activeElement);
   options[(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();
  });
  // New project: created and attached in one step.
  const create=document.createElement('form');create.className='ds-attach-create';
  const nameInput=Object.assign(document.createElement('input'),{placeholder:'New project name',maxLength:100});nameInput.setAttribute('aria-label','New project name');
  const createButton=Object.assign(document.createElement('button'),{type:'submit',className:'subtle'});createButton.append(lucideNode('plus'),Object.assign(document.createElement('span'),{textContent:'Create'}));
  create.append(nameInput,createButton);
  create.addEventListener('submit',async event=>{
   event.preventDefault();const name=nameInput.value.trim();if(!name){nameInput.focus();return;}
   createButton.disabled=true;
   try{const created=await api('/api/projects',{name,description:''});await attach(created.id,name);}
   catch(error){status.textContent=error.message;status.dataset.tone='error';}
   finally{createButton.disabled=false;}
  });
  const remove=document.createElement('button');remove.type='button';remove.className='ds-attach-remove';remove.textContent='Remove from project';remove.hidden=!record.project_id;
  remove.addEventListener('click',()=>attach(null,''));
  popover.append(head,search,list,empty,create,remove,status);
  showLabel(entry,nameOf(record.project_id));
  return {search,list,nameInput,projects};
 }
 async function open(entry,identity){
  for(const other of wraps)if(other!==entry)close(other);
  $('reportsMenu')&&($('reportsMenu').open=false);
  const parts=await render(entry,identity);
  // Right-aligned under the button, unless that would push it off the left edge of the window.
  entry.popover.classList.toggle('align-left',entry.wrap.getBoundingClientRect().right<Math.min(340,innerWidth-32)+16);
  entry.popover.hidden=false;entry.button.setAttribute('aria-expanded','true');
  (parts.projects.length?(parts.search.hidden?parts.list.querySelector('[aria-selected=true]')||parts.list.querySelector('.ds-attach-option'):parts.search):parts.nameInput)?.focus();
 }
 const auditBeforePopover=openProjectAudit;
 openProjectAudit=async function(identity,attach=false){
  const entry=currentView==='projectsPanel'?null:wraps.find(item=>item.wrap.offsetParent&&item.identityOf()===identity);
  if(!entry)return auditBeforePopover(identity,attach);
  if(!entry.popover.hidden){close(entry,true);return;}
  await open(entry,identity);
 };
 document.addEventListener('pointerdown',event=>{for(const entry of wraps)if(!entry.wrap.contains(event.target))close(entry);});
 document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;for(const entry of wraps)if(!entry.popover.hidden){event.stopPropagation();close(entry,true);}},true);
 setupAttach([...$('results').querySelectorAll('button')].find(button=>/Attach to project/.test(button.textContent)),()=>job?.id);
 // A comparison joins a project when it starts (Compare files asks), not from its analysis; the results button is hidden.
 if(wraps[0])wraps[0].wrap.hidden=true;
 setupAttach([...($('jsonResult')?.querySelectorAll('button')||[])].find(button=>/Project & audit/.test(button.textContent)),()=>typeof jsonResult!=='undefined'?jsonResult?.audit_id:null);
 // The results button shows where this comparison is filed.
 async function syncResultsLabel(){
  const entry=wraps[0];if(!entry||!job?.id||job.state!=='complete')return;const identity=job.id;
  try{
   const [recordData,catalog]=await Promise.all([api('/api/projects/records?id='+identity),api('/api/projects')]);
   if(job?.id!==identity)return;const projectId=recordData.records[0]?.project_id;
   const all=catalog.projects||[],chosen=all.find(project=>project.id===projectId),parent=chosen?.parent_id&&all.find(project=>project.id===chosen.parent_id);
   showLabel(entry,chosen?(parent?`${parent.name} › ${chosen.name}`:chosen.name):'');
  }catch{}
 }
 const renderSummaryBeforeAttach=renderSummary;renderSummary=function(){renderSummaryBeforeAttach();syncResultsLabel();};
 syncResultsLabel();
}

// Refresh beside Help: reloads the page content only; the sidebar stays in place (soft reload). On hover the
// button widens to the left and its label slides in beside the icon.
{
 const help=$('workspaceHelp');
 if(help){
  const refresh=document.createElement('button');refresh.type='button';refresh.id='softRefresh';refresh.className='ds-topbar-refresh';refresh.setAttribute('aria-label','Refresh');
  refresh.append(lucideNode('refresh-cw'),Object.assign(document.createElement('span'),{className:'ds-refresh-label',textContent:'Refresh'}));
  refresh.addEventListener('click',()=>{refresh.classList.add('is-spinning');softReload();});
  help.before(refresh);
 }
}

// Notifications: every message appears as a toast and is saved in this browser (latest 200), so the
// bell's dropdown in the top bar lists what happened even after a toast has gone. Errors stay until dismissed.
{
 const KEY='ds-notifications',LIMIT=200;
 const icons={error:'circle-alert',success:'circle-check',warning:'triangle-alert',info:'info'};
 const load=()=>{try{const list=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(list)?list:[];}catch{return [];}};
 const save=list=>{try{localStorage.setItem(KEY,JSON.stringify(list.slice(0,LIMIT)));}catch{}};
 const stack=document.createElement('div');stack.className='ds-toasts';document.body.append(stack);
 function syncBadge(){const unread=load().filter(item=>!item.read).length,badge=$('notificationBadge');if(!badge)return;badge.textContent=unread>99?'99+':String(unread);badge.hidden=!unread;}
 function toast(item){
  const el=document.createElement('div');el.className='ds-toast is-'+item.kind;el.setAttribute('role',item.kind==='error'?'alert':'status');
  const copy=document.createElement('div');copy.className='ds-toast-copy';
  copy.append(Object.assign(document.createElement('strong'),{textContent:item.title}));
  if(item.message)copy.append(Object.assign(document.createElement('span'),{textContent:item.message}));
  const close=Object.assign(document.createElement('button'),{type:'button',className:'ds-toast-close'});close.setAttribute('aria-label','Dismiss notification');close.append(lucideNode('x'));
  el.append(lucideNode(icons[item.kind]||'info','ds-toast-icon'),copy,close);stack.append(el);
  const remove=()=>{if(el.classList.contains('is-leaving'))return;el.classList.add('is-leaving');setTimeout(()=>el.remove(),280);};
  close.addEventListener('click',remove);if(item.kind!=='error')setTimeout(remove,6000);
  while(stack.children.length>4)stack.firstElementChild.remove();
 }
 notify=function(kind,title,message='',options={}){
  const list=load(),text=String(message||'').trim();
  // The same event is saved once: by key when given, otherwise identical messages within a few seconds.
  if(options.key&&list.some(item=>item.key===options.key))return;
  if(!options.key&&list[0]&&list[0].title===title&&list[0].message===text&&Date.now()-list[0].at<4000)return;
  const item={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),kind,title,message:text,at:Date.now(),read:menuOpen(),job:options.job||null,key:options.key||null};
  list.unshift(item);save(list);syncBadge();if(menuOpen())render();toast(item);
 };
 // Errors become toasts instead of the banner at the top of the page.
 showError=function(error){const message=error?.message||String(error);$('error').hidden=true;notify('error','Something went wrong',message);};
 // A failed run gets one notification and an error card on the pipeline page with the actual reason.
 const card=document.createElement('section');card.id='pipelineErrorCard';card.className='ds-error-card';card.hidden=true;card.setAttribute('role','alert');
 $('runningPanel').prepend(card);
 reportJobError=function(failed){
  const text=String(failed?.error||'The comparison stopped unexpectedly.'),lines=text.split('\n').map(line=>line.trim()).filter(Boolean);
  // Show the file's own name instead of the server path it was stored under.
  const fileName=path=>{const base=path.split(/[\\/]/).pop(),side=/^(left|right)\.[a-z]+$/i.exec(base)?.[1];return side&&failed?.files?.[side]?.name||base;};
  const reason=(lines.filter(line=>/^ERROR:/i.test(line)).at(-1)||lines.at(-1)||text).replace(/^ERROR:\s*/i,'').replace(/(?:[A-Za-z]:)?[\\/][^:\n]*[\\/][^\\/:\n]+(?=:)/g,fileName);
  const cancelled=failed?.state==='cancelled';
  card.replaceChildren();card.classList.toggle('is-cancelled',cancelled);
  const head=document.createElement('div');head.className='ds-error-head';
  const copy=document.createElement('div');
  copy.append(Object.assign(document.createElement('strong'),{textContent:cancelled?'Comparison cancelled':'Comparison failed'}),Object.assign(document.createElement('p'),{textContent:reason}));
  head.append(lucideNode(cancelled?'circle-x':'circle-alert','ds-error-icon'),copy);
  const details=document.createElement('details');details.className='ds-error-details';
  details.append(Object.assign(document.createElement('summary'),{textContent:'Show details'}),Object.assign(document.createElement('pre'),{textContent:text}));
  const actions=document.createElement('div');actions.className='ds-error-actions';
  const consoleButton=Object.assign(document.createElement('button'),{type:'button',className:'subtle'});consoleButton.append(lucideNode('terminal'),Object.assign(document.createElement('span'),{textContent:'View console'}));
  consoleButton.addEventListener('click',()=>{const toggle=$('runningPanel').querySelector('.ds-switch[aria-checked=false]');toggle?.click();});
  const fresh=Object.assign(document.createElement('button'),{type:'button',className:'primary'});fresh.append(lucideNode('plus'),Object.assign(document.createElement('span'),{textContent:'New comparison'}));
  fresh.addEventListener('click',()=>$('menuNewComparison')?.click());
  actions.append(consoleButton,fresh);card.append(head,details,actions);card.hidden=false;
  if(!cancelled)notify('error','Comparison failed',reason,{job:failed?.id,key:failed?.id?failed.id+':Comparison:error':null});
 };
 // The dropdown under the bell: header with actions, filters, then the scrolling list.
 const view=document.createElement('div');view.id='notificationMenu';view.className='ds-notify-menu';view.hidden=true;
 view.setAttribute('role','dialog');view.setAttribute('aria-label','Notifications');
 const menuOpen=()=>!view.hidden;
 view.innerHTML='<div class="ds-notify-head"><div><h2>Notifications</h2><p>From this browser · latest 200 kept</p></div><div class="ds-notify-actions"><button type="button" class="subtle" id="markNotificationsRead"></button><button type="button" class="subtle" id="clearNotifications"></button></div></div><div class="ds-notify-filter" role="group" aria-label="Show"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="error" aria-pressed="false">Errors</button><button type="button" data-filter="success" aria-pressed="false">Completed</button></div><div id="notificationList" class="ds-notify-list"></div>';
 view.querySelector('#markNotificationsRead').append(lucideNode('check'),Object.assign(document.createElement('span'),{textContent:'Mark all read'}));
 view.querySelector('#clearNotifications').append(lucideNode('trash-2'),Object.assign(document.createElement('span'),{textContent:'Clear all'}));
 let filter='all';
 for(const button of view.querySelectorAll('[data-filter]'))button.addEventListener('click',()=>{filter=button.dataset.filter;for(const other of view.querySelectorAll('[data-filter]'))other.setAttribute('aria-pressed',String(other===button));render();});
 view.querySelector('#markNotificationsRead').addEventListener('click',()=>{save(load().map(item=>({...item,read:true})));syncBadge();render();});
 view.querySelector('#clearNotifications').addEventListener('click',()=>{if(!load().length||confirm('Clear all saved notifications?')){save([]);syncBadge();render();}});
 const dayLabel=time=>{const d=new Date(time),today=new Date();const start=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();const diff=(start(today)-start(d))/864e5;return diff===0?'Today':diff===1?'Yesterday':d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});};
 function render(){
  const list=load().filter(item=>filter==='all'||item.kind===filter),target=view.querySelector('#notificationList');target.replaceChildren();
  if(!list.length){const empty=document.createElement('div');empty.className='ds-notify-empty';empty.append(lucideNode('bell'),Object.assign(document.createElement('strong'),{textContent:filter==='all'?'No notifications yet':'Nothing here'}),Object.assign(document.createElement('span'),{textContent:'Completions, alerts and errors will appear here.'}));target.append(empty);return;}
  let day='';
  for(const item of list){
   const label=dayLabel(item.at);if(label!==day){day=label;target.append(Object.assign(document.createElement('h3'),{className:'ds-notify-day',textContent:label}));}
   const row=document.createElement('article');row.className='ds-notify-item is-'+item.kind+(item.read?'':' is-unread');
   const copy=document.createElement('div');copy.className='ds-notify-copy';
   copy.append(Object.assign(document.createElement('strong'),{textContent:item.title}));
   if(item.message)copy.append(Object.assign(document.createElement('p'),{textContent:item.message}));
   const meta=document.createElement('div');meta.className='ds-notify-meta';
   meta.append(Object.assign(document.createElement('time'),{textContent:new Date(item.at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}));
   if(item.job){const open=Object.assign(document.createElement('button'),{type:'button',className:'ds-notify-open'});open.append(Object.assign(document.createElement('span'),{textContent:'Open comparison'}),lucideNode('chevron-right'));open.addEventListener('click',()=>{closeMenu();openJob(item.job).catch(showError);});meta.append(open);}
   row.append(lucideNode(icons[item.kind]||'info','ds-notify-icon'),copy,meta);target.append(row);
  }
 }
 // The bell sits in the top bar between Refresh and Help. Like Refresh, it slides open on hover to show
 // its label; the label stays while the dropdown is open.
 const bell=$('navNotifications'),badge=$('notificationBadge');
 bell.className='ds-topbar-refresh ds-topbar-bell';bell.removeAttribute('data-tip');bell.type='button';
 bell.setAttribute('aria-haspopup','dialog');bell.setAttribute('aria-expanded','false');bell.setAttribute('aria-controls',view.id);
 bell.replaceChildren(lucideNode('bell'),Object.assign(document.createElement('span'),{className:'ds-refresh-label',textContent:'Notifications'}),badge);
 const anchor=document.createElement('div');anchor.className='ds-notify-anchor';
 $('workspaceHelp').before(anchor);anchor.append(bell,view);
 function openMenu(){
  view.hidden=false;bell.setAttribute('aria-expanded','true');render();
  // Opening the list counts as reading it; unread items keep their marker until it closes.
  save(load().map(item=>({...item,read:true})));syncBadge();
  $('workspaceHelp').open=false;
 }
 function closeMenu(){if(!menuOpen())return;view.hidden=true;bell.setAttribute('aria-expanded','false');}
 bell.addEventListener('click',()=>menuOpen()?closeMenu():openMenu());
 document.addEventListener('pointerdown',event=>{if(menuOpen()&&!anchor.contains(event.target))closeMenu();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menuOpen()){closeMenu();bell.focus();}});
 // The former Notifications page is now this dropdown; the bell's own click opens it, so the page's
 // shared navigation route does nothing.
 const panelBeforeNotifications=panel;
 panel=function(name){
  if(name==='notificationsPanel')return;
  panelBeforeNotifications(name);
  if(name==='runningPanel'&&!['error','cancelled'].includes(job?.state))card.hidden=true;
 };
 try{if(localStorage.getItem(workspaceViewKey)==='notificationsPanel')localStorage.removeItem(workspaceViewKey);}catch{}
 syncBadge();
}

// Excel options in the Export menu: rows per column sheet, and whether values longer than an Excel cell are
// shortened (and flagged) instead of failing. Excel is generated only when asked for, never in the pipeline.
{
 const excelButton=$('excel'),row=excelButton?.closest('.ds-export-option');
 if(row){
  const box=document.createElement('div');box.className='ds-excel-options';
  box.innerHTML='<label><span>Rows per column sheet</span><select id="excelRows"><option value="1000">First 1,000</option><option value="10000" selected>First 10,000</option><option value="100000">First 100,000</option><option value="0">Maximum (1,048,574)</option></select></label><label class="ds-excel-check"><input type="checkbox" id="excelTruncate" checked><span>Shorten values too long for an Excel cell (marked [TRUNCATED])</span></label>';
  excelButton.before(box);
  enhanceSelect($('excelRows'));
  excelOptions=()=>({max_rows:Number($('excelRows').value),truncate:$('excelTruncate').checked});
  const sync=()=>{const saved=job?.excel_options;if(saved){$('excelRows').value=String(saved.max_rows||0);$('excelTruncate').checked=saved.truncate!==false;$('excelRows').dispatchEvent(new Event('change'));}};
  const renderExportsBeforeOptions=renderExports;renderExports=function(){renderExportsBeforeOptions();if(!document.activeElement?.closest?.('.ds-excel-options'))sync();};
 }
}


// Typed comparison in the rules drawer: compare a column as a number, a decimal at a scale, a date, or a
// timestamp in a time zone. Values stay exact text; the type only decides when two texts are equal.
{
 const options=$('comparisonRulesDrawer').querySelector('.rule-options');
 const typed=document.createElement('div');typed.className='ds-rule-type';
 typed.innerHTML='<label><span>Compare as</span><select id="ruleType"><option value="">Text, exactly</option><option value="number">Number (1 = 1.0)</option><option value="decimal">Decimal at a scale</option><option value="date">Date</option><option value="timestamp">Timestamp with time zone</option></select></label><label id="ruleScaleField" hidden><span>Decimal places</span><input id="ruleScale" type="number" min="0" max="18" value="2" inputmode="numeric"></label><label id="ruleTimezoneField" hidden><span>Time zone for values without one</span><input id="ruleTimezone" value="UTC" placeholder="UTC or Asia/Kolkata" autocomplete="off" spellcheck="false"></label>';
 options.before(typed);enhanceSelect($('ruleType'));
 const numericControls=['ruleNumericFormat','ruleTolerance','ruleDateLeft','ruleDateRight'];
 $('ruleType').addEventListener('change',()=>{
  const kind=$('ruleType').value;$('ruleScaleField').hidden=kind!=='decimal';$('ruleTimezoneField').hidden=kind!=='timestamp';
  // A type replaces tolerance and date formats for that column, so those inputs pause while one is chosen.
  for(const id of numericControls){const control=$(id);control.disabled=!!kind||(id==='ruleTolerance'&&$('ruleNumericFormat').checked);control.closest('label')?.classList.toggle('is-disabled',!!kind);}
 });
}

// Shareable links into the mismatch drawer. A link names the job, the view, the column and the key, so a
// teammate who opens it lands on that drawer view with the row highlighted. Nothing is shared by the link
// itself: the teammate still needs access to the job on this server.
{
 const drawer=$('analysisDrawer'),table=$('analysisTable');
 if(drawer&&table){
  const linkFor=state=>{
   const params=new URLSearchParams({review:state.job});
   if(state.column)params.set('column',state.column);
   if(state.key)params.set('key',JSON.stringify(state.key));
   if(state.view&&state.view!=='columns')params.set('view',state.view);
   return location.origin+location.pathname+'#'+params;
  };
  const currentKey=()=>{const text=$('analysisKey').value;if(!text)return null;try{return job.keys.length===1?[text]:JSON.parse(text);}catch(error){return null;}};
  async function copyLink(state,what){
   const url=linkFor(state);
   try{await navigator.clipboard.writeText(url);notify('success','Link copied',`Anyone with access to this job lands on ${what}.`);}
   catch(error){window.prompt('Copy this link',url);}
  }
  // Toolbar: a link to what the drawer shows now.
  const toolbar=drawer.querySelector('.ds-mismatch-toolbar'),share=document.createElement('button');
  share.type='button';share.className='ds-toolbar-btn ds-share-btn';share.innerHTML=lucide('link')+'<span>Copy link</span>';
  share.title='Copy a link to this view';
  share.addEventListener('click',()=>{
   const column=$('analysisColumn').value,key=currentKey(),view=$('analysisMode').value;
   copyLink({job:job.id,column,key,view},key?(column?`key ${key.join(' · ')} in ${column}`:`key ${key.join(' · ')}`):column?`the ${column} mismatches`:'this mismatch view');
  });
  (toolbar||drawer.querySelector('.drawer-heading')).append(share);
  // Rows: a link to one mismatch (key and column) or one key.
  function rowState(row){
   const head=[...table.rows[0].cells].map(cell=>cell.textContent),count=job.keys.length;
   if(!job.keys.every((name,i)=>head[i]===name))return null;
   const key=[...row.cells].slice(0,count).map(cell=>cell.textContent);
   const columnIndex=head.indexOf('Column');
   if(columnIndex>=0)return {job:job.id,key,column:row.cells[columnIndex].textContent,view:'columns'};
   if(head.includes('Status'))return {job:job.id,key,view:'keys'};
   return null;
  }
  let target=null;
  function decorate(){
   if(!table.rows.length)return;
   for(const row of [...table.rows].slice(1)){
    const actions=row.cells[row.cells.length-1];
    if(!actions||actions.querySelector('.ds-row-link'))continue;
    const state=rowState(row);if(!state)continue;
    const button=document.createElement('button');button.type='button';button.className='ds-row-action ds-row-link';
    button.title=button.ariaLabel=state.column?'Copy link to this mismatch':'Copy link to this key';button.setAttribute('aria-label',button.title);
    button.append(lucideNode('link'));
    button.addEventListener('click',()=>copyLink(state,state.column?`key ${state.key.join(' · ')} in ${state.column}`:`key ${state.key.join(' · ')}`));
    actions.append(button);
   }
   if(!target)return;
   // Highlight the shared row once it is on the page.
   const match=[...table.rows].slice(1).find(row=>{const state=rowState(row);return state&&JSON.stringify(state.key)===JSON.stringify(target.key)&&(!target.column||state.column===target.column);});
   if(match){table.querySelector('.ds-row-target')?.classList.remove('ds-row-target');match.classList.add('ds-row-target');match.scrollIntoView({block:'center'});target=null;}
  }
  new MutationObserver(decorate).observe(table,{childList:true});
  // Landing: open the job, then the drawer at the shared view.
  async function land(){
   const params=new URLSearchParams(location.hash.slice(1)),id=params.get('review');
   if(!id)return;
   history.replaceState(null,'',location.pathname+location.search);
   if(!/^[a-f0-9]{32}$/.test(id)){notify('error','This link is not valid','The job id in the link is not recognised.');return;}
   let key=null;
   try{key=params.has('key')?JSON.parse(params.get('key')):null;}catch(error){}
   const column=params.get('column')||'',view=params.get('view')||'columns';
   try{
    await openJob(id);
    if(job?.state!=='complete'){notify('info','Comparison not finished','The link opens its mismatches once the comparison completes.');return;}
    if(currentView!=='results')await goView('results');
    target=null;
    await showAnalysisDrawer(column);
    if(key&&Array.isArray(key)&&key.length===job.keys.length){
     $('analysisMode').value=view==='keys'||!column?'keys':'columns';
     if(!column)$('analysisColumn').value='';
     // The row is marked on this final load, which shows only the shared key.
     target={key,column};selectAnalysisKey(key);analysisOffset=0;await loadAnalysis();
    }else if(view==='keys'||view==='patterns'){$('analysisMode').value=view;$('analysisColumn').value=view==='keys'?'':column;await loadAnalysis();}
   }catch(error){notify('error','Could not open the shared link',error.message||String(error));}
  }
  window.addEventListener('workspace-restored',()=>land().catch(showError),{once:true});
  window.addEventListener('hashchange',()=>land().catch(showError));
 }
}

// Lucide everywhere: the sidebar, the step rail and the Keys & scope actions used hand-drawn icons. They become
// the matching Lucide icons at the same size, so the sidebar keeps its look and motion.
{
 const sidebarIcons={navNew:'git-compare-arrows',navProjects:'folder-kanban',navHistory:'history',navContainers:'package-x',
  navProfiles:'layout-template',navDocs:'book-open',navJson:'braces',navStorage:'hard-drive'};
 for(const [id,name] of Object.entries(sidebarIcons)){const holder=$(id)?.querySelector('.side-icon');if(holder)holder.innerHTML=lucide(name);}
 const stepIcons={navFiles:'files',navHeaders:'table-2',navScope:'key-round',navPipeline:'workflow',navResults:'chart-column'};
 for(const [id,name] of Object.entries(stepIcons)){const icon=$(id)?.querySelector('.step-rail-icon');if(icon)icon.replaceWith(lucideNode(name,'step-rail-icon'));}
 const rules=$('openComparisonRules')?.querySelector('.scope-action-icon');if(rules)rules.innerHTML=lucide('sliders-horizontal');
}

// Pipeline notices (a failed run, a duplicate key) sit in one area under the card title. In console view that area
// spans the full width on its own row, so it never covers the stage rail or squeezes the console.
window.addEventListener('DOMContentLoaded',()=>{
 const panel=$('runningPanel'),heading=panel?.querySelector('.section-title');if(!heading)return;
 const notices=document.createElement('div');notices.className='ds-pipeline-notices';heading.after(notices);
 for(const id of ['pipelineErrorCard','duplicateDiagnostics'])if($(id))notices.append($(id));
});
// A duplicate key is a one-line warning; its sample rows open in a panel over the card, so the card keeps its height.
loadDiagnostics=async function(){
 const result=await api(endpoint('/diagnostics')),box=$('duplicateDiagnostics');
 box.replaceChildren();box.hidden=!result.key;box.className='ds-dup-strip';
 if(!result.key)return;
 const key=Array.isArray(result.key)?result.key.join(' · '):String(result.key);
 const text=document.createElement('p');text.className='ds-dup-text';
 text.append(Object.assign(document.createElement('strong'),{textContent:`Duplicate key in ${result.side==='right'?'File 2':'File 1'}`}),
  document.createTextNode(` ${key} appears ${number(result.count)} times. One row per key is compared; the others are skipped.`));
 const toggle=Object.assign(document.createElement('button'),{type:'button',className:'ds-dup-toggle'});
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','duplicateSamplePanel');
 toggle.append(Object.assign(document.createElement('span'),{textContent:'Show rows'}),lucideNode('chevron-down'));
 const sample=document.createElement('div');sample.id='duplicateSamplePanel';sample.className='ds-dup-panel';sample.hidden=true;
 const scroll=document.createElement('div');scroll.className='table-scroll';
 const table=document.createElement('table');table.id='duplicateSampleTable';scroll.append(table);
 sample.append(Object.assign(document.createElement('p'),{textContent:result.note}),scroll);
 toggle.addEventListener('click',()=>{const open=sample.hidden;sample.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.querySelector('span').textContent=open?'Hide rows':'Show rows';});
 box.append(lucideNode('triangle-alert','ds-dup-icon'),text,toggle,sample);
 drawTable('duplicateSampleTable',result.sample_columns,result.samples);
};

// Page polish shared by every view.
{
 // Library pages already carry their name as the page title; the card repeated it under an all-caps label.
 for(const id of ['historyPanel','projectsPanel','docsPanel']){
  const card=$(id),heading=card?.querySelector('.section-title h2');
  if(heading&&heading.textContent.trim()===({historyPanel:'Job history',projectsPanel:'Projects',docsPanel:'Docs & FAQ'})[id])heading.classList.add('visually-hidden');
  card?.querySelectorAll('.section-title .eyebrow').forEach(label=>{label.hidden=true;});
 }
 // Buttons that spell their icon as text (↻ Refresh, ＋ New, ← Previous, Next →) get the Lucide icon instead,
 // including text the app writes later.
 const glyphs=[[/^\s*(?:↻|⟳)\s*/,'refresh-cw','start'],[/^\s*(?:＋|\+)\s+/,'plus','start'],[/^\s*←\s*/,'arrow-left','start'],[/\s*→\s*$/,'arrow-right','end']];
 const alone={'＋':'plus','+':'plus','→':'arrow-right','←':'arrow-left','↻':'refresh-cw'};
 function iconize(button){
  // A glyph on its own (a "＋" button) or in its own span ("Start comparison <span>→</span>") becomes the icon.
  const only=alone[button.textContent.trim()];
  if(only&&!button.querySelector('svg')){button.replaceChildren(lucideNode(only,'ds-glyph-icon'));button.classList.add('ds-glyph-button');return;}
  for(const span of button.querySelectorAll(':scope > span')){const name=alone[span.textContent.trim()];if(name&&!span.querySelector('svg')){span.replaceWith(lucideNode(name,'ds-glyph-icon'));button.classList.add('ds-glyph-button');}}
  if(button.dataset.iconized===button.textContent||button.children.length&&!button.querySelector(':scope > .ds-glyph-label'))return;
  const text=button.textContent;
  for(const [pattern,name,side] of glyphs){
   if(!pattern.test(text))continue;
   const label=Object.assign(document.createElement('span'),{className:'ds-glyph-label',textContent:text.replace(pattern,'')});
   const icon=lucideNode(name,'ds-glyph-icon');
   button.replaceChildren(...(side==='start'?[icon,label]:[label,icon]));
   button.classList.add('ds-glyph-button');button.dataset.iconized=button.textContent;
   return;
  }
 }
 const scan=root=>{for(const button of root.querySelectorAll?root.querySelectorAll('button'):[])iconize(button);if(root.tagName==='BUTTON')iconize(root);};
 scan(document.body);
 new MutationObserver(records=>{for(const record of records){const button=record.target.closest?.('button')||record.target.parentElement?.closest?.('button');if(button)iconize(button);for(const node of record.addedNodes)if(node.nodeType===1)scan(node);}}).observe(document.body,{childList:true,subtree:true,characterData:true});
 // Docs & FAQ sections open with a Lucide chevron instead of the browser's text triangle.
 for(const summary of $('docsPanel')?.querySelectorAll('details > summary')||[]){summary.classList.add('ds-disclosure');summary.append(lucideNode('chevron-down','ds-disclosure-icon'));}
}

// Projects: a reconciliation project is one dataset compared again and again, each run needing sign-off. The page
// answers two questions: are differences shrinking run over run, and which runs still need sign-off? Its centre is
// the run strip (one bar per completed run, oldest to newest, height = differences, colour = audit status); the
// sign-off bar beneath doubles as its legend, and the runs ledger shows each run with its change against the
// previous run. The timeline lives in the Activity drawer.
{
 const panelRoot=$('projectsPanel');panelRoot?.classList.add('pj');
 const statusClass={'Unreviewed':'is-unreviewed','In review':'is-review','Approved':'is-approved'};
 const statusOrder=['Approved','In review','Unreviewed'];
 // Project times are shown in India Standard Time, whatever the viewer's own time zone.
 const IST={timeZone:'Asia/Kolkata'};
 const shortDate=value=>value?new Date(value*1000).toLocaleDateString(undefined,{...IST,day:'numeric',month:'short'}):'—';
 const longDate=value=>value?new Date(value*1000).toLocaleString(undefined,{...IST,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' IST':'—';
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const reduced=()=>typeof reducedWorkspaceMotion==='function'&&reducedWorkspaceMotion();
 // The drawer's all-caps label and text close button follow the rest of the app.
 $('projectDrawer')?.querySelector('.eyebrow')?.remove();
 const close=$('closeProjectDrawer');if(close){close.replaceChildren(lucideNode('x'));close.classList.add('pj-icon-button');}

 renderProjectLibrary=function(){
  const target=$('projectList');target.replaceChildren();
  const query=$('projectSearch').value.toLowerCase();
  const shown=projectCatalog.filter(project=>project.name.toLowerCase().includes(query));
  for(const project of shown){
   const total=project.comparisons||0,approved=project.approved||0;
   const button=projectButton('',()=>selectProject(project.id),'pj-library-item');
   button.setAttribute('aria-pressed',String(project.id===activeProject));
   const meter=el('span','pj-meter');const fill=el('i');fill.style.width=(total?approved*100/total:0)+'%';meter.append(fill);
   button.append(el('strong','',project.name),meter,el('span','pj-library-meta',total?`${approved} of ${total} signed off`:'No comparisons yet'));
   target.append(button);
  }
  if(!shown.length)target.append(el('p','pj-library-empty',projectCatalog.length?'No project matches that search.':'No projects yet. Create one to group comparisons of the same data.'));
 };

 function runStrip(runs){
  const section=el('section','pj-runs');section.setAttribute('aria-labelledby','pjRunsTitle');
  const head=el('div','pj-section-head');const title=el('h3','','Differences per run');title.id='pjRunsTitle';
  head.append(title,el('span','pj-section-note',runs.length?`${runs.length===1?'1 completed run':`Last ${runs.length} completed runs`}, oldest first`:''));
  section.append(head);
  if(!runs.length){section.append(el('p','pj-empty-line','Runs appear here once a comparison in this project completes.'));return section;}
  const max=Math.max(1,...runs.map(run=>run.changed_cells||0));
  const days=runs.map(run=>shortDate(run.finished||run.created));
  const label=(run,index)=>days.filter(day=>day===days[index]).length>1?new Date((run.finished||run.created)*1000).toLocaleTimeString(undefined,{...IST,hour:'2-digit',minute:'2-digit'})+' IST':days[index];
  const strip=el('ol','pj-strip');
  runs.forEach((run,index)=>{
   const value=run.changed_cells||0,item=el('li');
   const bar=el('button',`pj-bar ${statusClass[run.audit_status]||''}${index===runs.length-1?' is-latest':''}`);bar.type='button';bar.dataset.record=run.id;
   bar.setAttribute('aria-label',`${run.title}, ${longDate(run.finished||run.created)}: ${number(value)} differences, ${run.audit_status}`);
   const column=el('span','pj-bar-column');const fill=el('span','pj-bar-fill');
   // Linear height, so a near-clean run really looks near clean; the count above keeps small runs readable.
   fill.style.height=Math.max(value?3:1,value*100/max)+'%';
   if(!reduced())fill.style.animationDelay=(index*45)+'ms';
   // Full count on wide screens; a compact one (400K) where bars are narrow.
   const figure=el('span','pj-bar-value');figure.append(el('span','pj-value-full',number(value)),el('span','pj-value-short',new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1}).format(value)));
   column.append(figure,fill);
   bar.append(column,el('span','pj-bar-date',index===runs.length-1?'Latest':label(run,index)));
   bar.addEventListener('click',()=>{const row=$('projectDashboard').querySelector(`tr[data-record="${CSS.escape(run.id)}"]`);if(row){row.scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'});row.classList.remove('is-flash');void row.offsetWidth;row.classList.add('is-flash');}else openProjectAudit(run.id).catch(showError);});
   item.append(bar);strip.append(item);
  });
  section.append(strip);
  return section;
 }

 function signOff(counts,total){
  const section=el('section','pj-signoff');section.setAttribute('aria-label','Sign-off');
  const approved=counts.Approved||0;
  const head=el('div','pj-section-head');head.append(el('h3','','Sign-off'),el('span','pj-section-note',total?`${approved} of ${total} approved`:''));
  const bar=el('div','pj-signoff-bar');bar.setAttribute('role','img');
  bar.setAttribute('aria-label',statusOrder.map(status=>`${status}: ${counts[status]||0}`).join(', '));
  const legend=el('ul','pj-legend');
  for(const status of statusOrder){
   const count=counts[status]||0;
   if(count){const segment=el('span',statusClass[status]);segment.style.flexGrow=String(count);bar.append(segment);}
   const entry=el('li',`${statusClass[status]}${count?'':' is-zero'}`);entry.append(el('span','pj-swatch'),el('span','',status),el('strong','',number(count)));legend.append(entry);
  }
  if(!total)bar.append(el('span','is-empty'));
  section.append(head,bar,legend);
  return section;
 }

 function ledger(detail,offset,deltas){
  const section=el('section','pj-ledger');section.setAttribute('aria-labelledby','pjLedgerTitle');
  const head=el('div','pj-section-head');const title=el('h3','','Runs');title.id='pjLedgerTitle';
  head.append(title,el('span','pj-section-note',detail.total?`${offset+1}–${Math.min(offset+25,detail.total)} of ${detail.total}`:''));
  section.append(head);
  if(!detail.records.length){
   const empty=el('div','pj-ledger-empty');
   empty.append(el('p','','Attach comparisons of this dataset to track their differences and sign-off here.'),projectButton('Attach comparison',()=>showProjectCandidates(),'primary'));
   section.append(empty);return section;
  }
  const scroll=el('div','pj-ledger-scroll');const table=el('table','pj-table');
  const headRow=el('tr');for(const [label,cls] of [['Comparison',''],['Finished',''],['Differences','is-number'],['Since previous run','is-number'],['Sign-off',''],['','pj-col-open']]){const th=el('th',cls,label);th.scope='col';headRow.append(th);}
  const thead=el('thead');thead.append(headRow);const tbody=el('tbody');
  for(const record of detail.records){
   const row=el('tr');row.dataset.record=record.id;
   const name=el('td','pj-name');const review=projectButton('',()=>openProjectAudit(record.id),'pj-name-button');
   review.append(el('strong','',record.title),el('small','',`${record.formats.join(' / ').toUpperCase()} · ${record.state==='complete'?'Complete':record.state}`));
   review.setAttribute('aria-label',`Review ${record.title}`);name.append(review);
   const finished=el('td','pj-date',longDate(record.finished||record.created));
   const differences=el('td','is-number pj-figure',record.changed_cells==null?'—':number(record.changed_cells));
   const change=el('td','is-number');const entry=deltas.get(record.id),delta=entry?.change;
   if(delta===undefined)change.append(el('span','pj-delta is-none','—'));
   else{
    // The change opens the comparison of this run with the one before it.
    const better=delta<0,tag=projectButton('',()=>openRunCompare(entry.previous,record.id),`pj-delta pj-delta-button ${delta===0?'is-flat':better?'is-down':'is-up'}`);
    if(delta===0)tag.textContent='No change';else tag.append(lucideNode(better?'arrow-down':'arrow-up'),document.createTextNode(number(Math.abs(delta))));
    tag.title='Compare with the previous run';tag.setAttribute('aria-label',(delta===0?'No change':`${number(Math.abs(delta))} ${better?'fewer':'more'} differences`)+'. Compare with the previous run');change.append(tag);
   }
   const status=el('td');const pill=projectButton('',()=>openProjectAudit(record.id),`pj-status ${statusClass[record.audit_status]||''}`);pill.textContent=record.audit_status;pill.title='Change sign-off';status.append(pill);
   const open=el('td','pj-col-open');
   if(record.kind!=='json'&&record.source_available!==false&&record.state==='complete'){const button=projectButton('',()=>openJob(record.id),'pj-icon-button');button.append(lucideNode('external-link'));button.setAttribute('aria-label',`Open ${record.title}`);button.title='Open comparison';open.append(button);}
   row.append(name,finished,differences,change,status,open);tbody.append(row);
  }
  table.append(thead,tbody);scroll.append(table);section.append(scroll);
  if(detail.total>25){
   const pager=el('div','pj-pager');
   const previous=projectButton('Previous',()=>selectProject(detail.project.id,Math.max(0,offset-25)));previous.prepend(lucideNode('arrow-left'));previous.disabled=offset===0;
   const next=projectButton('Next',()=>selectProject(detail.project.id,offset+25));next.append(lucideNode('arrow-right'));next.disabled=offset+25>=detail.total;
   pager.append(previous,next);section.append(pager);
  }
  return section;
 }

 // Activity: the project's story on one rail, newest first, grouped by day (IST). Each round's queued/running/finished
 // events become one line, messages read as plain sentences, and an event that belongs to a round links to it.
 const activityCount=(count,word)=>`${number(count)} ${word}${count===1?'':'s'}`;
 const activityDay=date=>date.toLocaleDateString('en-CA',IST);
 const LIFECYCLE=/^Comparison (queued|running|complete|error|cancelled)$/;
 function describeEvent(event,round){
  const message=event.message,name=round?`Round ${round.n}`:'A comparison',state=(message.match(LIFECYCLE)||[])[1];
  if(state==='complete'){
   if(!round)return {kind:'rounds',icon:'circle-check',tone:'cyan',text:'A comparison finished'};
   return round.clean?{kind:'rounds',icon:'circle-check',tone:'green',text:`${name} finished with nothing mismatching`}
    :{kind:'rounds',icon:'triangle-alert',tone:'red',text:`${name} finished with ${activityCount(round.mismatching,'column')} mismatching`};
  }
  if(state==='error')return {kind:'rounds',icon:'circle-x',tone:'red',text:`${name} stopped with an error`};
  if(state==='cancelled')return {kind:'rounds',icon:'circle-x',tone:'muted',text:`${name} was cancelled`};
  if(state)return {kind:'rounds',icon:'loader-circle',tone:'cyan',text:state==='queued'?`${name} is waiting to run`:`${name} is running`};
  if(message==='Comparison attached')return {kind:'rounds',icon:'link',tone:'cyan',text:round?`${name} added to the project`:'A comparison was added'};
  if(message==='Comparison detached')return {kind:'rounds',icon:'package-x',tone:'muted',text:'A comparison was removed from the project'};
  if(message.startsWith('Source files removed'))return {kind:'rounds',icon:'hard-drive',tone:'muted',text:`${name}'s source files were removed; its results are kept`};
  const audit=message.match(/^Audit: ([^·]+?)(?: · (.+))?$/);
  if(audit){const tone={Approved:'green','In review':'amber'}[audit[1]]||'muted';
   return {kind:'reviews',icon:'clipboard-list',tone,text:`${name} marked ${audit[1].toLowerCase()}${audit[2]?' by '+audit[2]:''}`};}
  const signed=message.match(/^Project signed off( with reasons for remaining mismatches| at 100% match)(?: · (.+))?$/);
  if(signed)return {kind:'signoffs',icon:'badge-check',tone:'green',text:`Signed off${signed[1].includes('100%')?' at 100% match':' with reasons for what still mismatches'}${signed[2]?' by '+signed[2]:''}`};
  if(message.startsWith('Project created'))return {kind:'project',icon:'folder-plus',tone:'navy',text:message.includes('template')?'Project created from a template':'Project created'};
  if(message.startsWith('Subproject added: '))return {kind:'project',icon:'folder-plus',tone:'cyan',text:message};
  if(message.startsWith('Date set: ')||message==='Date cleared')return {kind:'rounds',icon:'calendar',tone:'cyan',text:message==='Date cleared'?`${name} uses its run date again`:`${name} dated ${new Date(message.slice(10)+'T00:00:00Z').toLocaleDateString(undefined,{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})}`};
  if(message.startsWith('Imported from'))return {kind:'project',icon:'upload',tone:'navy',text:message};
  if(message.startsWith('Template'))return {kind:'project',icon:'layout-template',tone:'cyan',text:message==='Template removed'?'Template no longer used for new rounds':'Template saved for new rounds'};
  return {kind:'project',icon:'circle',tone:'muted',text:message};
 }
 const ACTIVITY_FILTERS=[['all','All'],['rounds','Rounds'],['reviews','Reviews'],['signoffs','Sign-offs']];
 function openActivity(filter='all'){
  openProjectDrawer('Activity');
  const body=$('projectDrawerBody');body.classList.add('pj-activity-drawer');
  const rounds=new Map((projectDetail.progress?.rounds||[]).map(round=>[round.id,round]));
  // Keep only the newest lifecycle event of each comparison: events arrive newest first.
  const seen=new Set(),items=[];
  for(const event of projectDetail.events){
   if(LIFECYCLE.test(event.message)&&event.record_id){if(seen.has(event.record_id))continue;seen.add(event.record_id);}
   items.push({event,round:rounds.get(event.record_id),results:event.message==='Comparison complete',...describeEvent(event,rounds.get(event.record_id))});
  }
  if(!items.length){
   const empty=el('div','pj-activity-empty');empty.append(el('strong','','Nothing has happened yet'),el('span','','Start round 1 and each step of the project shows up here.'));body.append(empty);return;
  }
  const filters=el('div','pj-activity-filters');filters.setAttribute('role','tablist');filters.setAttribute('aria-label','Show activity');
  for(const [value,label] of ACTIVITY_FILTERS){
   const count=value==='all'?items.length:items.filter(item=>item.kind===value).length;
   const tab=el('button','pj-activity-filter'+(value===filter?' is-active':''));tab.type='button';tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(value===filter));
   tab.append(el('span','',label),el('span','pj-activity-count',number(count)));tab.disabled=!count&&value!=='all';
   tab.dataset.filter=value;tab.addEventListener('click',()=>{openActivity(value);document.querySelector(`#projectDrawer .pj-activity-filter[data-filter="${value}"]`)?.focus();});filters.append(tab);
  }
  body.append(filters);
  const shown=items.filter(item=>filter==='all'||item.kind===filter);
  const today=activityDay(new Date()),yesterday=activityDay(new Date(Date.now()-864e5));
  const heading=at=>{const key=activityDay(new Date(at*1000));return key===today?'Today':key===yesterday?'Yesterday':new Date(at*1000).toLocaleDateString(undefined,{...IST,weekday:'short',day:'numeric',month:'short',year:new Date(at*1000).getFullYear()===new Date().getFullYear()?undefined:'numeric'});};
  const timeline=el('div','pj-timeline');let group=null,label=null;
  for(const item of shown){
   const day=heading(item.event.at);
   if(day!==label){label=day;const section=el('section','pj-day');section.append(el('h3','pj-day-title',day));group=el('ol','pj-day-events');section.append(group);timeline.append(section);}
   const row=el('li','pj-event is-'+item.tone),seal=el('span','pj-event-seal'),copy=el('div','pj-event-copy');
   seal.append(lucideNode(item.icon));
   copy.append(el('p','pj-event-text',item.text));
   // The link sits on the line where a round's results arrived, not on every event of that round.
   if(item.results&&item.round&&item.round.source_available!==false){
    const link=projectButton('',()=>{$('projectDrawer').close();openJob(item.round.id);},'pj-event-round');
    link.append(lucideNode('chart-column'),document.createTextNode(`Open round ${item.round.n}`));copy.append(link);
   }
   const time=el('time','pj-event-time',new Date(item.event.at*1000).toLocaleTimeString(undefined,{...IST,hour:'2-digit',minute:'2-digit'}));
   time.dateTime=new Date(item.event.at*1000).toISOString();time.title=longDate(item.event.at);
   row.append(seal,copy,time);group.append(row);
  }
  body.append(timeline);
  if(projectDetail.events.length>=100)body.append(el('p','pj-activity-note','Showing the latest 100 events.'));
 }

 // Compare runs: what changed between two runs of this project. Totals first, then the columns that got better or
 // worse, then the cells themselves (new, resolved, changed values, still mismatching). It replaces the dashboard
 // until Back is pressed; the server pairs cells by key and column and keeps the result with the later run.
 const cellTabs=[['new','New mismatches'],['resolved','Resolved'],['changed','Values changed'],['same','Still mismatching']];
 const totalsShown=[['changed_cells','Differences','lower'],['changed_rows','Keys with differences','lower'],['equal_rows','Matching keys','higher'],['left_only','Only in File 1','lower'],['right_only','Only in File 2','lower']];
 let compareState=null;
 function deltaTag(before,after,better){
  if(before==null||after==null)return el('span','pj-delta is-none','—');
  const change=after-before;if(!change)return el('span','pj-delta is-flat','No change');
  const good=better==='higher'?change>0:better==='lower'?change<0:null;
  const tag=el('span','pj-delta '+(good===null?'is-flat':good?'is-down':'is-up'));
  tag.append(lucideNode(change<0?'arrow-down':'arrow-up'),document.createTextNode(number(Math.abs(change))));return tag;
 }
 // Runs are numbered oldest first, as reviewers talk about them ("run 7 against run 8"); seconds are added
 // when two runs finished in the same minute.
 function runLabels(runs){
  const minute=run=>longDate(run.finished),seen=new Map();for(const run of runs)seen.set(minute(run),(seen.get(minute(run))||0)+1);
  return new Map(runs.map((run,index)=>{const when=seen.get(minute(run))>1?new Date(run.finished*1000).toLocaleString(undefined,{...IST,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}):minute(run);
   return [run.id,`Run ${index+1} · ${when} · ${number(run.changed_cells||0)} differences`];}));
 }
 async function openRunCompare(base='',target='',status='new',column='',offset=0,focusCells=false){
  compareState={base,target,status,column,offset};
  const dashboard=$('projectDashboard');
  if(!dashboard.querySelector('.pj-compare')){dashboard.replaceChildren(el('p','pj-compare-loading','Comparing runs…'));}
  else dashboard.querySelector('.pj-compare')?.classList.add('is-loading');
  const params=new URLSearchParams({status,column,offset:String(offset)});if(base)params.set('base',base);if(target)params.set('target',target);
  let data;
  try{data=await api(`/api/projects/${activeProject}/compare?${params}`);}
  catch(error){dashboard.querySelector('.pj-compare')?.classList.remove('is-loading');throw error;}
  compareState={...compareState,base:data.base,target:data.target,data};
  renderCompare(data);
  if(focusCells)dashboard.querySelector('.pj-compare-cells')?.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});
 }
 function renderCompare(data){
  const dashboard=$('projectDashboard'),view=el('div','pj-compare'),runs=new Map(data.runs.map(run=>[run.id,run]));
  const back=projectButton('',()=>selectProject(activeProject,projectOffset),'pj-back');back.append(lucideNode('arrow-left'),document.createTextNode('Back to '+(projectDetail?.project?.name||'project')));
  const header=el('div','pj-head'),titles=el('div','pj-titles');
  titles.append(el('h2','','Compare runs'),el('p','pj-description','What changed between two runs of this project: totals, columns and the mismatching cells themselves.'));
  header.append(titles);
  // Run pickers: From (the earlier run) and To.
  const picker=el('div','pj-compare-pick'),labels=runLabels(data.runs);
  const choose=(label,value,other)=>{const wrap=el('label','pj-compare-run'),select=el('select');wrap.append(el('span','',label),select);
   for(const run of data.runs){const option=new Option(labels.get(run.id),run.id);option.disabled=run.id===other;select.add(option);}select.value=value;return {wrap,select};};
  const from=choose('From',data.base,data.target),to=choose('To',data.target,data.base);
  const swap=projectButton('',()=>openRunCompare(data.target,data.base),'pj-icon-button');swap.append(lucideNode('arrow-left-right'));swap.title='Swap runs';swap.setAttribute('aria-label','Swap runs');
  from.select.addEventListener('change',()=>openRunCompare(from.select.value,to.select.value).catch(showError));
  to.select.addEventListener('change',()=>openRunCompare(from.select.value,to.select.value).catch(showError));
  const arrow=el('span','pj-compare-arrow');arrow.append(lucideNode('arrow-right'));
  picker.append(from.wrap,arrow,to.wrap,swap);
  view.append(back,header,picker);
  if((runs.get(data.base)?.finished||0)>(runs.get(data.target)?.finished||0))view.append(el('p','pj-compare-hint','From is the later run here, so the changes read backwards in time.'));
  if(data.settings.length){
   const notice=el('div','pj-compare-notice'),text=el('div'),list=el('ul');
   notice.append(lucideNode('triangle-alert'),text);
   text.append(el('strong','','Settings changed between these runs'),el('p','','Some differences may come from the settings rather than the data.'),list);
   for(const change of data.settings)list.append(el('li','',change));
   view.append(notice);
  }
  // Totals.
  const totals=el('section','pj-compare-totals');totals.setAttribute('aria-label','Totals');
  for(const [field,label,better] of totalsShown){
   const count=data.counts[field]||{},cell=el('div','pj-compare-total');
   const values=el('span','pj-compare-values');values.append(el('span','',count.base==null?'—':number(count.base)),lucideNode('arrow-right'),el('strong','',count.target==null?'—':number(count.target)));
   cell.append(el('span','pj-compare-label',label),values,deltaTag(count.base,count.target,better));totals.append(cell);
  }
  view.append(totals);
  if(data.cells){
   const keys=el('p','pj-compare-keys');
   keys.textContent=`${number(data.cells.new_keys)} ${data.cells.new_keys===1?'key now mismatches':'keys now mismatch'} that did not before; ${number(data.cells.resolved_keys)} ${data.cells.resolved_keys===1?'key no longer mismatches':'keys no longer mismatch'}.`;
   view.append(keys);
  }
  view.append(columnSection(data),cellSection(data));
  dashboard.replaceChildren(view);
 }
 // Columns: mismatches per column in both runs, with the change as a bar either side of a centre line.
 let columnFilter='changed',columnLimit=25;
 function columnSection(data){
  const section=el('section','pj-compare-columns');section.setAttribute('aria-labelledby','pjCompareColumns');
  const byColumn=data.cells?.by_column||{};
  const rows=data.columns.map(item=>({...item,change:(item.target||0)-(item.base||0),fresh:byColumn[item.column]?.new||0,resolved:byColumn[item.column]?.resolved||0,altered:byColumn[item.column]?.changed||0}));
  const groups={changed:rows.filter(row=>row.change||row.fresh||row.resolved||row.altered),worse:rows.filter(row=>row.change>0),better:rows.filter(row=>row.change<0),all:rows};
  const head=el('div','pj-section-head'),title=el('h3','','Columns');title.id='pjCompareColumns';
  const filters=el('div','pj-segmented');filters.setAttribute('role','group');filters.setAttribute('aria-label','Show columns');
  for(const [name,label] of [['changed','Changed'],['worse','Worse'],['better','Better'],['all','All']]){
   const button=projectButton('',()=>{columnFilter=name;columnLimit=25;section.replaceWith(columnSection(data));},'');button.setAttribute('aria-pressed',String(columnFilter===name));
   button.append(document.createTextNode(label),el('span','pj-segment-count',number(groups[name].length)));filters.append(button);
  }
  head.append(title,filters);section.append(head);
  const shown=groups[columnFilter].sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)||(b.fresh+b.resolved+b.altered)-(a.fresh+a.resolved+a.altered)||a.column.localeCompare(b.column));
  if(!shown.length){section.append(el('p','pj-empty-line',columnFilter==='all'?'No compared columns.':'No column changed in this way between the two runs.'));return section;}
  const widest=Math.max(1,...shown.map(row=>Math.abs(row.change)));
  const scroll=el('div','pj-ledger-scroll'),table=el('table','pj-table pj-compare-table'),headRow=el('tr');
  const cellsShown=!!data.cells;
  for(const [label,cls] of [['Column',''],['From','is-number'],['To','is-number'],['Change','pj-change-col'],...(cellsShown?[['New','is-number'],['Resolved','is-number'],['Values changed','is-number']]:[])]){const th=el('th',cls,label);th.scope='col';headRow.append(th);}
  const thead=el('thead');thead.append(headRow);const tbody=el('tbody');
  for(const row of shown.slice(0,columnLimit)){
   const tr=el('tr'),name=el('td','pj-compare-column');
   const first=row.fresh?'new':row.resolved?'resolved':row.altered?'changed':'same';
   const pick=projectButton(row.column,()=>openRunCompare(compareState.base,compareState.target,first,row.column,0,true),'pj-name-button');
   pick.title=cellsShown?`Show the cells of ${row.column}`:row.column;pick.disabled=!cellsShown;name.append(pick);
   const bar=el('td','pj-change-col'),track=el('span','pj-change'),fill=el('i',row.change>0?'is-worse':'is-better');
   fill.style.width=(Math.abs(row.change)*50/widest)+'%';track.append(fill);
   const holder=el('div','pj-change-cell');holder.append(track,el('span','pj-change-value'+(row.change>0?' is-worse':row.change<0?' is-better':''),row.change?(row.change>0?'+':'−')+number(Math.abs(row.change)):'0'));bar.append(holder);
   tr.append(name,el('td','is-number',row.base==null?'—':number(row.base)),el('td','is-number pj-figure',row.target==null?'—':number(row.target)),bar);
   if(cellsShown)tr.append(el('td','is-number',number(row.fresh)),el('td','is-number',number(row.resolved)),el('td','is-number',number(row.altered)));
   tbody.append(tr);
  }
  table.append(thead,tbody);scroll.append(table);section.append(scroll);
  if(shown.length>columnLimit){const more=projectButton(`Show ${number(Math.min(25,shown.length-columnLimit))} more of ${number(shown.length-columnLimit)}`,()=>{columnLimit+=25;section.replaceWith(columnSection(data));},'subtle pj-more');section.append(more);}
  return section;
 }
 // Cells: one tab per kind of change, filtered to a column when one is chosen above.
 function cellSection(data){
  const section=el('section','pj-compare-cells');section.setAttribute('aria-labelledby','pjCompareCells');
  const head=el('div','pj-section-head'),title=el('h3','','Cells');title.id='pjCompareCells';head.append(title);section.append(head);
  if(!data.cells){section.append(el('p','pj-empty-line',data.cells_unavailable));return section;}
  const cells=data.cells,column=cells.column;
  head.append(el('span','pj-section-note',column?`In ${column}`:'All columns'));
  const tabs=el('div','pj-compare-tabs');tabs.setAttribute('role','tablist');
  for(const [status,label] of cellTabs){
   const count=column?(cells.by_column[column]?.[status]||0):cells.totals[status];
   const tab=projectButton('',()=>openRunCompare(compareState.base,compareState.target,status,column),'pj-compare-tab');
   tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(cells.status===status));
   tab.append(document.createTextNode(label),el('span','pj-segment-count',number(count)));tabs.append(tab);
  }
  section.append(tabs);
  if(column){const chip=projectButton('',()=>openRunCompare(compareState.base,compareState.target,cells.status,''),'pj-filter-chip');chip.append(document.createTextNode('Column: '+column),lucideNode('x'));chip.setAttribute('aria-label','Show all columns');section.append(chip);}
  if(!cells.cells.length){section.append(el('p','pj-empty-line',{new:'No new mismatches.',resolved:'Nothing was resolved.',changed:'No mismatch changed its values.',same:'No mismatch carried over unchanged.'}[cells.status]));return section;}
  const pair=values=>{const box=el('span','pj-pair');if(!values){box.append(el('span','pj-pair-none',cells.status==='new'?'Matched':'Now matches'));return box;}
   const [left,right]=values;box.append(el('span','pj-v is-left',left===''?'(empty)':left),lucideNode('arrow-right'),el('span','pj-v is-right',right===''?'(empty)':right));box.title=`File 1: ${left}\nFile 2: ${right}`;return box;};
  const scroll=el('div','pj-ledger-scroll'),table=el('table','pj-table pj-cell-table'),headRow=el('tr');
  for(const label of ['Key','Column','From run (File 1 → File 2)','To run (File 1 → File 2)']){const th=el('th','',label);th.scope='col';headRow.append(th);}
  const thead=el('thead');thead.append(headRow);const tbody=el('tbody');
  for(const cell of cells.cells){
   const tr=el('tr'),key=Array.isArray(cell.key)?cell.key.join(' · '):String(cell.key);
   const before=el('td'),after=el('td');before.append(pair(cell.base));after.append(pair(cell.target));
   tr.append(el('td','pj-mono',key),el('td','pj-mono',cell.column),before,after);tbody.append(tr);
  }
  table.append(thead,tbody);scroll.append(table);section.append(scroll);
  if(cells.total>cells.page_size){
   const pager=el('div','pj-pager'),range=el('span','pj-section-note',`${number(cells.offset+1)}–${number(Math.min(cells.offset+cells.page_size,cells.total))} of ${number(cells.total)}`);
   const previous=projectButton('Previous',()=>openRunCompare(compareState.base,compareState.target,cells.status,column,Math.max(0,cells.offset-cells.page_size),true));previous.prepend(lucideNode('arrow-left'));previous.disabled=cells.offset===0;
   const next=projectButton('Next',()=>openRunCompare(compareState.base,compareState.target,cells.status,column,cells.offset+cells.page_size,true));next.append(lucideNode('arrow-right'));next.disabled=cells.offset+cells.page_size>=cells.total;
   pager.append(range,previous,next);section.append(pager);
  }
  return section;
 }

 // The rounds page (below) opens Compare runs and Activity from its own buttons.
 window.pjOpenRunCompare=openRunCompare;window.pjOpenActivity=openActivity;
 selectProject=async function(identity,offset=0){
  activeProject=identity;projectOffset=offset;renderProjectLibrary();
  const detail=await api('/api/projects/'+identity+'?offset='+offset);if(activeProject!==identity)return;projectDetail=detail;
  const dashboard=$('projectDashboard');dashboard.replaceChildren();
  const runs=detail.trend||[];
  // Change against the previous completed run, in finishing order.
  const deltas=new Map();runs.forEach((run,index)=>{if(index)deltas.set(run.id,{change:(run.changed_cells||0)-(runs[index-1].changed_cells||0),previous:runs[index-1].id});});
  // A div, not a header element: the page has global styles for header elements.
  const header=el('div','pj-head');const titles=el('div','pj-titles');
  titles.append(el('h2','',detail.project.name),el('p','pj-description',detail.project.description||'Group comparisons of the same data to follow their differences and sign-off.'));
  const actions=el('div','pj-head-actions');actions.id='projectAttachAction';
  const activity=projectButton('Activity',openActivity);activity.prepend(lucideNode('history'));
  const attach=projectButton('Attach comparison',()=>showProjectCandidates(),'primary');attach.prepend(lucideNode('plus'));
  const compare=projectButton('Compare runs',()=>openRunCompare());compare.prepend(lucideNode('git-compare-arrows'));
  compare.hidden=runs.length<2;compare.title='See what changed between two runs';
  actions.append(activity,compare,attach);header.append(titles,actions);
  const approved=detail.audit_counts.Approved||0,latest=detail.latest;
  const summary=el('p','pj-summary');
  summary.textContent=!detail.total?'No comparisons attached yet.':
   `${number(detail.total)} ${detail.total===1?'comparison':'comparisons'}, ${number(approved)} signed off.`+(latest?` The latest run found ${number(latest.changed_cells||0)} ${latest.changed_cells===1?'difference':'differences'}.`:'');
  dashboard.append(header,summary,runStrip(runs),signOff(detail.audit_counts,detail.total),ledger(detail,offset,deltas));
  dashboard.scrollTop=0;
 };
 // The page's own title and the panel's repeated heading: keep the actions, drop the duplicate words.
 // New project and Refresh move into the project list's header; the panel's own title row then goes.
 const panelTitle=panelRoot?.querySelector(':scope > .section-title'),library=panelRoot?.querySelector('.project-library');
 if(panelTitle&&library){
  const refresh=$('refreshProjects'),create=$('createProject'),top=el('div','pj-library-head');
  refresh.classList.add('pj-icon-button');refresh.replaceChildren(lucideNode('refresh-cw'));refresh.title='Refresh projects';
  create.classList.add('pj-icon-button','pj-create');create.replaceChildren(lucideNode('plus'));create.setAttribute('aria-label','New project');create.title='New project';
  top.append(el('h2','','Projects'),refresh,create);
  library.prepend(top);panelTitle.hidden=true;
 }
}

// Recompare dialog, laid out like the Keys & scope page and the Comparison rules drawer. Apply sits in the header
// beside close, the plan reads under the header, each tab shows its count and a summary strip repeats the Keys &
// scope page. Keys & scope edits the draft with searchable checkbox lists, overrides are added inline, and
// comparison rules are built inline with the drawer's own two-step builder, which moves into the tab while the
// dialog is open and back into the drawer when it closes. The draft, plan check and Apply flow are unchanged.
{
 const dialog=$('rerunDialog'),heading=dialog.querySelector('.drawer-heading'),tabs=dialog.querySelector('.rerun-tabs'),start=$('startRerun'),close=$('closeRerun');
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const plural=(count,word)=>`${number(count)} ${word}${count===1?'':'s'}`;
 dialog.classList.add('rc');
 // Header: title with its icon, then Apply and close on the right.
 const titleBox=heading.firstElementChild,titleRow=el('div','rc-title');
 titleRow.append(lucideNode('list-restart'),$('rerunTitle'));titleBox.prepend(titleRow);
 titleBox.querySelector('p').textContent='Change exclusions, overrides or rules. Your original results are kept.';
 const actions=el('div','rc-actions');actions.append(start,close);heading.append(actions);
 // The plan says what Apply will do; errors read right under it.
 heading.after($('rerunError'));
 const counts={};
 for(const name of ['overrides','rules']){counts[name]=el('span','rc-count');$('rerun-tab-'+name).append(counts[name]);}
 // The scope summary is no longer shown in this dialog; syncSummary still keeps the tab counts current.
 const summary=el('div','ds-scope-summary rc-summary');
 dialog.querySelector('.rerun-footer').hidden=true;

 const card=(title,sub,extra)=>{const box=el('section','rc-card'),head=el('div','rc-card-head'),text=el('div');text.append(el('h3','',title));if(sub)text.append(el('p','',sub));head.append(text);if(extra)head.append(extra);box.append(head);return box;};
 const iconButton=(icon,label,danger)=>{const button=el('button','rc-icon-btn'+(danger?' is-danger':''));button.type='button';button.title=label;button.setAttribute('aria-label',label);button.append(lucideNode(icon));return button;};
 const searchBox=(placeholder,label)=>{const wrap=el('div','rc-search'),input=el('input');input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',label);wrap.append(lucideNode('search'),input);return {wrap,input};};
 const valueColumns=()=>job.columns.filter(column=>!rerunDraft.keys.includes(column)&&!rerunDraft.ignore_columns.includes(column));
 // Comma-separated keys, or JSON tuples for composite keys; -1 when the JSON cannot be read.
 function keyCount(text){
  const value=(text||'').trim();if(!value)return 0;
  if(value.startsWith('[')){for(const candidate of [value,'['+value+']']){try{const parsed=JSON.parse(candidate);if(Array.isArray(parsed)&&parsed.every(Array.isArray))return parsed.length;}catch(error){}}return -1;}
  return value.split(',').filter(part=>part.trim()).length;
 }
 // Rules with identical settings read as one row: "balance, credit_limit · Number · ± 0.01".
 function ruleGroups(rules){
  const groups=new Map();
  for(const rule of rules){const {column,...settings}=rule,id=JSON.stringify(Object.keys(settings).sort().map(name=>[name,settings[name]]));if(!groups.has(id))groups.set(id,{settings:rule,columns:[]});groups.get(id).columns.push(column);}
  return [...groups.values()];
 }

 function syncSummary(){
  if(!rerunDraft||!job?.columns)return;
  summary.replaceChildren();
  const block=(label,content)=>{const item=el('div','ds-summary-item');item.append(el('span','ds-summary-label',label),content);summary.append(item);};
  const keyLine=el('span','ds-summary-value');
  rerunDraft.keys.forEach((key,i)=>{if(i)keyLine.append(el('span','ds-summary-plus','+'));keyLine.append(el('span','ds-chip is-key',key));});
  keyLine.append(lucideNode('lock','rc-lock'));block('Match on',keyLine);
  block('Ignored',el('strong','',plural(rerunDraft.ignore_columns.length,'column')));
  const containers=rerunDraft.ignore_container_ids.length,manual=keyCount(rerunDraft.ignore_keys);
  const parts=[containers&&plural(containers,'container'),manual>0&&plural(manual,'typed key')].filter(Boolean);
  block('Excluded keys',el('strong','',parts.join(' + ')||'None'));
  block('Compared',el('strong','',`${number(valueColumns().length)} of ${number(job.columns.length)} columns`));
  counts.overrides.textContent=rerunDraft.value_overrides.length||'';
  counts.rules.textContent=ruleGroups(rerunDraft.comparison_rules).length||'';
 }

 // Keys & scope.
 let ignorePage=0;const PAGE=100;
 function renderScope(){
  const box=$('rerun-scope');box.replaceChildren();
  // Match keys: one compact row, so the lists below get the height.
  const locked=el('span','rc-locked');locked.append(lucideNode('lock'),document.createTextNode('Locked'));
  locked.title='Keys are fixed for a recompare. Start a new comparison to change them.';
  const keysCard=el('section','rc-card rc-wide rc-keys'),keyChips=el('div','rc-chips');
  for(const key of rerunDraft.keys)keyChips.append(el('span','ds-chip is-key',key));
  keysCard.append(el('h3','','Match keys'),keyChips,el('p','','Fixed for a recompare. Start a new comparison to change them.'),locked);
  // Ignore columns: a searchable, paged checkbox list.
  const ignoredPill=el('span','rc-pill is-accent'),ignoreCard=card('Ignore columns','Left out of the value comparison.',ignoredPill);
  const search=searchBox('Find a column','Find a column to ignore'),list=el('div','rc-check-list');list.setAttribute('role','group');list.setAttribute('aria-label','Columns to ignore');
  const pager=el('div','rc-pager'),range=el('span'),buttons=el('div'),previous=el('button','subtle','Previous'),next=el('button','subtle','Next');
  previous.type=next.type='button';buttons.append(previous,next);pager.append(range,buttons);
  ignoreCard.append(search.wrap,list,pager);
  function paint(){
   const query=search.input.value.toLowerCase(),shown=job.columns.filter(column=>!rerunDraft.keys.includes(column)&&column.toLowerCase().includes(query));
   const pages=Math.max(1,Math.ceil(shown.length/PAGE));ignorePage=Math.min(ignorePage,pages-1);
   list.replaceChildren();
   for(const column of shown.slice(ignorePage*PAGE,ignorePage*PAGE+PAGE)){
    const label=el('label','rc-check'),input=el('input');input.type='checkbox';input.value=column;input.checked=rerunDraft.ignore_columns.includes(column);label.classList.toggle('is-selected',input.checked);
    input.addEventListener('change',()=>{
     const ignored=new Set(rerunDraft.ignore_columns);if(input.checked)ignored.add(column);else ignored.delete(column);
     rerunDraft.ignore_columns=job.columns.filter(name=>ignored.has(name));label.classList.toggle('is-selected',input.checked);
     ignoredPill.textContent=`${number(rerunDraft.ignore_columns.length)} ignored`;syncSummary();
    });
    label.append(input,el('span','',column));list.append(label);
   }
   if(!shown.length)list.append(el('p','rc-empty','No columns match this search.'));
   range.textContent=shown.length?`${number(ignorePage*PAGE+1)}–${number(Math.min(shown.length,ignorePage*PAGE+PAGE))} of ${number(shown.length)}`:'No columns';
   previous.disabled=ignorePage===0;next.disabled=ignorePage>=pages-1;
   ignoredPill.textContent=`${number(rerunDraft.ignore_columns.length)} ignored`;
  }
  // Searching filters the list only; it is not a draft change, so it does not re-check the plan.
  search.input.addEventListener('input',event=>{event.stopPropagation();ignorePage=0;paint();});
  previous.addEventListener('click',()=>{ignorePage--;paint();list.scrollTop=0;});next.addEventListener('click',()=>{ignorePage++;paint();list.scrollTop=0;});
  paint();
  // Exclude keys: typed keys and saved containers.
  const excludedPill=el('span','rc-pill'),excludeCard=card('Exclude keys','Rows with these keys are skipped in both files.',excludedPill);
  const typed=el('label','rc-field'),area=el('textarea'),hint=el('small','rc-hint');
  area.rows=3;area.value=rerunDraft.ignore_keys||'';area.placeholder='AC0000017, AC0000233';area.spellcheck=false;
  typed.append(el('span','','Keys to exclude'),area,hint);
  const containerList=el('div','rc-containers');
  function syncExcluded(){
   const manual=keyCount(rerunDraft.ignore_keys),chosen=keyContainers.filter(item=>rerunDraft.ignore_container_ids.includes(item.id));
   hint.textContent=manual<0?'Check the JSON format for composite keys.':manual?`${plural(manual,'key')} typed. Comma separated; JSON tuples for composite keys.`:'Comma separated. Use JSON tuples for composite keys.';
   hint.classList.toggle('is-error',manual<0);
   const total=Math.max(0,manual)+chosen.reduce((sum,item)=>sum+(item.keys?.length??Math.max(0,keyCount(item.values))),0);
   excludedPill.textContent=plural(total,'key');syncSummary();
  }
  area.addEventListener('input',()=>{rerunDraft.ignore_keys=area.value;syncExcluded();});
  for(const item of keyContainers){
   const row=el('label','rc-container'),input=el('input'),text=el('span','rc-container-text'),size=item.keys?.length??Math.max(0,keyCount(item.values));
   input.type='checkbox';input.checked=rerunDraft.ignore_container_ids.includes(item.id);row.classList.toggle('is-selected',input.checked);
   text.append(el('strong','',item.name),el('small','',item.reason||''));
   input.addEventListener('change',()=>{rerunDraft.ignore_container_ids=rerunDraft.ignore_container_ids.filter(id=>id!==item.id);if(input.checked)rerunDraft.ignore_container_ids.push(item.id);row.classList.toggle('is-selected',input.checked);syncExcluded();});
   row.append(input,text,el('span','rc-container-size',plural(size,'key')));containerList.append(row);
  }
  if(!keyContainers.length)containerList.append(el('p','rc-empty','No saved containers. Create them on the Key containers page.'));
  excludeCard.append(typed,el('span','rc-field-label','Saved containers'),containerList);
  syncExcluded();
  box.append(keysCard,ignoreCard,excludeCard);
 }

 // Value overrides: add inline, list below.
 let overrideColumn;
 function fillOverrideColumns(){
  if(!overrideColumn)return;const previous=overrideColumn.value;overrideColumn.replaceChildren(new Option('Choose a column',''));
  for(const column of valueColumns())overrideColumn.add(new Option(column,column));
  if([...overrideColumn.options].some(option=>option.value===previous))overrideColumn.value=previous;
 }
 function renderOverrides(){
  const box=$('rerun-overrides');box.replaceChildren();
  const addCard=card('Add a value override','Treat one pair of values as equal in a column, for example ACTIVE in File 1 and A in File 2.');
  const form=el('div','rc-override-form'),field=(label,control)=>{const wrap=el('label','rc-field');wrap.append(el('span','',label),control);return wrap;};
  overrideColumn=el('select');const left=el('input'),right=el('input'),add=el('button','subtle rc-add'),note=el('p','rc-note');
  left.placeholder='Value in File 1';right.placeholder='Value in File 2';add.type='button';add.append(lucideNode('plus'),document.createTextNode('Add'));
  const arrow=el('span','rc-arrow');arrow.append(lucideNode('arrow-right'));
  form.append(field('Column',overrideColumn),field('File 1 value',left),arrow,field('File 2 value',right),add);
  // Typing in the form is not a draft change until the override is added.
  form.addEventListener('input',event=>event.stopPropagation());form.addEventListener('change',event=>event.stopPropagation());
  add.addEventListener('click',()=>{
   const rule={column:overrideColumn.value,left:left.value,right:right.value};note.textContent='';note.dataset.tone='error';
   if(!rule.column){note.textContent='Choose a column first.';overrideColumn.focus();return;}
   if(rerunDraft.value_overrides.some(item=>item.column===rule.column&&item.left===rule.left&&item.right===rule.right)){note.textContent='This override is already in the list.';return;}
   rerunDraft.value_overrides.push(rule);left.value=right.value='';note.dataset.tone='success';note.textContent=`Override added to ${rule.column}.`;
   renderOverrideRows();syncSummary();scheduleReviewPlan();left.focus();
  });
  addCard.append(form,note);fillOverrideColumns();
  const listPill=el('span','rc-pill is-accent'),listCard=card('Overrides in this recompare','',listPill),list=el('div','rc-table-wrap');list.id='rerun-overrides-list';list.dataset.pill='';
  listCard.append(list,el('p','rc-footnote','Overrides apply only to compared value columns. Keys and ignored columns are never changed.'));
  box.append(addCard,listCard);renderOverrideRows();
 }
 function renderOverrideRows(){
  const list=$('rerun-overrides-list');if(!list||!rerunDraft)return;list.replaceChildren();
  const pill=list.closest('.rc-card')?.querySelector('.rc-pill');if(pill)pill.textContent=plural(rerunDraft.value_overrides.length,'override');
  if(!rerunDraft.value_overrides.length){list.append(el('p','rc-empty','No overrides yet. Add one above to accept a known value difference.'));return;}
  const table=el('table','rc-table'),head=el('tr');
  for(const label of ['Column','File 1 value','','File 2 value',''])head.append(el('th','',label));
  table.append(el('thead'));table.tHead.append(head);const body=el('tbody');table.append(body);
  const value=(text,side)=>{const span=el('span','rc-value is-'+side+(text===''?' is-empty':''),text===''?'(empty)':text);span.title=text;return span;};
  rerunDraft.value_overrides.forEach((rule,index)=>{
   const row=el('tr'),name=el('td','rc-mono',rule.column),from=el('td'),arrow=el('td','rc-arrow-cell'),to=el('td'),remove=el('td','rc-cell-action');
   from.append(value(rule.left,'before'));arrow.append(lucideNode('arrow-right'));to.append(value(rule.right,'after'));
   const button=iconButton('trash-2','Remove override for '+rule.column,true);
   button.addEventListener('click',()=>{rerunDraft.value_overrides.splice(index,1);renderOverrideRows();syncSummary();scheduleReviewPlan();});
   remove.append(button);row.append(name,from,arrow,to,remove);body.append(row);
  });
  list.append(table);
 }

 // Comparison rules: the drawer's builder, laid out as two step cards inside the tab.
 const builder=document.querySelector('#comparisonRulesDrawer .comparison-rule-builder');
 let builderHome=null,builderChildren=null,editing=null,backup=null,eligibleKey='';
 const ruleNote=el('p','rc-note');
 const inline=()=>dialog.open&&!!builder?.closest('#rerunDialog');
 function renderRulesTab(){
  const box=$('rerun-rules');box.replaceChildren();box.classList.add('ds-drawer');
  const pill=el('span','rc-pill is-accent'),listCard=card('Rules in this recompare','',pill),list=el('div','rc-rule-list');list.id='rerun-rules-list';
  listCard.append(list,ruleNote);box.append(listCard);
  if(builder){
   if(!builderHome){builderHome={parent:builder.parentNode,next:builder.nextSibling};builderChildren=[...builder.children];}
   const heads=builderChildren.filter(child=>child.classList.contains('ds-step-head')),split=builderChildren.indexOf(heads[1]);
   const first=el('div','rc-step'),second=el('div','rc-step');
   first.append(...builderChildren.slice(0,split<0?builderChildren.length:split));if(split>=0)second.append(...builderChildren.slice(split));
   builder.replaceChildren(first,second);box.append(builder);
  }
  eligibleKey='';prepareRules();
 }
 // Same set-up as opening the drawer for a recompare, without opening it.
 function prepareRules(){
  ruleEditorMode='rerun';
  if(!builder)return renderRuleRows();
  const allowed=eligibleRuleColumns(),key=allowed.join('\u0001');if(key===eligibleKey)return;eligibleKey=key;
  ruleEditorDraft=structuredClone(rerunDraft.comparison_rules).filter(rule=>allowed.includes(rule.column));editing=backup=null;
  const choices=$('ruleColumnChoices');choices.replaceChildren();
  for(const column of allowed){const label=el('label'),input=el('input'),name=el('span','',column);input.type='checkbox';input.value=column;input.addEventListener('change',renderRuleColumnChoices);label.title=column;label.append(input,name);choices.append(label);}
  $('ruleTargetScope').value='selected';$('ruleTargetScope').dispatchEvent(new Event('change'));$('ruleColumnSearch').value='';
  clearRuleBuilder();renderRuleColumnChoices();ruleNote.textContent='';renderRuleEditor();
  // Before the dialog opens the editor hook does not run, so the list is drawn here as well.
  if(!inline()){rerunDraft.comparison_rules=structuredClone(ruleEditorDraft);renderRuleRows();}
 }
 function renderRuleRows(){
  const list=$('rerun-rules-list');if(!list||!rerunDraft)return;list.replaceChildren();
  const groups=ruleGroups(rerunDraft.comparison_rules),pill=list.closest('.rc-card')?.querySelector('.rc-pill');
  if(pill)pill.textContent=plural(groups.length,'rule');
  if(!groups.length){list.append(el('p','rc-empty','No rules yet. Values are compared as exact text.'));return;}
  for(const group of groups){
   const row=el('div','rc-rule-row'),columns=el('span','rc-rule-columns',group.columns.join(', ')),tags=el('span','rc-tags'),buttons=el('span','rc-row-actions');
   columns.title=group.columns.join(', ');tags.setAttribute('aria-label',ruleDescription(group.settings));
   for(const text of ruleChips(group.settings))tags.append(el('span','rc-tag',text));
   const edit=iconButton('pencil','Edit rules for '+group.columns.join(', ')),remove=iconButton('trash-2','Remove rules for '+group.columns.join(', '),true);
   edit.addEventListener('click',()=>editGroup(group));
   remove.addEventListener('click',()=>{ruleEditorDraft=ruleEditorDraft.filter(rule=>!group.columns.includes(rule.column));renderRuleEditor();});
   buttons.append(edit,remove);row.append(lucideNode('columns-3'),columns,tags,buttons);list.append(row);
  }
 }
 // Editing loads a row's columns and settings into the builder; adding then replaces that row's rules.
 function editGroup(group){
  const rule=group.settings;clearRuleBuilder();
  $('ruleTargetScope').value='selected';$('ruleTargetScope').dispatchEvent(new Event('change'));$('ruleColumnSearch').value='';
  for(const input of $('ruleColumnChoices').querySelectorAll('input'))input.checked=group.columns.includes(input.value);
  $('ruleTrim').checked=!!rule.trim;$('ruleCase').checked=!!rule.ignore_case;
  const sameNumber=rule.tolerance!==undefined&&Number(rule.tolerance)===0;$('ruleNumericFormat').checked=sameNumber;$('ruleNumericFormat').dispatchEvent(new Event('change'));
  if(rule.tolerance!==undefined&&!sameNumber)$('ruleTolerance').value=rule.tolerance;
  if(rule.left_date_format){$('ruleDateLeft').value=rule.left_date_format;$('ruleDateRight').value=rule.right_date_format||'';}
  if($('ruleType')&&rule.type){$('ruleType').value=rule.type;$('ruleType').dispatchEvent(new Event('change'));if(rule.scale!==undefined&&$('ruleScale'))$('ruleScale').value=rule.scale;if(rule.timezone&&$('ruleTimezone'))$('ruleTimezone').value=rule.timezone;}
  renderRuleColumnChoices();editing=group.columns;
  ruleNote.dataset.tone='info';ruleNote.textContent=`Editing ${group.columns.join(', ')}. Change the settings below, then add the rules again to replace them.`;
  builder.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 // While editing, the row's old rules are set aside so the new settings replace them instead of merging.
 $('addValueRule').addEventListener('click',()=>{if(!inline()||!editing)return;backup=ruleEditorDraft;ruleEditorDraft=ruleEditorDraft.filter(rule=>!editing.includes(rule.column));},{capture:true});
 const baseRenderRuleEditor=renderRuleEditor;
 renderRuleEditor=function(){
  baseRenderRuleEditor();if(!inline())return;
  editing=backup=null;rerunDraft.comparison_rules=structuredClone(ruleEditorDraft);renderRuleRows();syncSummary();scheduleReviewPlan();
 };
 const baseRuleStatus=ruleStatus;
 ruleStatus=function(text,tone='error'){
  baseRuleStatus(text,tone);if(!inline())return;
  if(tone==='error'&&backup){ruleEditorDraft=backup;backup=null;}
  ruleNote.dataset.tone=tone;ruleNote.textContent=text.replace(' Apply to save this configuration.',' They are part of this recompare.');
 };
 dialog.addEventListener('close',()=>{
  if(!builderHome||!builder.closest('#rerunDialog'))return;
  builder.replaceChildren(...builderChildren);builderHome.parent.insertBefore(builder,builderHome.next);ruleEditorMode='setup';editing=backup=null;
 });

 // The older renderers now draw into the new layout.
 const baseRenderRows=renderRerunRows;
 renderRerunRows=function(kind){if(!$('rerun-overrides-list')?.classList.contains('rc-table-wrap'))return baseRenderRows(kind);if(kind==='overrides')renderOverrideRows();else renderRuleRows();syncSummary();};
 renderRerunRuleSummary=function(){renderRuleRows();syncSummary();};
 const baseShowTab=showRerunTab;
 // The summary strip is shown on Value overrides only; Keys & scope and Comparison rules show the same facts in their cards.
 showRerunTab=function(tab){baseShowTab(tab);if(!rerunDraft||!dialog.open)return;if(tab==='overrides')fillOverrideColumns();if(tab==='rules')prepareRules();};
 // Built just before the dialog opens, so the opening animation already has the final size.
 const show=dialog.showModal;
 dialog.showModal=function(){if(rerunDraft&&job?.columns){ignorePage=0;renderScope();renderOverrides();renderRulesTab();syncSummary();}return show.call(dialog);};
 dialog.addEventListener('change',syncSummary);
}

// File sources: each file is either uploaded from this computer or read from a server path, so one comparison
// can mix both. Each file card has its own Upload / Server path switch; a server path is checked on its own as it
// is typed. The upload button (app.js) sends uploaded files and passes server paths through.
{
 const panelRoot=$('uploadPanel'),globalMode=panelRoot.querySelector('.source-mode');
 globalMode.hidden=true;$('serverSourceFields').hidden=true;$('useServerSources').hidden=true;
 const sides={};
 for(const side of ['left','right']){
  const card=$(side+'Card'),input=$(side+'ServerPath'),serverCard=input.closest('.server-path-card');
  const column=document.createElement('div');column.className='ds-source-col';column.dataset.side=side;
  const choice=document.createElement('div');choice.className='ds-segmented ds-side-source';choice.setAttribute('role','group');
  choice.setAttribute('aria-label',(side==='left'?'File 1':'File 2')+' source');
  const button=(mode,icon,label)=>{const b=document.createElement('button');b.type='button';b.dataset.mode=mode;b.append(lucideNode(icon),document.createTextNode(label));b.addEventListener('click',()=>setSide(side,mode));choice.append(b);return b;};
  button('computer','upload','Upload');button('server','server','Server path');
  const status=document.createElement('small');status.className='ds-path-status';status.setAttribute('role','status');
  serverCard.append(status);
  card.before(column);column.append(choice,card,serverCard);
  input.addEventListener('input',()=>scheduleCheck(side));
  sides[side]={mode:'computer',card,serverCard,input,status,choice,timer:0,version:0};
  paint(side);
 }
 function paint(side){
  const item=sides[side];
  item.card.hidden=item.mode==='server';item.serverCard.hidden=item.mode!=='server';
  for(const b of item.choice.children)b.setAttribute('aria-pressed',String(b.dataset.mode===item.mode));
 }
 function message(side,text,state='idle'){const item=sides[side];item.status.textContent=text;item.serverCard.dataset.state=state;}
 function setSide(side,mode){
  if(job||uploading){showError('Start a new comparison to change where a file comes from.');return;}
  const item=sides[side];if(item.mode===mode)return;
  item.mode=mode;clearTimeout(item.timer);item.version++;
  choose(side,null);paint(side);
  if(mode==='server')scheduleCheck(side,0);
  (mode==='server'?item.serverCard:item.card).animate?.([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
 }
 function scheduleCheck(side,delay=350){
  const item=sides[side];clearTimeout(item.timer);item.version++;
  files[side]=null;$('upload').disabled=true;
  item.timer=setTimeout(()=>check(side),delay);
 }
 async function check(side){
  const item=sides[side],version=++item.version,value=item.input.value.trim();
  if(!serverFilesEnabled){message(side,'Server files are not enabled. Ask your administrator to list the allowed folders in source-roots.txt next to server.py.','error');return;}
  if(!value){message(side,'Enter the file\'s full path on the server.');return;}
  message(side,'Checking access…','checking');
  try{
   const result=await api('/api/server-sources/check',{files:{[side]:value}});if(version!==item.version)return;
   const found=result.files[side];files[side]={name:found.name,size:found.size,serverPath:value};
   message(side,`Access confirmed · ${found.name} · ${bytes(found.size)}`,'valid');
  }catch(error){if(version!==item.version)return;files[side]=null;message(side,error.message||'This path cannot be read.','error');}
  $('upload').disabled=!files.left||!files.right;updateDetectedFiles();
 }
 // A paused upload that reads one file from a server path resumes with that path already in place.
 const hydrateBeforeSources=hydrate;
 hydrate=function(){
  hydrateBeforeSources();
  for(const side of ['left','right']){
   const source=job?.source_paths?.[side],item=sides[side];
   if(job?.state==='uploading'&&source){item.mode='server';item.input.value=source.path;files[side]={name:job.files[side].name,size:job.files[side].size,serverPath:source.path};message(side,`Access confirmed · ${job.files[side].name} · ${bytes(job.files[side].size)}`,'valid');}
   else if(job&&job.state!=='uploading'){item.mode='computer';}
   paint(side);
  }
  $('upload').disabled=uploading||!files.left||!files.right;
 };
 // Once files are loaded both cards show what was compared; the source switches are only for choosing.
 const syncBeforeSources=syncFilesStage;
 syncFilesStage=function(name){
  syncBeforeSources(name);
  const ready=!!job&&['ready','queued','running','complete','selecting_sheets','preparing'].includes(job.state);
  for(const side of ['left','right']){const item=sides[side];item.choice.hidden=ready||!!job;if(ready){item.card.hidden=false;item.serverCard.hidden=true;}else paint(side);}
  globalMode.hidden=true;
 };
}

// Job history header: Refresh is an icon whose label slides out on hover, grouped with New comparison on the right.
{
 const title=$('historyPanel').querySelector(':scope>.section-title'),refresh=$('historyRefresh'),create=$('reset');
 if(title&&refresh&&create){
  const actions=document.createElement('div');actions.className='ds-history-head-actions';
  refresh.classList.remove('subtle');refresh.classList.add('ds-expand-action');refresh.type='button';refresh.setAttribute('aria-label','Refresh job history');refresh.title='Refresh job history';
  refresh.replaceChildren(Object.assign(document.createElement('span'),{className:'ds-action-label',textContent:'Refresh'}),lucideNode('refresh-cw'));
  title.append(actions);actions.append(refresh,create);
 }
}

// Projects as rounds of mismatch testing. A team compares a few random keys (5, 10, 50…), fixes the source, then
// compares a bigger sample, until every key is checked. The dashboard shows where every project stands, each with a
// small journey. A project page answers one question per section: where it stands (status band), how it got there
// (the journey: keys checked against mismatching columns, heading for the goal of all keys and none mismatching),
// what's left to fix, and every round in a table.
{
 const projectsRoot=$('projectsPanel');
 if(projectsRoot){
 projectsRoot.classList.add('pr');
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const plural=(count,word,many=word+'s')=>`${number(count)} ${count===1?word:many}`;
 // Every project time is India Standard Time, labelled IST where a clock time is shown.
 const IST={timeZone:'Asia/Kolkata'};
 const day=value=>value?new Date(value*1000).toLocaleDateString(undefined,{...IST,day:'numeric',month:'short'}):'—';
 const istDay=date=>date.toLocaleDateString('en-CA',IST);
 const fullTime=value=>value?new Date(value*1000).toLocaleString(undefined,{...IST,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' IST':'—';
 const when=value=>{if(!value)return '—';const date=new Date(value*1000);
  return istDay(date)===istDay(new Date())?'Today, '+date.toLocaleTimeString(undefined,{...IST,hour:'2-digit',minute:'2-digit'})+' IST':day(value);};
 const icon=(name,label)=>{const node=lucideNode(name);if(label){node.setAttribute('aria-label',label);node.removeAttribute('aria-hidden');}return node;};
 // A user-given date (YYYY-MM-DD) is a calendar day, not a moment, so it's shown as written.
 const asOfDay=value=>new Date(value+'T00:00:00Z').toLocaleDateString(undefined,{timeZone:'UTC',day:'numeric',month:'short'});
 const roundDay=round=>round.as_of?asOfDay(round.as_of):day(round.finished||round.created);
 const STATES=[['fixing','Fixing'],['ready','Ready for all keys'],['clean','Ready to sign off'],['signed_off','Signed off'],['running','Running'],['empty','No rounds yet']];
 const statusTag=(status,label)=>el('span','pr-tag is-'+status,label);
 // Secondary actions use the app's slide-on-hover button: the Lucide icon alone, its label sliding out on hover.
 const expand=(name,label,action,extra='',shown=label)=>{const button=projectButton('',action,'ds-expand-action pr-expand'+(extra?' '+extra:''));button.setAttribute('aria-label',label);button.title=label;
  button.append(el('span','ds-action-label',shown),icon(name));return button;};
 // The project page fits one screen where there's room: the journey takes the free height, the lists scroll inside.
 const oneView=matchMedia('(min-width:1100px) and (min-height:640px)');
 const ROUND_KEY='ds-project-round';
 const pendingRound=()=>{try{return JSON.parse(sessionStorage.getItem(ROUND_KEY)||'null');}catch{return null;}};
 let filter='all',query='';
 const NS='http://www.w3.org/2000/svg';
 const svgEl=(tag,attrs,text)=>{const node=document.createElementNS(NS,tag);for(const key in attrs)node.setAttribute(key,attrs[key]);if(text!==undefined)node.textContent=text;return node;};
 const COLOR={bad:'#b8433a',ok:'#007b99',goal:'#002b40',path:'#193a50',ahead:'#8a9ba6'};
 // Keys checked run left to right on a log scale (10 and 100 keys are as far apart as 10,000 and 100,000), so
 // early small rounds don't all pile up at the left edge.
 const keyScale=(population,from,to)=>keys=>from+Math.log10(Math.max(1,keys))/Math.log10(Math.max(10,population))*(to-from);
 const coverageText=(round,population)=>!round?'No rounds yet':population&&round.keys_checked>=population?`Round ${round.n} · all ${number(population)} keys`:`Round ${round.n} · ${number(round.keys_checked)}${population?` of ${number(population)}`:''} keys`;

 // The dashboard row's journey: the same path as the project page, small. A dashed line runs on to the goal
 // (all keys, nothing mismatching) until a round reaches it.
 function miniJourney(rounds,population){
  const svg=svgEl('svg',{class:'pr-mini','aria-hidden':'true',preserveAspectRatio:'none'});
  const draw=()=>{
   const W=svg.clientWidth||220,H=40,all=population||Math.max(10,...rounds.map(r=>r.keys_checked)),x=keyScale(all,5,W-6),max=Math.max(1,...rounds.map(r=>r.mismatching)),y=c=>5+(1-c/max)*(H-11);
   svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.replaceChildren(svgEl('line',{x1:5,x2:W-5,y1:y(0),y2:y(0),stroke:'#e4ecef','stroke-width':1}));
   const last=rounds.at(-1);
   if(last&&(last.keys_checked<all||last.mismatching))svg.append(svgEl('path',{d:`M${x(last.keys_checked)},${y(last.mismatching)}L${x(all)},${y(0)}`,fill:'none',stroke:'#b7c4cb','stroke-width':1.5,'stroke-dasharray':'3 3'}));
   if(rounds.length)svg.append(svgEl('path',{d:rounds.map((r,i)=>`${i?'L':'M'}${x(r.keys_checked)},${y(r.mismatching)}`).join(''),fill:'none',stroke:COLOR.path,'stroke-width':1.5,'stroke-linejoin':'round'}));
   for(const r of rounds)svg.append(svgEl('circle',{cx:x(r.keys_checked),cy:y(r.mismatching),r:4,fill:r.clean?COLOR.ok:COLOR.bad,stroke:'#fff','stroke-width':1.5}));
   svg.append(svgEl('circle',{cx:x(all),cy:y(0),r:4,fill:COLOR.goal,stroke:'#fff','stroke-width':1.5}));
  };
  new ResizeObserver(()=>{if(svg.isConnected)draw();}).observe(svg);
  return svg;
 }

 renderProjectLibrary=function(){};
 loadProjects=async function(){
  const result=await api('/api/projects');projectCatalog=result.projects;
  if(activeProject&&projectCatalog.some(project=>project.id===activeProject))await selectProject(activeProject,projectOffset);
  else{activeProject=null;renderOverview();}
 };

 // Subprojects of a parent in a strip, one segment each, signed off first: how much of the project is done.
 const STRIP_ORDER=['signed_off','clean','ready','empty','running','fixing'];
 function completionStrip(subprojects,open){
  const strip=el('span','pr-strip'+(open?' is-large':''));strip.setAttribute('role',open?'list':'img');
  const done=subprojects.filter(sub=>sub.status==='signed_off').length;
  if(!open)strip.setAttribute('aria-label',`${done} of ${subprojects.length} subprojects signed off`);
  for(const sub of [...subprojects].sort((a,b)=>STRIP_ORDER.indexOf(a.status)-STRIP_ORDER.indexOf(b.status))){
   const part=open?projectButton('',()=>open(sub),'pr-strip-part is-'+sub.status):el('i','pr-strip-part is-'+sub.status);
   part.title=`${sub.name}: ${sub.status_label}`;if(open){part.setAttribute('role','listitem');part.setAttribute('aria-label',`${sub.name}: ${sub.status_label}. Open`);}
   strip.append(part);
  }
  return strip;
 }
 // What's left among subprojects, in words: "1 fixing, 1 ready to sign off".
 const LEFT_WORDS={running:'running',fixing:'fixing',ready:'ready for all keys',clean:'ready to sign off',empty:'not started'};
 const leftWords=subprojects=>{const counts={};for(const sub of subprojects)if(sub.status!=='signed_off')counts[sub.status]=(counts[sub.status]||0)+1;
  return Object.keys(LEFT_WORDS).filter(key=>counts[key]).map(key=>`${number(counts[key])} ${LEFT_WORDS[key]}`).join(', ');};
 function projectRow(project){
  const subs=project.subprojects||[];
  if(subs.length){
   const row=el('button','pr-row is-parent');row.type='button';row.setAttribute('role','row');
   row.addEventListener('click',()=>selectProject(project.id).catch(showError));
   const done=subs.filter(sub=>sub.status==='signed_off').length,left=subs.length-done;
   const name=el('span','pr-name');name.append(el('b','',project.name),el('small','',`${plural(subs.length,'subproject')}${project.description?' · '+project.description:''}`));
   const journey=el('span','pr-journey');journey.append(completionStrip(subs),el('small','',`${number(done)} of ${number(subs.length)} signed off`));
   const last=el('span','pr-last');last.append(el('span','',left?`${number(left)} left`:'All signed off'),el('small','',left?leftWords(subs):'Every subproject is signed off'));
   const ran=el('span','pr-when',project.last_run?when(project.last_run):'—');if(project.last_run)ran.title=fullTime(project.last_run);
   row.append(name,statusTag(project.status,project.status_label),journey,last,ran);
   for(const cell of row.children)cell.setAttribute('role','cell');
   return row;
  }
  const row=el('button','pr-row');row.type='button';row.setAttribute('role','row');
  row.addEventListener('click',()=>selectProject(project.id).catch(showError));
  const latest=project.latest_round,rounds=project.rounds||[];
  const name=el('span','pr-name');name.append(el('b','',project.name),el('small','',project.feed||project.description||'No comparisons yet'));
  const journey=el('span','pr-journey');journey.append(miniJourney(rounds,project.population),el('small','',coverageText(latest,project.population)));
  const last=el('span','pr-last');
  if(project.status==='running')last.append(el('span','','A round is running'),el('small','',latest?`Round ${latest.n} was the last to finish`:'First round'));
  else if(!latest)last.append(el('span','','No rounds yet'),el('small','','Start with a few random keys'));
  else{
   last.append(el('span','',latest.mismatching?plural(latest.mismatching,'column')+' mismatch':latest.clean?'No mismatches':plural(latest.left_only+latest.right_only,'key')+' in only one file'));
   last.append(el('small','',project.status==='signed_off'?`${project.signoff?.mode==='exceptions'?'Signed off with reasons':'Signed off at 100% match'} · ${project.signoff?.reviewer||''}`:project.status==='clean'?`Next: sign off round ${latest.n}`:project.status==='ready'?'Next: check all keys':latest.n>1&&latest.fixed?`${number(latest.fixed)} fixed since round ${latest.n-1}`:latest.n===1?'First round':'No columns fixed since the last round'));
  }
  // The date the latest round ran, not when a comparison was attached or its record changed.
  const ran=el('span','pr-when',project.last_run?when(project.last_run):'—');if(project.last_run)ran.title=fullTime(project.last_run);
  row.append(name,statusTag(project.status,project.status_label),journey,last,ran);
  for(const cell of row.children)cell.setAttribute('role','cell');
  return row;
 }
 // On the Projects dashboard the app's page heading also carries the description (under "Projects") and the search
 // and actions (on its right). Leaving the dashboard takes them back out.
 const pageHeading=()=>document.querySelector('#mainWorkspace > .heading.ds');
 function clearDashHeading(){document.querySelectorAll('.pr-heading-lede,.pr-heading-tools').forEach(node=>node.remove());pageHeading()?.classList.remove('has-pr-tools');}
 function dashHeading(lede,tools){
  const heading=pageHeading(),title=heading?.querySelector('h1');if(!heading||!title)return false;
  clearDashHeading();lede.classList.add('pr-heading-lede');title.after(lede);
  tools.classList.add('pr-heading-tools');heading.append(tools);heading.classList.add('has-pr-tools');return true;
 }
 function renderOverview(){
  activeProject=null;document.body.classList.remove('pr-project-open');
  const dashboard=$('projectDashboard');dashboard.replaceChildren();
  // The page heading already says Projects.
  const head=el('div','pr-head pr-dash-head'),lede=el('p','pr-lede','Each project checks two files in rounds, from a few random keys up to all of them.');
  const create=projectButton('',()=>createProjectDrawer(),'primary pr-cta');create.append(icon('plus'),document.createTextNode('New project'));
  // Search sits beside New project, so the list starts right under the status cards.
  const search=el('input','pr-search');search.type='search';search.placeholder='Find a project';search.setAttribute('aria-label','Find a project');search.value=query;
  const tools=el('div','pr-dash-tools');tools.append(search,importButton(),create);
  // The page title's row holds the tools, and the description sits under the title: no row of their own.
  if(!dashHeading(lede,tools)){head.append(lede,tools);dashboard.append(head);}
  if(!projectCatalog.length){
   const empty=el('div','pr-empty');empty.append(el('h3','','Start your first project'),el('p','','Create a project for two files, then compare them in rounds that grow from a few keys to all of them.'));
   const start=projectButton('',()=>createProjectDrawer(),'primary pr-cta');start.append(icon('plus'),document.createTextNode('New project'));
   const starts=el('div','pr-empty-actions');starts.append(start,importButton());empty.append(starts);
   dashboard.append(empty);return;
  }
  // The dashboard lists top-level projects; subprojects are counted and shown in their parent.
  const topLevel=projectCatalog.filter(project=>!project.parent_id);
  const counts={};for(const project of topLevel)counts[project.status]=(counts[project.status]||0)+1;
  // The four outcomes are always shown, so their counts can be compared; running and empty only when present.
  const cards=el('div','pr-summary');cards.setAttribute('role','group');cards.setAttribute('aria-label','Show projects by status');
  for(const [key,label] of STATES){
   if(!counts[key]&&['running','empty'].includes(key))continue;
   const card=el('button','pr-sum is-'+key);card.type='button';card.setAttribute('aria-pressed',String(filter===key));
   card.append(el('b','',number(counts[key]||0)),el('span','',label));
   card.addEventListener('click',()=>{filter=filter===key?'all':key;renderOverview();});cards.append(card);
  }
  dashboard.append(cards);
  if(filter!=='all'){const showing=el('p','pr-showing');const clear=projectButton('Show all projects',()=>{filter='all';renderOverview();},'pr-link');showing.append(document.createTextNode(`Showing ${STATES.find(s=>s[0]===filter)[1].toLowerCase()} projects. `),clear);dashboard.append(showing);}
  const table=el('div','pr-list');table.setAttribute('role','table');table.setAttribute('aria-label','Projects');dashboard.append(table);
  search.addEventListener('input',()=>{query=search.value;rows();});
  function rows(){
   table.replaceChildren();
   const headRow=el('div','pr-row pr-row-head');headRow.setAttribute('role','row');
   for(const label of ['Project','Status','Journey: keys checked → mismatching columns','Latest round','Last run']){const cell=el('span','',label);cell.setAttribute('role','columnheader');headRow.append(cell);}
   table.append(headRow);
   const find=query.toLowerCase(),matches=project=>project.name.toLowerCase().includes(find)||(project.subprojects||[]).some(sub=>sub.name.toLowerCase().includes(find));
   const shown=topLevel.filter(project=>(filter==='all'||project.status===filter)&&matches(project));
   for(const project of shown){
    table.append(projectRow(project));
   }
   if(!shown.length)table.append(el('p','pr-none',query?'No project matches that name.':'No projects with this status.'));
  }
  rows();
 }

 selectProject=async function(identity,offset=0){
  activeProject=identity;projectOffset=offset;
  const detail=await api('/api/projects/'+identity+'?offset='+offset);if(activeProject!==identity)return;projectDetail=detail;
  renderProject(detail);
 };

 // Where the project stands, in one status, one sentence and one next step.
 function statusBand(detail,next){
  const progress=detail.progress,latest=progress.rounds.at(-1),population=progress.population,all=population?`all ${number(population)} keys`:'all keys';
  // A user-given date is the round's date, not the day it ran.
  const ran=latest?(latest.as_of?`Round ${latest.n}, dated ${roundDay(latest)},`:`Round ${latest.n} ran on ${roundDay(latest)} and`):'';
  const checked=latest?(population&&latest.keys_checked>=population?`${ran} checked ${all}.`:`${ran} checked ${number(latest.keys_checked)}${population?` of ${number(population)}`:''} keys.`):'';
  const outside=latest?latest.left_only+latest.right_only:0;
  const text={
   empty:['No rounds yet','Start round 1 with a few random keys, for example 10. Each round after that checks a bigger sample, until every key is checked.'],
   running:[`Round ${next-1} is running`,'Its results appear here when it finishes.'],
   fixing:[latest?.mismatching?`${plural(latest.mismatching,'column')} still ${latest.mismatching===1?'mismatches':'mismatch'} after round ${latest?.n}`:`${plural(outside,'key')} ${outside===1?'is':'are'} in only one file after round ${latest?.n}`,
           `${checked} Fix ${latest?.mismatching?'these columns':'the missing keys'} in the source, then `+(population&&latest?.keys_checked>=population?`check ${all} again in round ${next}.`:`check a bigger sample in round ${next}.`)],
   ready:[`Round ${latest?.n} is clean`,`${checked} Next, check ${all} in round ${next}.`],
   clean:[`Round ${latest?.n} is clean on ${all}`,'Sign off the project to finish it and create the final report.'],
   signed_off:[progress.signoff?.mode==='exceptions'?'Signed off with reasons for the remaining mismatches':'Signed off at 100% match',
               `By ${progress.signoff?.reviewer||'—'} on ${when(progress.signoff?.at)}, on round ${latest?.n}. ${checked} A new round reopens the project.`],
  }[progress.status];
  const band=el('section','pr-band is-'+progress.status);band.setAttribute('aria-labelledby','prBandTitle');
  const copy=el('div','pr-band-copy'),line=el('div','pr-band-line'),title=el('h2','',text[0]);title.id='prBandTitle';
  // The state seal leads the band: one icon in the state's colour, named for screen readers and on hover.
  const seal=el('span','pr-band-seal');seal.append(icon({fixing:'triangle-alert',ready:'layers',clean:'circle-check',signed_off:'badge-check',running:'loader-circle'}[progress.status]||'circle',progress.status_label));seal.title=progress.status_label;
  line.append(title);copy.append(line,el('p','',text[1]));
  // The figures someone asks first: how many rounds, how much of the data, what's open and what's been fixed.
  const figures=el('dl','pr-figures');
  const figure=(label,value,note)=>{const item=el('div');item.append(el('dt','',label),el('dd','',value));if(note)item.append(el('dd','pr-figure-note',note));figures.append(item);};
  if(latest){
   figure('Rounds',number(progress.rounds.length));
   figure('Keys checked',number(latest.keys_checked),population?(latest.keys_checked>=population?'all keys':`${(latest.keys_checked*100/population).toFixed(latest.keys_checked*100/population<1?2:1)}% of ${number(population)}`):'');
   figure('Mismatching now',number(latest.mismatching),latest.mismatching?'columns':'none');
   figure('Fixed so far',number(progress.rounds.reduce((sum,round)=>sum+round.fixed,0)),'columns');
  }
  band.append(seal,copy,figures);
  // One yellow button for the main next step. Signing off is always possible once a round has finished: directly
  // at 100% match, otherwise with a reason for each remaining mismatch.
  const buttons=el('div','pr-band-actions');
  const button=(name,label,action,primary)=>{const node=projectButton('',action,primary?'primary pr-cta':'subtle pr-ghost');node.append(icon(name),document.createTextNode(label));return node;};
  const signOff=()=>openSignoffDrawer(detail);
  if(progress.status==='clean')buttons.append(button('badge-check','Sign off project',signOff,true));
  else if(progress.status==='signed_off')buttons.append(button('download','Download sign-off report',()=>{location.href=`/api/projects/${detail.project.id}/signoff/report?token=${encodeURIComponent(token)}`;},true));
  else if(progress.status==='running')buttons.append(expand('activity','Open pipeline',()=>openJob(progress.running[0].id),'is-labelled'));
  else{
   if(latest){const sign=button('badge-check',progress.status==='ready'?'Sign off project':'Sign off with reasons',signOff,false);sign.classList.add('pr-signoff');buttons.append(sign);}
   buttons.append(button('play',`Start round ${next}`,()=>openRoundDrawer(detail,next),true));
  }
  band.append(buttons);
  return band;
 }

 // The journey: each round is a numbered stop placed by keys checked (left to right) and mismatching columns
 // (top to bottom). A dashed line runs from the latest round to the goal: all keys, nothing mismatching.
 // The journey as a timeline, read left to right from round 1 to the latest. Two panels share the rounds: above, how
 // many columns mismatch (falling to 0); below, how many keys each round checked (growing to all).
 const shortKeys=k=>k>=1e6?number(+(k/1e6).toFixed(k%1e6?1:0))+'M':k>=1e4?number(Math.round(k/1e3))+'K':number(k);
 function drawJourney(box,tip,rounds,population){
  box.querySelector('svg')?.remove();const W=box.clientWidth;if(!W||!rounds.length)return;
  const fill=oneView.matches,H=fill?Math.max(260,box.clientHeight):380;
  const all=population||Math.max(...rounds.map(r=>r.keys_checked));
  const slots=rounds.length,L=64,R=12,T=54,xLabels=34,barH=Math.max(40,Math.min(76,(H-T)*.22));
  const barsBase=H-xLabels,barsTop=barsBase-barH,topBase=barsTop-46;
  const gap=(W-L-R)/slots,x=i=>L+gap*(i+.5),compact=gap<64;
  const maxY=Math.max(1,...rounds.map(r=>r.mismatching)),y=v=>T+(1-v/maxY)*(topBase-T);
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,height:H,role:'img','aria-label':'Journey from round 1: '+rounds.map(r=>`round ${r.n} (${roundDay(r)}), ${number(r.keys_checked)} keys, ${plural(r.mismatching,'mismatching column')}`).join('; ')+'.'});
  // Panel titles sit in the left gutter, with the scale.
  svg.append(svgEl('text',{class:'pr-axis',x:0,y:T-40},'Mismatching columns'));
  const step=maxY>80?40:maxY>40?20:maxY>12?10:maxY>5?5:maxY>2?2:1;
  for(let v=0;v<=maxY;v+=step)svg.append(svgEl('line',{class:v?'pr-grid':'pr-base',x1:L-6,x2:W-R,y1:y(v),y2:y(v)}),svgEl('text',{x:L-12,y:y(v)+4,'text-anchor':'end'},number(v)));
  svg.append(svgEl('text',{class:'pr-axis',x:L-12,y:barsTop+12,'text-anchor':'end'},'Keys'),svgEl('text',{class:'pr-axis',x:L-12,y:barsTop+26,'text-anchor':'end'},'checked'));
  svg.append(svgEl('line',{class:'pr-base',x1:L-6,x2:W-R,y1:barsBase,y2:barsBase}));
  // Hover bands go first, under everything.
  const bands=svgEl('g');svg.append(bands);
  const barW=Math.max(8,Math.min(30,gap*.42)),bar=(i,share,cls)=>{const h=Math.max(3,share*barH),bx=x(i)-barW/2,by=barsBase-h,r=Math.min(4,barW/2,h);
   return svgEl('path',{class:cls,d:`M${bx},${barsBase}V${by+r}Q${bx},${by} ${bx+r},${by}H${bx+barW-r}Q${bx+barW},${by} ${bx+barW},${by+r}V${barsBase}Z`});};
  svg.append(svgEl('path',{d:rounds.map((r,i)=>`${i?'L':'M'}${x(i)},${y(r.mismatching)}`).join(''),fill:'none',stroke:COLOR.path,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));
  // A value is labelled where it changes, and on the first and last round, so the turning points stand out.
  const ends=i=>i===0||i===rounds.length-1;
  const changed=(i,value)=>ends(i)||value(rounds[i])!==value(rounds[i-1]);
  const columnsLabel=i=>changed(i,r=>r.mismatching),keysLabel=i=>changed(i,r=>Math.min(r.keys_checked,all));
  const dateLabel=i=>i===0||roundDay(rounds[i])!==roundDay(rounds[i-1]);
  rounds.forEach((round,i)=>{
   const cx=x(i),cy=y(round.mismatching),full=round.keys_checked>=all,date=roundDay(round);
   const band=svgEl('rect',{class:'pr-band-hover',x:cx-gap/2,y:T-8,width:gap,height:barsBase-T+8,rx:6});bands.append(band);
   svg.append(bar(i,Math.min(1,round.keys_checked/all),full?'pr-bar is-all':'pr-bar'));
   if(keysLabel(i))svg.append(svgEl('text',{class:'pr-bar-label',x:cx,y:barsBase-Math.max(3,Math.min(1,round.keys_checked/all)*barH)-6,'text-anchor':'middle'},full?'All':shortKeys(round.keys_checked)));
   svg.append(svgEl('circle',{cx,cy,r:compact?9:11,fill:round.clean?COLOR.ok:COLOR.bad,stroke:'#fff','stroke-width':3}));
   if(!compact)svg.append(svgEl('text',{class:'pr-n',x:cx,y:cy+4,'text-anchor':'middle'},round.n));
   if(columnsLabel(i))svg.append(svgEl('text',{class:'pr-val',x:cx,y:cy-18,'text-anchor':'middle'},round.mismatching?number(round.mismatching):'Clean'));
   svg.append(svgEl('text',{class:'pr-xlabel',x:cx,y:barsBase+16,'text-anchor':'middle'},compact?String(round.n):`Round ${round.n}`));
   if(dateLabel(i))svg.append(svgEl('text',{class:'pr-date',x:cx,y:barsBase+30,'text-anchor':'middle'},date));
   // The whole column is the hover and focus target.
   const hit=svgEl('rect',{x:cx-gap/2,y:T-8,width:gap,height:H-T+8,fill:'transparent',tabindex:0,'aria-label':`Round ${round.n}, ${date}: ${plural(round.keys_checked,'key')} checked, ${plural(round.mismatching,'mismatching column')}`+(i?`, ${number(round.fixed)} fixed and ${number(round.new)} new since round ${round.n-1}`:'')});
   const show=()=>{band.classList.add('is-on');tip.replaceChildren(el('b','',`Round ${round.n} · ${date}`),...(round.as_of?[el('span','',`Ran on ${day(round.finished||round.created)}`)]:[]),el('span','',`${plural(round.keys_checked,'key')} checked${full?' (all)':all?` of ${number(all)}`:''}`),el('span','',`${plural(round.mismatching,'column')} ${round.mismatching===1?'mismatches':'mismatch'}`));
    if(i)tip.append(el('span','',`${number(round.fixed)} fixed and ${number(round.new)} new since round ${round.n-1}`));
    if(round.left_only||round.right_only)tip.append(el('span','',`${number(round.left_only)} keys only in File 1, ${number(round.right_only)} only in File 2`));
    tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,cx+gap/2+4>W-tip.offsetWidth?cx-gap/2-tip.offsetWidth-4:cx+gap/2+4))+'px';tip.style.top=Math.max(0,cy-20)+'px';};
   const hide=()=>{band.classList.remove('is-on');tip.hidden=true;};
   hit.addEventListener('mouseenter',show);hit.addEventListener('focus',show);hit.addEventListener('mouseleave',hide);hit.addEventListener('blur',hide);svg.append(hit);
  });
  box.prepend(svg);
 }
 function journeySection(detail){
  const progress=detail.progress,section=el('section','pr-card pr-journey-card');section.setAttribute('aria-labelledby','prJourneyTitle');
  const head=el('div','pr-card-head'),copy=el('div'),title=el('h3','','The journey so far');title.id='prJourneyTitle';
  copy.append(title,el('p','pr-sub','Read left to right, from round 1 to the latest: mismatching columns should fall to 0 while the keys checked grow to all of them.'));
  const key=el('ul','pr-key');for(const [cls,label] of [['bad','Round with mismatches'],['ok','Clean round']]){const item=el('li');item.append(el('i','is-'+cls),document.createTextNode(label));key.append(item);}
  head.append(copy,key);section.append(head);
  const chart=el('div','pr-chart'),tip=el('div','pr-tip');tip.hidden=true;tip.setAttribute('role','status');chart.append(tip);section.append(chart);
  new ResizeObserver(()=>{if(chart.isConnected)drawJourney(chart,tip,progress.rounds.slice(-20),progress.population);}).observe(chart);
  return section;
 }

 // What's left to fix: the columns that mismatch in the latest round. Fixed columns fold into one line.
 const NOTE_STYLE={'Expected':['check','cyan'],'Needs investigation':['circle-alert','amber'],'Resolved':['circle-check','green']};
 function leftSection(detail){
  const progress=detail.progress,issues=progress.issues,latest=progress.rounds.at(-1);
  const section=el('section','pr-card');section.setAttribute('aria-labelledby','prLeftTitle');
  // Once signed off with reasons, the remaining columns are accepted differences and show the reason given.
  const accepted=progress.signoff?.mode==='exceptions'?new Map((progress.signoff.reasons.columns||[]).map(item=>[item.column,item.reason])):null;
  const title=el('h3','',accepted?'Accepted at sign-off':"What's left to fix");title.id='prLeftTitle';section.append(title);
  if(!latest){section.append(el('p','pr-sub','Mismatching columns appear here after the first round.'));return section;}
  const commented=detail.latest_notes&&Object.keys(detail.latest_notes.columns||{}).length;
  section.append(el('p','pr-sub',accepted?`Columns that still mismatch in round ${latest.n}, with the reason given at sign-off.`:`Columns that mismatch in round ${latest.n}${commented?', with their comments':''}.`));
  const open=[...issues.still.items.map(item=>({...item,fresh:false})),...issues.new.items.map(item=>({...item,fresh:true}))].sort((a,b)=>b.cells-a.cells);
  const total=issues.still.total+issues.new.total;
  const list=el('ul','pr-left');
  const add=item=>{const row=el('li'),name=el('div'),label=el('code','',item.column);name.append(label);
   if(item.fresh&&!accepted)name.append(el('span','pr-new','New'));
   name.append(el('small',accepted?'pr-accepted':'',accepted?(accepted.get(item.column)||'Accepted'):item.fresh?(latest.n>1?`Found in round ${latest.n}`:'Found in round 1'):`Mismatching since round ${item.since}`));
   row.append(name,el('span','pr-cells',plural(item.cells,'cell')));
   // Comments added in the latest round's analysis: the column's own comment, then how many cells have one.
   const notes=detail.latest_notes?.columns?.[item.column];
   if(notes){
    const block=el('div','pr-note');
    if(notes.note){
     const [glyph,tone]=NOTE_STYLE[notes.note.status]||['message-square-text','muted'];
     const badge=el('span','pr-note-status is-'+tone);badge.append(icon(glyph),document.createTextNode(notes.note.status||'Comment'));block.append(badge);
     if(notes.note.comment){const text=el('p','pr-note-text',notes.note.comment);text.title=notes.note.comment;block.append(text);}
    }
    if(notes.cells){const cells=el('span','pr-note-cells');cells.append(icon('message-square-text'),document.createTextNode(plural(notes.cells,'cell comment')));block.append(cells);}
    row.append(block);
   }
   list.append(row);};
  open.slice(0,oneView.matches?200:8).forEach(add);
  const scroll=el('div','pr-scroll');section.append(scroll);
  if(open.length)scroll.append(list);
  else scroll.append(el('p','pr-done-line',latest.clean?`Nothing left to fix in round ${latest.n}.`:`No column mismatches in round ${latest.n}; ${plural(latest.left_only+latest.right_only,'key')} ${latest.left_only+latest.right_only===1?'is':'are'} in only one file.`));
  const shown=list.childElementCount;
  if(shown<total){const more=projectButton(`Show ${number(Math.min(open.length,total)-shown)} more`,()=>{open.slice(shown).forEach(add);more.remove();if(total>open.length)scroll.append(el('p','pr-sub',`Showing the first ${number(open.length)}. Open round ${latest.n} for every column.`));},'pr-link pr-more');if(open.length>shown)scroll.append(more);else scroll.append(el('p','pr-sub',`Showing the first ${number(open.length)}. Open round ${latest.n} for every column.`));}
  const fixedTotal=progress.rounds.reduce((sum,round)=>sum+round.fixed,0);
  if(fixedTotal){
   const note=el('div','pr-fixed');note.append(document.createTextNode(`${plural(fixedTotal,'column')} fixed so far.`));
   if(issues.fixed.total){
    const detailList=el('ul','pr-left pr-fixed-list');detailList.hidden=true;scroll.append(detailList);
    for(const item of issues.fixed.items){const row=el('li'),name=el('div');name.append(el('code','',item.column),el('small','',`Fixed in round ${latest.n}; mismatched from round ${item.since}`));row.append(name);detailList.append(row);}
    const toggle=projectButton(`See the ${number(issues.fixed.total)} fixed in round ${latest.n}`,()=>{detailList.hidden=!detailList.hidden;toggle.textContent=detailList.hidden?`See the ${number(issues.fixed.total)} fixed in round ${latest.n}`:'Hide';},'pr-link');
    note.append(document.createTextNode(' '),toggle);section.append(note);
   }else section.append(note);
  }
  return section;
 }

 // Row actions: the column reserves room for one open label, so a hovered button's label slides out into that
 // room and the other icons move aside; nothing in the row is covered and the table never widens. Labels shown are
 // one word; the full description is the tooltip and accessible name. A round without an action keeps an empty
 // slot so the icons line up from row to row.
 const slot=button=>button||el('span','pr-slot');
 // Every round, newest first, in a plain table.
 const howLabel=(round,previous)=>({carry:`Round ${previous?.n||round.n-1}'s ${number(round.carried)} + ${number(round.keys_checked-round.carried)} random`,random:`${number(round.keys_checked)} random`,files:'Every key in the files',all:'All keys'})[round.how];
 function roundsSection(detail){
  const progress=detail.progress,section=el('section','pr-card');section.setAttribute('aria-labelledby','prRoundsTitle');
  const title=el('h3','','All rounds');title.id='prRoundsTitle';section.append(title);
  if(!progress.rounds.length&&!progress.running.length){section.append(el('p','pr-sub','No rounds yet. Start round 1, or attach a comparison you already ran.'));return section;}
  const table=el('table','pr-rounds');
  table.innerHTML='<thead><tr><th scope="col"><abbr title="Round">#</abbr></th><th scope="col">Keys</th><th scope="col">How keys were chosen</th><th scope="col" class="pr-num">Result</th><th scope="col"><span class="pr-sr">Actions</span></th></tr></thead><tbody></tbody>';
  const body=table.tBodies[0];
  progress.running.forEach((run,index)=>{
   const row=el('tr','is-running'),number_=el('td');number_.append(el('span','pr-r',String(progress.rounds.length+index+1)));
   const keys=el('td');keys.append(document.createTextNode(run.sample?number(run.sample.size):'All'),el('small','','Started '+when(run.created)));
   const actions=el('td','pr-actions-cell');actions.append(slot(),expand('activity','Open pipeline',()=>openJob(run.id),'is-small','Pipeline'));
   row.append(number_,keys,el('td','',run.sample?.mode==='carry'?'Previous keys + random':run.sample?'Random':'Every key in the files'),el('td','pr-num pr-running',run.state==='queued'?'Queued':'Running'),actions);body.append(row);
  });
  [...progress.rounds].reverse().forEach(round=>{
   const previous=progress.rounds[round.n-2],row=el('tr');
   const number_=el('td'),badge=projectButton(String(round.n),()=>openDateDrawer(detail,round),'pr-r pr-r-button'+(round.clean?' is-clean':''));
   badge.title=`Round ${round.n}: date, position or remove`;badge.setAttribute('aria-label',`Round ${round.n}: change date, position or remove`);number_.append(badge);
   const keys=el('td');keys.append(document.createTextNode(number(round.keys_checked)));
   // The date is the user's date when one was given; either way it opens the date drawer.
   const date=projectButton('',()=>openDateDrawer(detail,round),'pr-date-button'+(round.as_of?' is-set':''));
   date.title=round.as_of?`Date you set · ran on ${day(round.finished||round.created)}`:'Set a date for this round';
   date.setAttribute('aria-label',`Round ${round.n} date: ${roundDay(round)}. Change`);date.append(document.createTextNode(roundDay(round)),icon('calendar'));
   keys.append(date);
   const result=el('td','pr-num');
   result.append(el('span',round.clean?'pr-ok':'pr-bad',round.clean?'Clean':round.mismatching?plural(round.mismatching,'column'):plural(round.left_only+round.right_only,'key')+' missing'));
   if(progress.signoff?.round_id===round.id)result.append(el('small','','Signed off'));
   const actions=el('td','pr-actions-cell');
   // Sign-off is for the whole project (the status band); a round offers its analysis and what changed.
   actions.append(slot(round.source_available!==false&&expand('chart-column',`Open round ${round.n}'s analysis`,()=>openJob(round.id),'is-small','Analysis')),
    slot(previous&&expand('git-compare-arrows',`Compare with round ${previous.n}`,()=>window.pjOpenRunCompare(previous.id,round.id),'is-small','Compare')));
   row.append(number_,keys,el('td','',howLabel(round,previous)),result,actions);body.append(row);
  });
  const scroll=el('div','pr-scroll');scroll.append(table);section.append(scroll);return section;
 }

 function renderProject(detail){
  clearDashHeading();
  if(detail.subprojects){renderParent(detail);return;}
  const dashboard=$('projectDashboard');dashboard.replaceChildren();document.body.classList.add('pr-project-open');
  const progress=detail.progress,rounds=progress.rounds,next=rounds.length+progress.running.length+1,latest=rounds.at(-1);
  const page=el('div','pr-page');
  const head=el('div','pr-head pr-head-compact'),titles=el('div','pr-titles');
  // Back is a plain icon button: no sliding label, the tooltip names it.
  // A subproject's back button returns to its parent, which is also named above the title.
  const parent=detail.parent,back=backButton(parent);
  const name=el('div','pr-name-line');
  if(parent){const up=projectButton('',()=>selectProject(parent.id).catch(showError),'pr-parent-link');up.append(icon('folder-kanban'),el('span','',parent.name));titles.append(up);}
  name.append(el('h2','pr-title',detail.project.name));
  const feed=el('div','pr-feed');
  if(latest?.title){const [a,b]=latest.title.split(' ↔ ');feed.append(el('code','',a));if(b)feed.append(el('span','','vs'),el('code','',b));}
  const facts=[progress.population&&`${number(progress.population)} keys`,detail.key_columns?.length&&`matched on ${detail.key_columns.join(', ')}`].filter(Boolean);
  if(facts.length)feed.append(el('span','pr-facts',facts.join(' · ')));
  if(!feed.childElementCount)feed.append(el('span','',detail.project.description||'Two files compared in rounds.'));
  if(detail.template){const chip=projectButton('',()=>openTemplateDrawer(detail),'pr-template-chip');chip.title='New rounds start with this template';chip.append(icon('layout-template'),el('span','',detail.template.name));feed.append(chip);}
  titles.append(name,feed);
  const actions=el('div','pr-actions');
  actions.append(expand('history','Activity',()=>window.pjOpenActivity()),expand('plus','Attach comparison',()=>showProjectCandidates()),
   expand('layout-template',detail.template?'Change template':'Save as template',()=>openTemplateDrawer(detail)),
   // The project's HTML report at any stage: progress before sign-off, the sign-off report after.
   ...(rounds.length?[expand('file-text',progress.status==='signed_off'?'Sign-off report':'Project report',()=>projectReport(detail))]:[]),
   // A subproject is exported with its project, from the parent's page.
   ...(parent?[]:[expand('download','Export project',()=>exportProject(detail))]),
   expand('trash-2','Delete project',()=>openDeleteDrawer(detail),'is-danger'));
  // Starting a round is the yellow button while fixing; otherwise it stays one click away here.
  if(['clean','signed_off','running'].includes(progress.status))actions.append(expand('play','Start round '+next,()=>openRoundDrawer(detail,next)));
  // An empty top-level project can become a parent instead of running rounds itself.
  if(!parent&&!rounds.length&&!progress.running.length)actions.prepend(expand('folder-plus','Add subproject',()=>openSubprojectDrawer(detail)));
  head.append(back,titles,actions);
  const main=el('div','pr-main'),side=el('div','pr-side');
  if(rounds.length)main.append(journeySection(detail));
  else{const empty=el('section','pr-card pr-journey-card pr-journey-empty');empty.append(el('h3','','The journey so far'),el('p','pr-sub','The journey appears after round 1: each round becomes a stop on the way to checking every key with nothing mismatching.'));main.append(empty);}
  side.append(leftSection(detail),roundsSection(detail));main.append(side);
  page.append(head,statusBand(detail,next),main);dashboard.append(page);
  fitPage();
 }
 function backButton(parent){
  const back=projectButton('',()=>{if(parent){selectProject(parent.id).catch(showError);return;}activeProject=null;document.body.classList.remove('pr-project-open');loadProjects().catch(showError);},'pr-back-button');
  const label=parent?`Back to ${parent.name}`:'All projects';back.setAttribute('aria-label',label);back.title=label;back.append(icon('arrow-left'));return back;
 }
 // A parent project only groups subprojects: how many are signed off, what's left, and each subproject's row.
 function renderParent(detail){
  clearDashHeading();
  const dashboard=$('projectDashboard');dashboard.replaceChildren();document.body.classList.add('pr-project-open');
  const subs=detail.subprojects||[],done=subs.filter(sub=>sub.status==='signed_off').length,left=subs.length-done;
  const page=el('div','pr-page pr-parent-page');
  const head=el('div','pr-head pr-head-compact'),titles=el('div','pr-titles'),name=el('div','pr-name-line');
  name.append(el('h2','pr-title',detail.project.name));
  const feed=el('div','pr-feed');feed.append(el('span','',detail.project.description||`${plural(subs.length,'subproject')}, each compared in its own rounds.`));
  titles.append(name,feed);
  const actions=el('div','pr-actions');
  // Its report covers every subproject, with each subproject's own report inside.
  actions.append(expand('history','Activity',()=>window.pjOpenActivity()),...(subs.length?[expand('file-text','Project report',()=>projectReport(detail))]:[]),
   expand('download','Export project',()=>exportProject(detail)),expand('trash-2','Delete project',()=>openDeleteDrawer(detail),'is-danger'));
  head.append(backButton(null),titles,actions);
  const open=sub=>selectProject(sub.id).catch(showError);
  const band=el('section','pr-band pr-parent-band is-'+(subs.length&&!left?'signed_off':'clean'));band.setAttribute('aria-labelledby','prBandTitle');
  const seal=el('span','pr-band-seal');seal.append(icon(left||!subs.length?'folder-kanban':'badge-check'));
  const copy=el('div','pr-band-copy'),title=el('h2','',!subs.length?'No subprojects yet':left?`${number(done)} of ${plural(subs.length,'subproject')} signed off`:`All ${plural(subs.length,'subproject')} signed off`);title.id='prBandTitle';
  copy.append(title,el('p','',!subs.length?'Add a subproject for each pair of files to check. Each runs its own rounds and is signed off on its own.':left?`${number(left)} left: ${leftWords(subs)}. Open one to carry on.`:'Every subproject is signed off.'));
  if(subs.length)copy.append(completionStrip(subs,open));
  const figures=el('dl','pr-figures');
  for(const [label,value] of [['Subprojects',subs.length],['Signed off',done],['Left',left]]){const item=el('div');item.append(el('dt','',label),el('dd','',number(value)));figures.append(item);}
  const buttons=el('div','pr-band-actions'),add=projectButton('',()=>openSubprojectDrawer(detail),'primary pr-cta');add.append(icon('folder-plus'),document.createTextNode('Add subproject'));buttons.append(add);
  band.append(seal,copy,figures,buttons);
  const list=el('section','pr-card pr-sub-list');list.setAttribute('aria-labelledby','prSubTitle');
  const listTitle=el('h3','','Subprojects');listTitle.id='prSubTitle';list.append(listTitle);
  if(subs.length){
   const table=el('div','pr-list');table.setAttribute('role','table');table.setAttribute('aria-label','Subprojects');
   const headRow=el('div','pr-row pr-row-head');headRow.setAttribute('role','row');
   for(const label of ['Subproject','Status','Journey: keys checked → mismatching columns','Latest round','Last run']){const cell=el('span','',label);cell.setAttribute('role','columnheader');headRow.append(cell);}
   table.append(headRow);for(const sub of subs)table.append(projectRow(sub));list.append(table);
  }else list.append(el('p','pr-sub','Subprojects appear here once you add them.'));
  page.append(head,band,list);dashboard.append(page);fitPage();
 }
 // A subproject is a project of its own, inside a parent that only groups.
 async function openSubprojectDrawer(parent){
  openProjectDrawer('Add subproject');
  const body=$('projectDrawerBody'),error=$('projectDrawerError');body.classList.add('pr-drawer','pr-round-drawer','pr-new-drawer');
  body.append(el('p','pr-sub',`Part of ${parent.project.name}. It runs its own rounds and is signed off on its own.`));
  const step=(n,label,control)=>{const section=el('section','pr-step'),head=el('div','pr-step-head'),title=el('label','',label);
   title.htmlFor=control.id;head.append(el('span','pr-step-n',String(n)),title);section.append(head,control);return section;};
  const name=el('input');name.id='prSubName';name.maxLength=100;name.placeholder='e.g. Cards, North region';name.autocomplete='off';
  const description=el('textarea');description.id='prSubDescription';description.rows=2;description.maxLength=2000;description.placeholder='What it checks (optional)';description.setAttribute('aria-label','Description');
  const named=step(1,'Name it',name);named.append(description);
  const template=el('select');template.id='prSubTemplate';template.add(new Option('No template',''));
  const templated=step(2,'Start from a template',template);templated.append(el('p','pr-sub','Each round starts with the template’s column mapping, keys and rules.'));
  api('/api/profiles').then(result=>{for(const profile of result.profiles)template.add(new Option(profile.name,profile.id));}).catch(()=>{});
  const foot=el('div','pr-drawer-foot pr-round-foot'),create=projectButton('',async()=>{
   error.textContent='';
   if(!name.value.trim()){error.textContent='Enter a subproject name.';name.focus();return;}
   const result=await api('/api/projects',{name:name.value,description:description.value,parent_id:parent.project.id,profile_id:template.value||null});
   $('projectDrawer').close();await selectProject(result.id);
  },'primary pr-cta');create.append(icon('folder-plus'),document.createTextNode('Create subproject'));
  foot.append(el('p','pr-round-summary','You start its round 1 next.'),create);
  body.append(named,templated,foot);name.focus();
 }
 // New project, in the same steps as the other project drawers: name it, say what it holds, then its settings.
 // From the upload page (onCreated) a project always takes comparisons, so the choice isn't offered there.
 createProjectDrawer=function(onCreated){
  openProjectDrawer('New project');
  const body=$('projectDrawerBody'),error=$('projectDrawerError');
  // The round drawer's option cards are reused, so the drawer carries its class too.
  body.classList.add('pr-drawer','pr-round-drawer','pr-new-drawer');
  const step=(n,label,control)=>{const section=el('section','pr-step'),head=el('div','pr-step-head'),title=el(control?'label':'span','',label);
   if(control)title.htmlFor=control.id;head.append(el('span','pr-step-n',String(n)),title);section.append(head);return section;};
  // 1. Name and description.
  const name=el('input');name.id='prNewName';name.maxLength=100;name.placeholder='e.g. Q3 ledger migration';name.autocomplete='off';
  const description=el('textarea');description.id='prNewDescription';description.rows=2;description.maxLength=2000;description.placeholder='What it checks and why (optional)';description.setAttribute('aria-label','Description');
  const named=step(1,'Name it',name);named.append(name,description);
  // 2. What it holds.
  const kinds=el('fieldset','pr-step pr-choice'),legend=el('legend','pr-step-head');legend.append(el('span','pr-step-n','2'),document.createTextNode('What it holds'));kinds.append(legend);
  const options=el('div','pr-options');
  const option=(value,glyph,title,text)=>{const card=el('label','pr-opt'),radio=el('input');radio.type='radio';radio.name='prNewKind';radio.value=value;radio.className='pr-sr-radio';
   const copy=el('span','pr-opt-copy');copy.append(el('b','',title),el('span','pr-opt-note',text));
   const mark=el('span','pr-opt-icon'),check=el('span','pr-opt-check');mark.append(icon(glyph));check.append(icon('check'));
   card.append(radio,mark,copy,check);radio.addEventListener('change',sync);options.append(card);return radio;};
  const rounds=option('rounds','git-compare-arrows','Two files, compared in rounds','Start with a few random keys and grow to all of them, then sign off.');
  const group=option('group','folder-kanban','A group of subprojects','One subproject per pair of files. See how many are signed off and what’s left.');
  rounds.checked=true;kinds.append(options);
  // 3. Template, for a project that runs rounds.
  const template=el('select');template.id='prNewTemplate';template.add(new Option('No template',''));
  const templated=step(3,'Start from a template',template);templated.append(template,el('p','pr-sub','Each round starts with the template’s column mapping, keys and rules, so you only choose the files.'));
  api('/api/profiles').then(result=>{for(const profile of result.profiles)template.add(new Option(profile.name,profile.id));if(!result.profiles.length)templated.querySelector('.pr-sub').textContent='No templates yet. Save one from a project’s round to reuse its settings.';}).catch(()=>{});
  const foot=el('div','pr-drawer-foot pr-round-foot'),summary=el('p','pr-round-summary');
  const create=projectButton('',async()=>{
   error.textContent='';
   if(!name.value.trim()){error.textContent='Enter a project name.';name.focus();return;}
   const isGroup=group.checked&&!onCreated;
   const result=await api('/api/projects',{name:name.value,description:description.value,profile_id:isGroup?null:template.value||null});
   activeProject=result.id;projectOffset=0;$('projectDrawer').close();
   if(typeof onCreated==='function'){await onCreated(result.id);return;}
   if(isGroup){await selectProject(result.id);openSubprojectDrawer(projectDetail);return;}
   await loadProjects();
  },'primary pr-cta');create.append(icon('folder-plus'),document.createTextNode('Create project'));
  foot.append(summary,create);
  body.append(named);if(!onCreated)body.append(kinds);body.append(templated,foot);
  function sync(){
   const isGroup=group.checked&&!onCreated;
   templated.hidden=isGroup;templated.querySelector('.pr-step-n').textContent=onCreated?'2':'3';
   summary.textContent=isGroup?'You add its first subproject next.':onCreated?'This comparison is attached to it.':'You start round 1 next, from the project page.';
  }
  sync();name.focus();
 };
 // One drawer per round, opened from its number or date: its date, its place among the rounds, and removing it.
 function openDateDrawer(detail,round){
  const rounds=detail.progress.rounds,signed=detail.progress.signoff?.round_id===round.id;
  openProjectDrawer(`Round ${round.n}`);
  const body=$('projectDrawerBody'),error=$('projectDrawerError');body.classList.add('pr-drawer','pr-round-drawer','pr-new-drawer','pr-round-settings');
  body.append(el('p','pr-sub',`${round.title||'Comparison'} · ran on ${day(round.finished||round.created)}`));
  const refresh=async next=>{$('projectDrawer').close();projectDetail=next||await api('/api/projects/'+detail.project.id);renderProject(projectDetail);};
  const step=(n,label,id)=>{const section=el('section','pr-step'),head=el('div','pr-step-head'),title=el(id?'label':'span','',label);if(id)title.htmlFor=id;head.append(el('span','pr-step-n',String(n)),title);section.append(head);return section;};
  const row=(...children)=>{const line=el('div','pr-template-row');line.append(...children);return line;};
  // 1. Date.
  const input=el('input');input.type='date';input.id='prRoundDate';input.value=round.as_of||'';
  const saveDate=async value=>{
   error.textContent='';
   const record=(await api('/api/projects/records?id='+round.id)).records[0];
   await api('/api/projects/records',{comparison_id:round.id,project_id:detail.project.id,status:record.audit_status,note:record.audit_note,reviewer:record.reviewer,as_of:value||null});
   await refresh();
  };
  const dated=step(1,'Date','prRoundDate');
  const saveButton=projectButton('',()=>{if(!input.value){error.textContent='Choose a date, or use the run date.';input.focus();return;}return saveDate(input.value);},'pr-ghost');saveButton.append(icon('calendar'),document.createTextNode('Save date'));
  dated.append(row(input,saveButton),el('p','pr-sub','The journey and reports show this date instead of the day the round ran.'));
  if(round.as_of)dated.append(projectButton('Use the run date instead',()=>saveDate(null),'pr-link'));
  body.append(dated);
  // 2. Position.
  let n=2;
  if(rounds.length>1){
   const place=el('select');place.id='prRoundPlace';
   for(const other of rounds)place.add(new Option(`Round ${other.n}`,String(other.n)));place.value=String(round.n);
   const move=projectButton('',async()=>{
    error.textContent='';const target=Number(place.value);if(target===round.n){error.textContent=`This is already round ${round.n}.`;return;}
    await refresh(await api(`/api/projects/${detail.project.id}/rounds`,{round_id:round.id,n:target}));
   },'pr-ghost');move.append(icon('arrow-down-up'),document.createTextNode('Move round'));
   const placed=step(n++,'Position','prRoundPlace');
   placed.append(row(place,move),el('p','pr-sub','The other rounds keep their order around it. Changes, fixes and the journey follow the new order.'));
   body.append(placed);
  }
  // 3. Remove from the project.
  const removal=step(n,'Remove from this project');removal.classList.add('pr-round-remove');
  const option=el('label','pr-delete-option'),box=el('input');box.type='checkbox';
  option.append(box,el('span','','Also delete the comparison and its results'));
  const hint=el('p','pr-sub','');
  const sync=()=>{hint.textContent=box.checked?'Its cell differences and reports are deleted. This can’t be undone.':'It stays in Job history, no longer in this project.';text.textContent=box.checked?`Delete round ${round.n}`:`Remove round ${round.n}`;};
  const text=el('span','');
  const remove=projectButton('',async()=>{
   error.textContent='';
   const record=(await api('/api/projects/records?id='+round.id)).records[0];
   await api('/api/projects/records',{comparison_id:round.id,project_id:null,status:record.audit_status,note:record.audit_note,reviewer:record.reviewer});
   if(box.checked)await api('/api/jobs/'+round.id,undefined,'DELETE');
   await refresh();
  },'pr-danger');remove.append(icon('trash-2'),text);
  box.addEventListener('change',sync);sync();
  removal.append(option,hint);
  if(signed)removal.append(el('p','pr-round-warn','This is the signed-off round. Removing it reopens the project.'));
  removal.append(row(remove));
  body.append(removal);
 }
 // The page's height is what's left of the window below its top, so it never scrolls when it fits.
 function fitPage(){
  const page=document.querySelector('#projectsPanel .pr-page');if(!page)return;
  const scroller=document.scrollingElement,top=page.getBoundingClientRect().top+(scroller?.scrollTop||0);
  page.style.setProperty('--pr-view-h',Math.max(560,innerHeight-top-16)+'px');
  // Padding below the panel would still let the document scroll by a few pixels; take that off too.
  const extra=scroller?scroller.scrollHeight-innerHeight:0;
  if(extra>0)page.style.setProperty('--pr-view-h',Math.max(560,innerHeight-top-16-extra)+'px');
 }
 addEventListener('resize',()=>{if(activeProject)fitPage();});

 // Sign off the project on its latest round. At 100% match it's a confirmation; otherwise each column still
 // mismatching (and keys in only one file) needs a reason, which goes into the final report.
 function openSignoffDrawer(detail){
  const progress=detail.progress,latest=progress.rounds.at(-1),population=progress.population,issues=progress.issues||{};
  openProjectDrawer('Sign off project');
  const body=$('projectDrawerBody'),error=$('projectDrawerError');body.classList.add('pr-drawer');
  const coverage=population&&latest.keys_checked>=population?`all ${number(population)} keys`:`${number(latest.keys_checked)}${population?` of ${number(population)}`:''} keys`;
  const summary=el('div','pr-signoff-summary'+(latest.clean?' is-clean':' is-open'));
  summary.append(el('span','pr-tag '+(latest.clean?'is-signed_off':'is-ready'),latest.clean?'100% match':'Mismatches remain'),
   el('p','',latest.clean?`Round ${latest.n} matched 100% on ${coverage}.`:`Round ${latest.n} still has ${plural(latest.mismatching,'mismatching column')}${latest.left_only||latest.right_only?` and ${plural(latest.left_only+latest.right_only,'key')} in only one file`:''} on ${coverage}. Give a reason for each to sign off.`));
  if(latest.clean&&population&&latest.keys_checked<population)summary.append(el('small','',`This round checked ${(latest.keys_checked*100/population).toFixed(1)}% of the keys. You can sign off now; the report says so.`));
  body.append(summary);
  const reasons=[];let sharedArea=null;
  if(!latest.clean){
   const field=el('fieldset','pr-field pr-reasons');field.append(el('legend','','Reasons'));
   const open=[...(issues.still?.items||[]),...(issues.new?.items||[])].sort((a,b)=>b.cells-a.cells);
   const reason=(key,title,detailText)=>{const row=el('label','pr-reason'),head=el('span','pr-reason-head');head.append(el('code','',title),el('small','',detailText));
    const area=el('textarea');area.rows=2;area.maxLength=2000;area.placeholder='Why is this difference acceptable?';area.dataset.key=key;area.addEventListener('input',()=>{row.classList.remove('is-missing');error.textContent='';});
    row.append(head,area);field.append(row);reasons.push(area);};
   // The ten columns with the most mismatched cells get their own reasons; one shared reason covers the rest,
   // which can still be given individually.
   const total=(issues.still?.total||0)+(issues.new?.total||0),own=10;
   for(const item of open.slice(0,own))reason('column:'+item.column,item.column,`${plural(item.cells,'cell')} · since round ${item.since}`);
   if(latest.left_only||latest.right_only)reason('keys','Keys in only one file',`${number(latest.left_only)} only in File 1 · ${number(latest.right_only)} only in File 2`);
   if(total>own){
    const rest=open.slice(own),shared=el('label','pr-reason pr-shared'),head=el('span','pr-reason-head');
    head.append(el('b','',`The other ${plural(total-own,'column')}`),el('small','',rest.slice(0,4).map(item=>item.column).join(', ')+(total-own>4?', …':'')));
    const area=el('textarea');area.rows=2;area.maxLength=2000;area.placeholder='One reason for all of these';area.dataset.key='others';area.addEventListener('input',()=>{shared.classList.remove('is-missing');error.textContent='';});
    shared.append(head,area);field.append(shared);sharedArea=area;
    if(rest.length){const each=projectButton(`Give each its own reason`,()=>{for(const item of rest)reason('column:'+item.column,item.column,`${plural(item.cells,'cell')} · since round ${item.since}`);field.append(shared);
      area.placeholder=total>open.length?`Required for the ${plural(total-open.length,'column')} not listed`:'Optional: used for any left blank';each.remove();},'pr-link');field.append(each);}
   }
   body.append(field);
  }
  const who=el('div','pr-field'),whoLabel=el('label','','Signed off by');whoLabel.htmlFor='prSignReviewer';
  const reviewer=el('input');reviewer.id='prSignReviewer';reviewer.maxLength=100;reviewer.autocomplete='name';reviewer.placeholder='Your name';who.append(whoLabel,reviewer);
  const noteField=el('div','pr-field'),noteLabel=el('label','','Note (optional)');noteLabel.htmlFor='prSignNote';
  const note=el('textarea');note.id='prSignNote';note.rows=2;note.maxLength=2000;note.placeholder='Anything a reader of the final report should know';noteField.append(noteLabel,note);
  const includes=el('p','pr-includes',`The final report has the sign-off, the journey, every round, ${latest.clean?'':'your reasons, '}and each round's HTML report attached (${plural(progress.rounds.length,'report')}).`);
  const go=projectButton('',async()=>{
   error.textContent='';
   // A column needs its own reason unless the shared one is filled in; the shared one is needed while columns
   // without a box of their own remain.
   const sharedText=sharedArea?.value.trim(),listed=reasons.filter(area=>area.dataset.key.startsWith('column:')).length;
   const unlisted=sharedArea?((progress.issues.still?.total||0)+(progress.issues.new?.total||0))-listed:0;
   const missing=reasons.filter(area=>!area.value.trim()&&!(sharedText&&area.dataset.key!=='keys'));
   if(sharedArea&&unlisted>0&&!sharedText)missing.push(sharedArea);
   for(const area of missing)area.closest('.pr-reason').classList.add('is-missing');
   if(missing.length){error.textContent=`Give a reason for ${plural(missing.length,'item')} to sign off.`;missing[0].focus();return;}
   if(!reviewer.value.trim()){error.textContent='Enter your name to sign off.';reviewer.focus();return;}
   const payload={columns:{},keys:'',others:sharedText||''};for(const area of reasons){if(area.dataset.key==='keys')payload.keys=area.value;else if(area.value.trim())payload.columns[area.dataset.key.slice(7)]=area.value;}
   go.disabled=true;go.lastChild.textContent='Creating the report…';
   try{const result=await api(`/api/projects/${detail.project.id}/signoff`,{reviewer:reviewer.value,note:note.value,reasons:payload});projectDetail=result;$('projectDrawer').close();renderProject(result);}
   finally{go.disabled=false;go.lastChild.textContent='Sign off and create report';}
  },'primary pr-cta');go.append(icon('badge-check'),document.createTextNode('Sign off and create report'));
  const foot=el('div','pr-drawer-foot');foot.append(go);
  body.append(who,noteField,includes,foot);
  (reasons[0]||reviewer).focus();
 }

 // A project travels as a .zip of its data: rounds, results, audit, activity, sign-offs and template. The app that
 // imports it builds the reports from that data with its own templates.
 function projectReport(detail){
  const link=document.createElement('a');link.href=`/api/projects/${detail.project.id}/report?token=${encodeURIComponent(token)}`;link.download='';
  document.body.append(link);link.click();link.remove();
 }
 function exportProject(detail){
  const link=document.createElement('a');link.href=`/api/projects/${detail.project.id}/export?token=${encodeURIComponent(token)}`;link.download='';
  document.body.append(link);link.click();link.remove();
 }
 const importInput=el('input');importInput.type='file';importInput.accept='.zip,application/zip';importInput.hidden=true;document.body.append(importInput);
 importInput.addEventListener('change',()=>{const file=importInput.files[0];importInput.value='';if(file)openImportDrawer(file);});
 function importButton(){const button=projectButton('',()=>importInput.click(),'pr-ghost pr-import');button.append(icon('upload'),document.createTextNode('Import project'));return button;}
 async function openImportDrawer(file){
  openProjectDrawer('Import project');
  const drawer=$('projectDrawer'),body=$('projectDrawerBody'),error=$('projectDrawerError');body.classList.add('pr-drawer','pr-import-drawer');
  const reading=el('p','pr-import-reading');reading.append(icon('loader-circle'),el('span','',`Reading ${file.name}…`));body.append(reading);
  let preview;
  try{
   const response=await fetch('/api/projects/import',{method:'POST',headers:{'X-App-Token':token,'Content-Type':'application/zip'},body:file});
   preview=await response.json();if(!response.ok)throw new Error(preview.error||'The file couldn’t be read');
  }catch(failure){reading.remove();error.textContent=failure.message;return;}
  reading.remove();
  // Closing without importing drops the upload.
  let imported=false;
  drawer.addEventListener('close',()=>{if(!imported)fetch(`/api/projects/import/${preview.upload_id}`,{method:'DELETE',headers:{'X-App-Token':token}}).catch(()=>{});},{once:true});
  const card=el('section','pr-import-card'),head=el('div','pr-import-head'),mark=el('span','pr-import-mark'),words=el('div','pr-import-words');
  mark.append(icon('folder-kanban'));words.append(el('strong','',preview.name),el('span','',`Exported ${day(preview.exported)} · created ${day(preview.created)}`));head.append(mark,words);
  const facts=el('dl','pr-import-facts');
  // A project with subprojects comes in whole; the preview lists them.
  const subs=preview.subprojects||[];
  for(const [label,value] of subs.length?[['Subprojects',number(subs.length)],['Rounds',number(preview.rounds)],['Sign-offs',number(preview.signoffs)]]:[['Rounds',number(preview.rounds)],['Sign-offs',number(preview.signoffs)],['Template',preview.template||'None']]){const item=el('div');item.append(el('dt','',label),el('dd','',value));facts.append(item);}
  card.append(head,facts);if(preview.description)card.append(el('p','pr-import-description',preview.description));
  if(subs.length){const list=el('p','pr-import-subs');list.append(icon('folder-kanban'),el('span','',subs.join(', ')));card.append(list);}
  const field=el('div','pr-field'),label=el('label','','Project name'),input=el('input');input.id='prImportName';input.maxLength=100;label.htmlFor=input.id;
  const clash=el('p','pr-import-clash');clash.setAttribute('role','alert');clash.hidden=true;
  const showClash=name=>{clash.replaceChildren(icon('triangle-alert'),el('span','',`A project named “${name}” already exists. Give this one a different name to import it.`));clash.hidden=false;field.classList.add('has-clash');};
  input.value=preview.exists?`${preview.name} (imported)`.slice(0,100):preview.name;
  if(preview.exists)showClash(preview.name);
  input.addEventListener('input',()=>{clash.hidden=true;field.classList.remove('has-clash');error.textContent='';});
  field.append(label,input,clash);
  const note=el('p','pr-sub','Every round comes in with its cell differences and other results, audit statuses, activity and sign-off. Reports are built here from that data.');
  const foot=el('div','pr-drawer-foot'),text=el('span','','Import project');
  const go=projectButton('',async()=>{
   error.textContent='';const name=input.value.trim();
   if(!name){error.textContent='Enter a project name.';input.focus();return;}
   go.disabled=true;text.textContent='Importing…';
   try{const result=await api(`/api/projects/import/${preview.upload_id}`,{name});imported=true;drawer.close();activeProject=result.id;projectOffset=0;await loadProjects();}
   catch(failure){go.disabled=false;text.textContent='Import project';if(failure.status===409){showClash(name);input.focus();input.select();}else error.textContent=failure.message;}
  },'primary pr-cta');go.append(icon('upload'),text);
  foot.append(go);body.append(card,field,note,foot);input.focus();input.select();
 }
 // Deleting a project can't be undone, so the drawer offers an export first and asks for the project's name.
 function openDeleteDrawer(detail){
  openProjectDrawer('Delete project');
  const body=$('projectDrawerBody'),error=$('projectDrawerError'),name=detail.project.name,count=detail.total||0;
  body.classList.add('pr-drawer','pr-delete-drawer');
  const warn=el('section','pr-delete-warn'),mark=el('span','pr-delete-mark'),words=el('div','pr-import-words');
  mark.append(icon('trash-2'));
  const subs=detail.subprojects||[];
  words.append(el('strong','',name),el('span','',subs.length?`Its ${plural(subs.length,'subproject')}, with their rounds, activity and sign-offs, are deleted too. This can’t be undone.`:`Its ${plural(detail.progress.rounds.length,'round')}, activity, sign-offs and sign-off report are deleted. This can’t be undone.`));
  warn.append(mark,words);
  const keep=el('div','pr-delete-keep');keep.hidden=!!detail.parent;
  keep.append(el('span','','Want a copy? Export the project first; you can import it again later.'),projectButton('',()=>exportProject(detail),'pr-ghost'));
  keep.lastChild.append(icon('download'),document.createTextNode('Export project'));
  const option=el('label','pr-delete-option'),box=el('input');box.type='checkbox';box.checked=true;
  option.append(box,el('span','',subs.length?'Also delete the subprojects’ comparisons and their results':count?`Also delete its ${plural(count,'comparison')} and their results`:'Also delete its comparisons'));
  const hint=el('p','pr-sub','');
  const sync=()=>{hint.textContent=box.checked?'Cell differences, reports and source files of those comparisons are removed too.':'The comparisons stay in comparison history, no longer in a project.';};
  box.addEventListener('change',sync);sync();
  const field=el('div','pr-field'),label=el('label','',`Type the project name to confirm`),input=el('input');input.id='prDeleteName';input.autocomplete='off';input.placeholder=name;label.htmlFor=input.id;
  field.append(label,input);
  const foot=el('div','pr-drawer-foot'),text=el('span','','Delete project');
  const go=projectButton('',async()=>{
   error.textContent='';go.disabled=true;text.textContent='Deleting…';
   try{
    const result=await api('/api/projects/'+detail.project.id,{comparisons:box.checked},'DELETE');
    $('projectDrawer').close();projectDetail=null;
    // A deleted subproject returns to its parent; anything else to all projects.
    if(detail.parent)await selectProject(detail.parent.id);else{activeProject=null;document.body.classList.remove('pr-project-open');await loadProjects();}
    if(typeof notify==='function')notify('success','Project deleted',result.comparisons?`${name} and ${plural(result.comparisons,'comparison')} were deleted.`:`${name} was deleted.`);
   }catch(failure){go.disabled=false;text.textContent='Delete project';error.textContent=failure.message;}
  },'pr-danger');go.append(icon('trash-2'),text);go.disabled=true;
  input.addEventListener('input',()=>{go.disabled=input.value.trim()!==name.trim();});
  foot.append(go);body.append(warn,keep,option,hint,field,foot);input.focus();
 }
 // A project's template is a saved set of round settings; each new round starts with it.
 async function openTemplateDrawer(detail){
  openProjectDrawer('Project template');
  const body=$('projectDrawerBody'),error=$('projectDrawerError'),current=detail.template,latest=detail.progress.rounds.at(-1),url=`/api/projects/${detail.project.id}/template`;
  body.classList.add('pr-drawer','pr-template-drawer');
  body.append(el('p','pr-sub','A template holds a round’s settings: column mapping, keys, ignored columns and value rules. Each new round starts with it, so you only choose the files.'));
  const refresh=async()=>{$('projectDrawer').close();projectDetail=await api('/api/projects/'+detail.project.id);renderProject(projectDetail);};
  if(current){
   const card=el('section','pr-template-current'),mark=el('span','pr-import-mark'),words=el('div','pr-import-words');
   mark.append(icon('layout-template'));words.append(el('strong','',current.name),el('span','','New rounds start with this template.'));
   card.append(mark,words,projectButton('Stop using',async()=>{await api(url,{},'DELETE');await refresh();},'pr-ghost'));body.append(card);
  }
  const save=el('section','pr-field pr-template-save');
  if(latest){
   const label=el('label','',`Save round ${latest.n}’s settings as a template`),row=el('div','pr-template-row'),input=el('input');
   input.id='prTemplateName';input.maxLength=100;input.value=`${detail.project.name} settings`.slice(0,100);label.htmlFor=input.id;
   const button=projectButton('',async()=>{error.textContent='';await api(url,{name:input.value});await refresh();},'primary pr-cta');button.append(icon('layout-template'),document.createTextNode('Save template'));
   row.append(input,button);save.append(label,row);
  }else save.append(el('p','pr-sub','Run round 1, then save its settings here.'));
  body.append(save);
  const profiles=(await api('/api/profiles')).profiles.filter(profile=>profile.id!==current?.id);
  if(profiles.length){
   const use=el('section','pr-field pr-template-use'),label=el('label','','Or use a saved template'),row=el('div','pr-template-row'),select=el('select');
   select.id='prTemplatePick';label.htmlFor=select.id;for(const profile of profiles)select.add(new Option(profile.name,profile.id));
   row.append(select,projectButton('Use template',async()=>{error.textContent='';await api(url,{profile_id:select.value});await refresh();},'pr-ghost'));
   use.append(label,row);body.append(use);
  }
 }
 // The project drawer is shared; only the round drawer uses its own layout.
 const openDrawerBeforeRound=openProjectDrawer;openProjectDrawer=function(...args){$('projectDrawerBody').classList.remove('pr-drawer');return openDrawerBeforeRound(...args);};
 // Start round: the sample size is the user's choice each time. Keys can carry the previous round's (to confirm its
 // fixes), be all new, or come from the user's own sample files. The files themselves are chosen next, in the usual
 // Compare files flow, because fixes arrive as new deliveries.
 function openRoundDrawer(detail,next){
  const progress=detail.progress,latest=progress.rounds.at(-1),population=progress.population;
  // Carrying keys forward needs an earlier sampled round; a round on every key has no sample to carry.
  const carryReason=!latest?'Available from round 2.':['files','all'].includes(latest.how)?`Round ${latest.n} compared every key in its files, so there's no sample to carry.`:'';
  openProjectDrawer('Start round '+next);
  const body=$('projectDrawerBody'),error=$('projectDrawerError');body.classList.add('pr-drawer','pr-round-drawer');
  body.append(el('p','pr-sub','Choose how many keys to compare and how to pick them. You choose the files next.'));
  const parse=()=>Number(String(input.value).replace(/[^0-9]/g,''))||0;
  const isAll=()=>population>0&&parse()>=population;
  // 1. How many keys: the number, a coverage bar against all keys, and quick picks.
  const size=el('section','pr-step'),sizeHead=el('div','pr-step-head'),sizeTitle=el('label','','How many keys');sizeTitle.htmlFor='prRoundSize';
  sizeHead.append(el('span','pr-step-n','1'),sizeTitle);
  const row=el('div','pr-size'),input=el('input');input.id='prRoundSize';input.inputMode='numeric';input.autocomplete='off';
  const unit=el('span','pr-unit','keys');row.append(input,unit);
  const bar=el('div','pr-cover'),fill=el('i'),share=el('span','pr-share');bar.append(fill);
  const quick=el('div','pr-quick');quick.setAttribute('role','group');quick.setAttribute('aria-label','Quick sizes');
  const pick=value=>{input.value=number(value);sync();input.focus();};
  for(const value of [10,50,100,1000,10000,100000].filter(v=>!population||v<population).slice(-4)){const chip=el('button','',number(value));chip.type='button';chip.addEventListener('click',()=>pick(value));quick.append(chip);}
  if(population){const all=el('button','pr-quick-all','All keys');all.type='button';all.addEventListener('click',()=>pick(population));quick.append(all);}
  size.append(sizeHead,row,bar,share,quick);
  // 2. Which keys: option cards; one that doesn't apply says why.
  const choice=el('fieldset','pr-step pr-choice'),legend=el('legend','pr-step-head');legend.append(el('span','pr-step-n','2'),document.createTextNode('Which keys'));choice.append(legend);
  const options=el('div','pr-options'),allNote=el('p','pr-all-note');allNote.append(icon('check-check'),document.createTextNode('Every key in File 1 is compared, so there\'s nothing to choose.'));
  const option=(value,name,title,text)=>{const card=el('label','pr-opt'),radio=el('input');radio.type='radio';radio.name='prRoundKeys';radio.value=value;radio.className='pr-sr-radio';
   const copy=el('span','pr-opt-copy'),note=el('span','pr-opt-note',text);copy.append(el('b','',title),note);
   card.append(radio,el('span','pr-opt-icon'),copy,el('span','pr-opt-check'));card.querySelector('.pr-opt-icon').append(icon(name));card.querySelector('.pr-opt-check').append(icon('check'));
   radio.addEventListener('change',sync);options.append(card);return {card,radio,note};};
  const carry=option('carry','layers',latest?`Round ${latest.n}'s keys plus new random keys`:'Previous round’s keys plus new ones','');
  const random=option('random','shuffle','New random keys','A fresh random sample from File 1’s keys.');
  const files=option('files','file-up','My own sample files','Compare every key in the files you upload for this round.');
  choice.append(options,allNote);
  // Summary and action.
  const seed=Math.floor(Math.random()*1000000);
  const foot=el('div','pr-drawer-foot pr-round-foot'),summary=el('p','pr-round-summary'),seedLine=el('span','pr-seed');
  const go=projectButton('',()=>{
   error.textContent='';
   const mode=body.querySelector('input[name=prRoundKeys]:checked')?.value,n=parse();
   if(mode!=='files'&&!isAll()&&!n){error.textContent='Enter how many keys to compare.';input.focus();return;}
   if(mode==='carry'&&n<=latest.keys_checked){error.textContent=`Round ${latest.n} compared ${number(latest.keys_checked)} keys. Choose more to add new ones.`;input.focus();return;}
   const sample=mode==='files'||isAll()?null:{size:n,mode,seed,...(mode==='carry'?{from:latest.id}:{})};
   const round={project:detail.project.id,name:detail.project.name,n:next,population,sample,previous:latest?{n:latest.n,keys:latest.keys_checked}:null,template:detail.template||null,as_of:asOf.value||null};
   try{sessionStorage.setItem(ROUND_KEY,JSON.stringify(round));}catch{}
   $('projectDrawer').close();localStorage.removeItem('keywise-job');localStorage.removeItem(workspaceViewKey);softReload();
  },'primary pr-cta');go.append(document.createTextNode('Choose files'),icon('arrow-right'));
  const copy=el('div');copy.append(summary,seedLine);foot.append(copy,go);
  // 3. An optional date for the round, shown on the journey instead of the day it runs.
  const dated=el('section','pr-step pr-round-date'),dateHead=el('div','pr-step-head'),dateTitle=el('label','','Date for this round');dateTitle.htmlFor='prRoundAsOf';
  dateHead.append(el('span','pr-step-n','3'),dateTitle,el('span','pr-optional','Optional'));
  const asOf=el('input');asOf.type='date';asOf.id='prRoundAsOf';
  dated.append(dateHead,asOf,el('p','pr-sub','For example the business date of the files. The journey shows it instead of the day the round runs.'));
  body.append(size,choice,dated,foot);
  function sync(){
   const n=parse(),all=isAll(),mode=body.querySelector('input[name=prRoundKeys]:checked')?.value;
   const pct=population?Math.min(100,n*100/population):0;
   fill.style.width=(population?Math.max(n?1.5:0,pct):0)+'%';
   share.textContent=!population?'':all?`All ${number(population)} keys`:n?`${pct<1?pct.toFixed(2):pct.toFixed(1)}% of ${number(population)} keys`:`of ${number(population)} keys`;
   for(const button of quick.children)button.setAttribute('aria-pressed',String(button.classList.contains('pr-quick-all')?all:parse()===Number(button.textContent.replace(/[^0-9]/g,''))));
   // A round on every key needs no choice of keys; own files ignore the size.
   options.hidden=all;allNote.hidden=!all;input.disabled=mode==='files';size.classList.toggle('is-muted',mode==='files');
   const carryOff=!!carryReason||(latest&&n<=latest.keys_checked);
   carry.radio.disabled=!!carryReason;carry.card.classList.toggle('is-disabled',!!carryReason);
   carry.note.textContent=carryReason||(n>latest.keys_checked?`Re-checks round ${latest.n}'s ${number(latest.keys_checked)} keys and adds ${number(n-latest.keys_checked)} new ones.`:`Choose more than ${number(latest.keys_checked)} keys to add new ones.`);
   carry.card.classList.toggle('is-short',!carryReason&&carryOff);
   const chosen=all?'all':mode;
   summary.textContent={all:`Round ${next} compares every key in the files.`,files:`Round ${next} compares every key in the files you upload.`,
    random:`Round ${next} compares ${n?plural(n,'random key'):'random keys'} from File 1.`,
    carry:`Round ${next} compares ${n?number(n):'—'} keys: round ${latest?.n}'s ${number(latest?.keys_checked||0)} plus ${n>(latest?.keys_checked||0)?number(n-latest.keys_checked):'no'} new.`}[chosen]||'';
   seedLine.textContent=chosen==='random'||chosen==='carry'?`Seed ${seed} · saved with the round so the same keys can be drawn again`:'';
  }
  const suggestion=latest?Math.min(population||Infinity,Math.max(latest.keys_checked*5,10)):10;
  input.value=number(suggestion);input.addEventListener('input',sync);
  (carryReason?random:carry).radio.checked=true;
  sync();input.focus();input.select();
 }

 // While a round is being set up, the compare flow says so, and the start request carries the sample and project.
 const banner=el('div','pr-round-banner');banner.setAttribute('role','status');banner.hidden=true;
 // Before a new comparison: is it part of a project? On its own is the default. A round of a project goes through
 // that project's Start round drawer, so it gets the project's template, sampling and date.
 // It's a dialog, asked once per new comparison: answering, Escape or closing it means "on its own".
 const choice=el('section','ds-project-choice'),choiceDialog=el('dialog','ds-choice-dialog');choiceDialog.setAttribute('aria-labelledby','dsChoiceTitle');
 const CHOICE_KEY='ds-project-choice';
 const answered=()=>{try{return sessionStorage.getItem(CHOICE_KEY)==='1';}catch{return false;}};
 const setAnswered=value=>{try{value?sessionStorage.setItem(CHOICE_KEY,'1'):sessionStorage.removeItem(CHOICE_KEY);}catch{}};
 let resetChoice=()=>{};
 {
  const head=el('div','ds-choice-head'),title=el('strong','','Is this comparison part of a project?');title.id='dsChoiceTitle';
  const dismiss=el('button','ds-choice-close');dismiss.type='button';dismiss.setAttribute('aria-label','Close: compare on its own');dismiss.append(icon('x'));
  dismiss.addEventListener('click',()=>{setAnswered(true);choiceDialog.close();});
  head.append(title,el('span','','A project runs its comparisons as rounds, with its template and settings.'),dismiss);
  const options=el('div','ds-choice-options');options.setAttribute('role','radiogroup');options.setAttribute('aria-labelledby','dsChoiceTitle');
  const option=(value,glyph,label,note)=>{const card=el('label','ds-choice-opt'),radio=el('input');radio.type='radio';radio.name='dsProjectChoice';radio.value=value;radio.className='pr-sr-radio';
   const mark=el('span','ds-choice-icon'),copy=el('span','ds-choice-copy');mark.append(icon(glyph));copy.append(el('b','',label),el('span','',note));
   card.append(radio,mark,copy);options.append(card);return radio;};
  const own=option('own','file-diff','On its own','Compare two files once. You can still attach it to a project later.');
  const round=option('round','folder-kanban','A round of a project','Uses the project’s template, sampling and date.');
  const picker=el('div','ds-choice-projects');picker.hidden=true;
  const search=el('input','ds-choice-search');search.type='search';search.placeholder='Find a project';search.setAttribute('aria-label','Find a project');
  const list=el('div','ds-choice-list');list.setAttribute('role','list');
  const status=el('p','ds-choice-status');status.setAttribute('role','status');
  picker.append(search,list,status);
  choice.append(head,options,picker);
  let loaded=false;
  async function fill(){
   list.replaceChildren(el('p','ds-choice-empty','Loading projects…'));
   let projects=[];try{projects=(await api('/api/projects')).projects||[];}catch(error){list.replaceChildren(el('p','ds-choice-empty','Projects could not be loaded.'));return;}
   const byId=new Map(projects.map(project=>[project.id,project])),items=[];
   const item=(project,parent)=>{
    const next=(project.rounds||[]).length+1,button=projectButton('',async()=>{
     status.textContent='Opening '+project.name+'…';
     try{const detail=await api('/api/projects/'+project.id);status.textContent='';setAnswered(true);choiceDialog.close();openRoundDrawer(detail,detail.progress.rounds.length+detail.progress.running.length+1);}
     catch(error){status.textContent=error.message;}
    },'ds-choice-item'+(parent?' is-child':''));
    button.dataset.search=`${parent?.name||''} ${project.name}`.toLowerCase();
    button.append(el('span','ds-choice-name',project.name),statusTag(project.status,project.status_label),el('small','',`Round ${next} next`));
    items.push(button);
   };
   for(const project of projects.filter(project=>!project.parent_id)){
    const subs=(project.subprojects||[]).filter(sub=>byId.has(sub.id));
    if(!subs.length){item(project,null);continue;}
    const group=el('div','ds-choice-group');group.dataset.search=project.name.toLowerCase();group.append(icon('folder-kanban'),el('span','',project.name));items.push(group);
    for(const sub of subs)item(byId.get(sub.id),project);
   }
   list.replaceChildren(...(items.length?items:[el('p','ds-choice-empty','No projects yet. Create one in Projects, then come back.')]));
   search.hidden=projects.length<7;loaded=true;
  }
  search.addEventListener('input',()=>{const q=search.value.toLowerCase();
   for(const button of list.querySelectorAll('.ds-choice-item'))button.hidden=!button.dataset.search.includes(q);
   for(const group of list.querySelectorAll('.ds-choice-group')){let next=group.nextElementSibling,any=false;while(next?.classList.contains('is-child')){any=any||!next.hidden;next=next.nextElementSibling;}group.hidden=!any;}});
  const sync=()=>{picker.hidden=!round.checked;choiceDialog.classList.toggle('is-picking',round.checked);if(round.checked&&!loaded)fill();};
  // On its own needs nothing more: the dialog closes as soon as it's chosen.
  own.addEventListener('change',()=>{if(own.checked){setAnswered(true);choiceDialog.close();}});
  round.addEventListener('change',()=>{sync();if(round.checked)(search.hidden?list.querySelector('.ds-choice-item'):search)?.focus();});
  resetChoice=()=>{own.checked=round.checked=false;search.value='';loaded=false;sync();};
 }
 choiceDialog.append(choice);document.body.append(choiceDialog);
 choiceDialog.addEventListener('cancel',()=>setAnswered(true));
 // Ask when a new comparison begins: the files page, nothing uploaded yet, no project round set up, not yet answered.
 // Once a comparison exists, the next new one asks again.
 function syncChoice(){
  if(job)setAnswered(false);
  const ask=currentView==='uploadPanel'&&!job&&!pendingRound()&&!answered()&&!$('projectDrawer')?.open;
  if(ask&&!choiceDialog.open){resetChoice();choiceDialog.showModal();}
  else if(!ask&&choiceDialog.open&&(job||pendingRound()||currentView!=='uploadPanel'))choiceDialog.close();
 }
 function syncBanner(){
  syncChoice();
  const round=pendingRound();banner.hidden=!round||!['uploadPanel','headersPanel','keysPanel'].includes(currentView);
  if(!round)return;
  const sample=round.sample;
  const what=!sample?(round.population?'every key in the files':'every key in the files you choose'):sample.mode==='carry'?`${number(sample.size)} keys: round ${round.previous.n}'s ${number(round.previous.keys)} plus random keys`:`${number(sample.size)} random keys from File 1`;
  banner.replaceChildren(icon('flag'),el('span','',''),);
  const text=banner.querySelector('span');text.append(el('strong','',`Round ${round.n} of ${round.name}`),document.createTextNode(` · compares ${what}.`+(round.template?` Uses the template ${round.template.name}.`:'')+(round.as_of?` Dated ${asOfDay(round.as_of)}.`:'')));
  useRoundTemplate();
  const cancel=projectButton('Cancel round',()=>{forgetRoundTemplate(round);try{sessionStorage.removeItem(ROUND_KEY);}catch{}setAnswered(false);syncBanner();},'pr-link');banner.append(cancel);
 }
 const flow=$('mainWorkspace');flow?.querySelector('.workspace-topbar')?.after(banner);
 const goViewBeforeRound=goView;goView=async function(...args){const result=await goViewBeforeRound(...args);syncBanner();if(currentView!=='projectsPanel')clearDashHeading();if(currentView!=='projectsPanel')document.body.classList.remove('pr-project-open');else if(activeProject)fitPage();return result;};
 const panelBeforeRound=panel;panel=function(...args){const result=panelBeforeRound(...args);syncBanner();return result;};
 startConfiguration=function(){
  const config=configuration(),round=pendingRound();
  if(round){config.project_id=round.project;if(round.sample)config.sample=round.sample;if(round.as_of)config.as_of=round.as_of;}
  return config;
 };
 // A cancelled round's template must not carry over to the next ordinary comparison.
 function forgetRoundTemplate(round){
  const select=$('quickProfile');
  if(round?.template&&select&&select.value===round.template.id){select.value='';select.dispatchEvent(new Event('change'));}
 }
 // A round of a project with a template picks it in the upload step, so it's applied once the files are read.
 function useRoundTemplate(){
  const round=pendingRound(),select=$('quickProfile');
  if(!round?.template||!select||select.value||![...select.options].some(option=>option.value===round.template.id))return;
  select.value=round.template.id;select.dispatchEvent(new Event('change'));
 }
 // The template list loads on its own schedule; pick the template whenever its options change.
 if($('quickProfile'))new MutationObserver(useRoundTemplate).observe($('quickProfile'),{childList:true});
 // Once the round has started, it belongs to the project; the next comparison is an ordinary one again.
 const apiBeforeRound=api;api=async function(path,...rest){const result=await apiBeforeRound(path,...rest);if(/\/api\/jobs\/[a-f0-9]{32}\/start$/.test(path)&&pendingRound()){try{sessionStorage.removeItem(ROUND_KEY);}catch{}syncBanner();}return result;};
 syncBanner();
 }
}

// Date fields: the browser's own calendar ignores the app's theme, so every date input becomes a field that opens a
// calendar drawn here. The input stays (hidden) and keeps its id and YYYY-MM-DD value, so code reading it is unchanged.
{
 const UTC={timeZone:'UTC'};
 const parse=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?new Date(value+'T00:00:00Z'):null;
 const iso=date=>date.toISOString().slice(0,10);
 const shown=value=>parse(value)?.toLocaleDateString(undefined,{...UTC,day:'numeric',month:'short',year:'numeric'})||'';
 const todayIso=()=>{const now=new Date();return iso(new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())));};
 const weekdays=[...Array(7)].map((_,i)=>new Date(Date.UTC(2024,0,1+i)).toLocaleDateString(undefined,{...UTC,weekday:'short'}).slice(0,2));
 const native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 let openPicker=null;
 function enhance(input){
  if(input.dataset.themedDate)return;input.dataset.themedDate='1';
  const wrap=document.createElement('div');wrap.className='ds-date';input.before(wrap);
  const field=document.createElement('button');field.type='button';field.className='ds-date-field';field.id=(input.id||'date'+Math.random().toString(36).slice(2))+'Field';
  field.setAttribute('aria-haspopup','dialog');field.setAttribute('aria-expanded','false');
  const text=document.createElement('span');field.append(lucideNode('calendar'),text);
  input.type='hidden';wrap.append(field,input);
  for(const label of document.querySelectorAll(`label[for="${CSS.escape(input.id)}"]`))label.htmlFor=field.id;
  const render=()=>{const value=native.get.call(input);text.textContent=shown(value)||'Choose a date';field.classList.toggle('is-empty',!parse(value));};
  // Setting .value from code updates the field too.
  Object.defineProperty(input,'value',{configurable:true,get(){return native.get.call(input);},set(value){native.set.call(input,value||'');render();}});
  render();
  const commit=value=>{native.set.call(input,value||'');render();input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));};
  field.addEventListener('click',event=>{event.preventDefault();if(openPicker?.field===field){openPicker.close(true);return;}open(field,wrap,input,commit);});
 }
 function open(field,wrap,input,commit){
  openPicker?.close(false);
  const selected=parse(input.value),start=selected||parse(todayIso());
  let month=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),1)),focus=iso(start);
  const pop=document.createElement('div');pop.className='ds-date-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Choose a date');
  const head=document.createElement('div');head.className='ds-date-head';
  const title=document.createElement('strong');title.setAttribute('aria-live','polite');
  const nav=(name,label,delta)=>{const button=document.createElement('button');button.type='button';button.className='ds-date-nav';button.setAttribute('aria-label',label);button.append(lucideNode(name));
   button.addEventListener('click',()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+delta,1));focus=iso(month);draw(false);});return button;};
  head.append(nav('chevron-left','Previous month',-1),title,nav('chevron-right','Next month',1));
  const grid=document.createElement('div');grid.className='ds-date-grid';grid.setAttribute('role','grid');
  const foot=document.createElement('div');foot.className='ds-date-foot';
  const today=document.createElement('button');today.type='button';today.textContent='Today';today.addEventListener('click',()=>choose(todayIso()));
  const clear=document.createElement('button');clear.type='button';clear.textContent='Clear';clear.addEventListener('click',()=>choose(''));clear.hidden=!selected;
  foot.append(today,clear);pop.append(head,grid,foot);wrap.append(pop);
  field.setAttribute('aria-expanded','true');wrap.classList.add('is-open');
  function choose(value){commit(value);close(true);}
  function draw(moveFocus=true){
   title.textContent=month.toLocaleDateString(undefined,{...UTC,month:'long',year:'numeric'});
   grid.replaceChildren(...weekdays.map(name=>Object.assign(document.createElement('span'),{className:'ds-date-dow',textContent:name})));
   const first=(month.getUTCDay()+6)%7,days=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
   const now=todayIso(),chosen=input.value;
   for(let i=0;i<42;i++){
    const date=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth(),1-first+i)),value=iso(date);
    if(i>=35&&date.getUTCMonth()!==month.getUTCMonth()&&i-first>=days)break;
    const day=document.createElement('button');day.type='button';day.className='ds-date-day';day.textContent=String(date.getUTCDate());day.dataset.value=value;
    day.classList.toggle('is-outside',date.getUTCMonth()!==month.getUTCMonth());day.classList.toggle('is-today',value===now);day.classList.toggle('is-selected',value===chosen);
    day.setAttribute('aria-label',date.toLocaleDateString(undefined,{...UTC,weekday:'long',day:'numeric',month:'long',year:'numeric'})+(value===now?', today':''));
    if(value===chosen)day.setAttribute('aria-pressed','true');
    day.tabIndex=value===focus?0:-1;day.addEventListener('click',()=>choose(value));grid.append(day);
   }
   if(!grid.querySelector('[tabindex="0"]'))grid.querySelector('.ds-date-day:not(.is-outside)').tabIndex=0;
   if(moveFocus)grid.querySelector('[tabindex="0"]').focus();
  }
  grid.addEventListener('keydown',event=>{
   const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};const date=parse(focus);
   if(event.key in steps)date.setUTCDate(date.getUTCDate()+steps[event.key]);
   else if(event.key==='PageUp'||event.key==='PageDown')date.setUTCMonth(date.getUTCMonth()+(event.key==='PageUp'?-1:1));
   else if(event.key==='Home')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
   else if(event.key==='End')date.setUTCDate(date.getUTCDate()+6-(date.getUTCDay()+6)%7);
   else return;
   event.preventDefault();focus=iso(date);month=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1));draw();
  });
  const outside=event=>{if(!wrap.contains(event.target))close(false);};
  const escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}};
  pop.addEventListener('keydown',escape);document.addEventListener('pointerdown',outside,true);
  function close(refocus){
   pop.remove();wrap.classList.remove('is-open');field.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);
   if(openPicker?.field===field)openPicker=null;if(refocus)field.focus();
  }
  openPicker={field,close};draw();pop.scrollIntoView({block:'nearest'});
 }
 document.querySelectorAll('input[type=date]').forEach(enhance);
 new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes){
  if(node.nodeType!==1)continue;
  if(node.matches('input[type=date]'))enhance(node);else node.querySelectorAll?.('input[type=date]').forEach(enhance);
 }}).observe(document.body,{childList:true,subtree:true});
}

// Comments & findings: write a comment against a column, a key, or one key in one column; classify it; and edit or
// delete it later. The original form (#noteTarget, #noteStatus, #noteComment, #saveNote) stays the source of truth,
// so the analysis table's Comment buttons keep working; this block dresses it and adds the saved-comment cards.
{
 const panel=$('analysisPanel'),comments=panel?.querySelector('.review-comments');
 if(comments&&$('noteTarget')&&$('noteStatus')){
  const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  const KINDS=[['Needs investigation','circle-alert','is-amber'],['Expected','check','is-cyan'],['Resolved','circle-check','is-green']];
  // Two choices: a column, or a key. Beside them a sentence says what the comment covers; for a key it carries the
  // choice between all of the key's columns and just the column in view.
  const SCOPES=[['column','Column','Every mismatching key in the column in view'],['key','Key','The selected key']];
  const IST={timeZone:'Asia/Kolkata'};
  const stamp=at=>at?new Date(at*1000).toLocaleString(undefined,{...IST,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' IST':'';
  const same=(a,b)=>a.column===b.column&&JSON.stringify(a.key)===JSON.stringify(b.key);
  comments.classList.add('ds-comments');
  // 1. What the comment is about: a segmented choice in place of the select.
  const scope=make('div','ds-note-scope');scope.setAttribute('role','radiogroup');scope.setAttribute('aria-label','Comment on');
  const setTarget=value=>{$('noteTarget').value=value;$('noteTarget').dispatchEvent(new Event('change',{bubbles:true}));sync();};
  const scopeButtons=SCOPES.map(([value,label,hint])=>{const button=make('button','ds-note-seg',label);button.type='button';button.dataset.value=value;button.title=hint;button.setAttribute('role','radio');
   button.addEventListener('click',()=>setTarget(value==='key'&&keyReach==='one'&&$('analysisColumn').value?'cell':value));scope.append(button);return button;});
  // The reach sentence: "Every mismatching key in status", or "A000123 in [all columns | status only]".
  let keyReach='all';
  const reach=make('div','ds-note-reach'),reachLead=make('span','ds-note-reach-lead'),reachToken=make('span','ds-note-token');
  const reachSwitch=make('div','ds-note-reach-switch');reachSwitch.setAttribute('role','radiogroup');reachSwitch.setAttribute('aria-label','Key comment covers');
  const reachButtons=[['all','all columns'],['one','']].map(([value,label])=>{const button=make('button','ds-note-reach-opt',label);button.type='button';button.dataset.value=value;button.setAttribute('role','radio');
   button.addEventListener('click',()=>{keyReach=value;setTarget(value==='one'?'cell':'key');});reachSwitch.append(button);return button;});
  reach.append(reachLead,reachToken,reachSwitch);
  const scopeRow=make('div','ds-note-scope-row');scopeRow.append(scope,reach);
  // 2. How it's classified: three tone pills in place of the select.
  const kinds=make('div','ds-note-kinds');kinds.setAttribute('role','radiogroup');kinds.setAttribute('aria-label','Classification');
  const kindButtons=KINDS.map(([value,glyph,tone])=>{const button=make('button','ds-note-kind '+tone);button.type='button';button.dataset.value=value;button.setAttribute('role','radio');
   button.append(lucideNode(glyph),make('span','',value));button.addEventListener('click',()=>{$('noteStatus').value=value;$('noteStatus').dispatchEvent(new Event('input',{bubbles:true}));sync();});kinds.append(button);return button;});
  const targetLabel=$('noteTarget').closest('label');targetLabel.classList.add('ds-note-hidden');targetLabel.before(scopeRow);
  // The segmented choice says what the comment is about, so the "Comment applies to…" line goes; its hint for an
  // incomplete choice shows beside the Save button instead.
  $('noteScope')?.classList.add('ds-note-hidden');
  const controls=$('noteComment').closest('.preview-controls');controls.classList.add('ds-note-composer');
  $('noteStatus').closest('.tu-select')?.classList.add('ds-note-hidden');$('noteStatus').classList.add('ds-note-hidden');
  controls.prepend(kinds);
  $('noteComment').placeholder='What did you find? For example: the new system maps PENDING to OPEN.';
  // 3. Actions: save (or update), delete when the comment exists, and a line that says which.
  const actions=make('div','ds-note-actions'),editing=make('p','ds-note-editing'),remove=make('button','ds-note-delete');
  remove.type='button';remove.append(lucideNode('trash-2'),make('span','','Delete comment'));remove.hidden=true;
  $('saveNote').classList.add('ds-note-save');actions.append(editing,remove,$('saveNote'));controls.append(actions);
  const counter=make('span','ds-note-count');$('noteComment').after(counter);
  const current=()=>{const target=selectedCommentTarget();return (analysisNotesCache||[]).find(note=>same(note,target));};
  function sync(){
   const target=$('noteTarget').value,status=$('noteStatus').value,existing=current();
   const keyish=target==='key'||target==='cell',column=$('analysisColumn').value;
   for(const button of scopeButtons){const on=button.dataset.value===(keyish?'key':target);button.classList.toggle('is-on',on);button.setAttribute('aria-checked',String(on));}
   const keyValue=$('analysisKey').value,keyText=keyValue===''?'':job.keys.length===1?keyValue:JSON.parse(keyValue).join(' / ');
   if(target==='cell')keyReach='one';else if(target==='key')keyReach='all';
   reach.classList.toggle('is-muted',keyish?!keyText:!column);
   if(!keyish){reachLead.textContent=column?'Every mismatching key in column':'Pick a column to comment on';reachToken.className='ds-note-token is-column';reachToken.textContent=column;reachToken.title=column;reachToken.hidden=!column;reachSwitch.hidden=true;}
   else if(!keyText){reachLead.textContent='Pick a key in the table to comment on it';reachToken.hidden=true;reachSwitch.hidden=true;}
   else{const parts=job.keys.length===1?[keyValue]:JSON.parse(keyValue);
    reachLead.textContent='';reachToken.className='ds-note-token';reachToken.title=job.keys.map((name,i)=>`${name} ${parts[i]}`).join(', ');reachToken.hidden=false;
    // The key is named as well as its value, so it can't be mistaken for a column.
    reachToken.replaceChildren(...job.keys.flatMap((name,i)=>[make('span','ds-note-token-name',name),make('span','ds-note-token-value',String(parts[i]))]));reachSwitch.hidden=false;
    reachButtons[1].replaceChildren(...(column?['column ',make('em','ds-scope-col',column),' only']:[]));reachButtons[1].hidden=!column;
    for(const button of reachButtons){const on=button.dataset.value===keyReach||!column;button.classList.toggle('is-on',on&&!button.hidden);button.setAttribute('aria-checked',String(on));}
    reachSwitch.dataset.lead='in';}
   for(const button of kindButtons){const on=button.dataset.value===status;button.classList.toggle('is-on',on);button.setAttribute('aria-checked',String(on));}
   $('saveNote').textContent=existing?'Update comment':'Save comment';
   remove.hidden=!existing;
   editing.textContent=$('saveNote').disabled?($('noteScope')?.textContent||''):existing?`Editing the saved comment · last changed ${stamp(existing.updated)}`:'';
   counter.textContent=`${$('noteComment').value.length.toLocaleString()} / 2,000`;
  }
  $('noteComment').addEventListener('input',sync);$('noteStatus').addEventListener('change',sync);
  const fillBefore=fillCommentEditor;fillCommentEditor=function(...args){const result=fillBefore.apply(this,args);sync();return result;};
  const scopeBefore=renderCommentScope;renderCommentScope=function(...args){const result=scopeBefore.apply(this,args);sync();return result;};
  async function refreshAfterChange(){await loadNotes();await loadAnalysis();job=await api(endpoint());renderExports();fillCommentEditor();}
  remove.addEventListener('click',()=>{const note=current();confirmDelete(remove,note,note&&list.querySelector(`[data-note="${CSS.escape(JSON.stringify([note.column,note.key]))}"]`));});
  // Motion answers the action: the question slides in beside the button, and a deleted card folds away before the
  // list refreshes. Reduced motion skips both.
  const still=()=>calmMotion();
  const EASE='cubic-bezier(.33,1,.68,1)';
  function foldAway(card){
   if(still()||!card)return Promise.resolve();
   const height=card.offsetHeight;card.style.overflow='hidden';
   return card.animate([{height:height+'px',opacity:1,transform:'none'},{height:height+'px',opacity:0,transform:'translateX(12px)',offset:.45},{height:'0px',opacity:0,paddingTop:0,paddingBottom:0,marginTop:'-8px',borderWidth:0}],{duration:420,easing:EASE,fill:'forwards'}).finished.catch(()=>{});
  }
  // Deleting asks once, in place: the button turns into "Delete this comment? Delete / Keep".
  function confirmDelete(anchor,note,card){
   if(!note)return;
   const ask=make('span','ds-note-confirm');ask.setAttribute('role','group');ask.setAttribute('aria-label','Confirm delete');
   const yes=make('button','ds-note-confirm-yes','Delete'),no=make('button','ds-note-confirm-no','Keep');yes.type=no.type='button';
   ask.append(make('span','','Delete this comment?'),yes,no);anchor.hidden=true;anchor.after(ask);yes.focus();
   if(!still())ask.animate([{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'none'}],{duration:220,easing:EASE});
   const done=()=>{const finish=()=>{ask.remove();anchor.hidden=false;anchor.focus();};
    if(still())return finish();ask.animate([{opacity:1},{opacity:0,transform:'translateX(10px)'}],{duration:160,easing:EASE}).finished.then(finish,finish);};
   no.addEventListener('click',done);ask.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();done();}});
   yes.addEventListener('click',async()=>{yes.disabled=no.disabled=true;
    try{await api(endpoint('/annotations'),{column:note.column,key:note.key},'DELETE');await foldAway(card);await refreshAfterChange();ask.remove();}
    catch(error){showError(error);yes.disabled=no.disabled=false;done();}});
  }
  // Saved comments: one card each, newest first, with Edit and Delete.
  const list=make('div','ds-note-list');$('analysisNotes').after(list);$('analysisNotes').classList.add('ds-note-hidden');
  const saved=comments.querySelector('.saved-review-notes');
  function renderCards(){
   const notes=[...(analysisNotesCache||[])].sort((a,b)=>(b.updated||0)-(a.updated||0));
   saved?.querySelector('summary')&&(saved.querySelector('summary').textContent=notes.length?`Saved comments (${notes.length.toLocaleString()})`:'Saved comments');
   if(saved&&notes.length&&!saved.dataset.touched)saved.open=true;
   if(!notes.length){list.replaceChildren(make('p','ds-note-empty','No comments yet. Choose what the comment is about, classify it and save it; it appears here and in the reports.'));return;}
   list.replaceChildren(...notes.slice(0,100).map(note=>{
    const [,glyph,tone]=KINDS.find(kind=>kind[0]===note.status)||['','message-square-text','is-muted'];
    const card=make('article','ds-note-card '+tone),mark=make('span','ds-note-mark'),body=make('div','ds-note-body'),head=make('div','ds-note-head');
    card.dataset.note=JSON.stringify([note.column,note.key]);
    mark.append(lucideNode(glyph));
    const where=note.column&&note.key?`Column ${note.column} · ${job.keys.map((k,i)=>`${k} ${note.key[i]}`).join(', ')}`:note.column?`Column ${note.column} · all keys`:`Key ${job.keys.map((k,i)=>`${k} ${note.key[i]}`).join(', ')} · all columns`;
    head.append(make('strong','',note.status),make('span','ds-note-where',where),make('time','ds-note-time',stamp(note.updated)));
    body.append(head,make('p','ds-note-text',note.comment||'No comment text.'));
    const tools=make('div','ds-note-tools'),edit=make('button','ds-note-icon'),del=make('button','ds-note-icon is-danger');edit.type=del.type='button';
    edit.append(lucideNode('pencil'));edit.setAttribute('aria-label',`Edit the comment on ${where}`);edit.title='Edit';
    del.append(lucideNode('trash-2'));del.setAttribute('aria-label',`Delete the comment on ${where}`);del.title='Delete';
    edit.addEventListener('click',()=>editInline(card,note,where));
    del.addEventListener('click',()=>confirmDelete(del,note,card));
    tools.append(edit,del);card.append(mark,body,tools);return card;
   }));
  }
  // Editing happens in the card itself: the text becomes a field with the classification pills above it, and
  // Save or Cancel put it back. Nothing moves up to the composer.
  function editInline(card,note,where){
   if(card.classList.contains('is-editing'))return;
   card.classList.add('is-editing');
   const body=card.querySelector('.ds-note-body'),tools=card.querySelector('.ds-note-tools'),view=[...body.children];
   let status=note.status;
   const form=make('div','ds-note-inline'),pills=make('div','ds-note-kinds');pills.setAttribute('role','radiogroup');pills.setAttribute('aria-label','Classification');
   const pillButtons=KINDS.map(([value,glyph,tone])=>{const button=make('button','ds-note-kind '+tone);button.type='button';button.dataset.value=value;button.setAttribute('role','radio');
    button.append(lucideNode(glyph),make('span','',value));button.addEventListener('click',()=>{status=value;paint();});pills.append(button);return button;});
   const field=make('textarea','ds-note-field');field.maxLength=2000;field.rows=3;field.value=note.comment||'';field.setAttribute('aria-label',`Comment on ${where}`);
   const foot=make('div','ds-note-inline-foot'),count=make('span','ds-note-count'),cancel=make('button','ds-note-cancel','Cancel'),save=make('button','primary ds-note-inline-save','Save changes');
   cancel.type=save.type='button';foot.append(count,cancel,save);
   form.append(make('span','ds-note-where',where),pills,field,foot);
   function paint(){for(const button of pillButtons){const on=button.dataset.value===status;button.classList.toggle('is-on',on);button.setAttribute('aria-checked',String(on));}
    const [,glyph,tone]=KINDS.find(kind=>kind[0]===status);card.className='ds-note-card is-editing '+tone;card.querySelector('.ds-note-mark').replaceChildren(lucideNode(glyph));
    count.textContent=`${field.value.length.toLocaleString()} / 2,000`;}
   field.addEventListener('input',paint);
   const close=()=>{form.remove();body.append(...view);tools.hidden=false;card.classList.remove('is-editing');renderCards();};
   cancel.addEventListener('click',close);
   form.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();close();}if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();save.click();}});
   save.addEventListener('click',async()=>{save.disabled=cancel.disabled=true;save.textContent='Saving…';
    try{await api(endpoint('/annotations'),{column:note.column,key:note.key,status,comment:field.value});await refreshAfterChange();}
    catch(error){showError(error);save.disabled=cancel.disabled=false;save.textContent='Save changes';}});
   tools.hidden=true;body.replaceChildren(form);paint();
   if(!still())form.animate([{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],{duration:200,easing:EASE});
   field.focus();field.setSelectionRange(field.value.length,field.value.length);
  }
  saved?.addEventListener('toggle',()=>{saved.dataset.touched='1';});
  const loadBefore=loadNotes;loadNotes=async function(...args){const result=await loadBefore.apply(this,args);renderCards();sync();return result;};
  sync();
 }
}

// Analysis page: the comparison's own heading is the page's title row ("Analysis", the files and keys under it, the
// run time and Export on the right), so the separate page title and the icon go and the verdict card starts higher.
// The verdict card says whether the files match, so the heading doesn't repeat it.
{
 const sync=()=>document.body.classList.toggle('is-results-view',typeof currentView!=='undefined'&&currentView==='results');
 const goBefore=goView;goView=async function(...args){const result=await goBefore.apply(this,args);sync();return result;};
 const renderBefore=renderSummary;renderSummary=function(...args){const result=renderBefore.apply(this,args);if($('resultTitle'))$('resultTitle').textContent='Analysis';sync();return result;};
 sync();
}

// The mismatch drawer offers two views, Mismatches and Patterns. The Keys tab is gone; in its place one control beside
// the tabs finds a key. Its left part takes the key value; its right part says where to look: every column the key
// differs in, or only the column the drawer was opened on. While a key is open the control holds it, and its clear
// button returns to that column.
{
 const toolbar=document.querySelector('#analysisDrawer .ds-mismatch-toolbar'),byKey=$('analysisByKey');
 if(toolbar&&byKey&&$('analysisSearch')){
  byKey.hidden=true;
  const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  const form=make('form','ds-key-find');form.setAttribute('role','search');
  const field=make('div','ds-key-field'),input=make('input'),clear=make('button','ds-key-clear');
  input.type='search';input.autocomplete='off';input.spellcheck=false;
  clear.type='button';clear.append(lucideNode('x'));
  field.append(lucideNode('search'),input,clear);
  const scope=make('div','ds-key-scope');scope.setAttribute('role','radiogroup');
  const scopeLead=make('span','ds-key-scope-lead','in');
  let home='',reach='all';
  const options=[['all','all columns'],['one','']].map(([value,label])=>{const button=make('button','ds-key-scope-opt',label);button.type='button';button.dataset.value=value;button.setAttribute('role','radio');
   button.addEventListener('click',()=>{reach=value;if($('analysisKey').value){applyReach();analysisOffset=0;loadAnalysis();}else sync();});return button;});
  scope.append(scopeLead,...options);
  form.append(field,scope);
  toolbar.insertBefore(form,$('analysisReset'));
  const names=()=>(typeof job!=='undefined'&&job?.keys)||[];
  const applyReach=()=>{const one=reach==='one'&&home;$('analysisMode').value=one?'columns':'keys';$('analysisColumn').value=one?home:'';};
  form.addEventListener('submit',event=>{event.preventDefault();const text=input.value.trim();if(!text)return;
   const keys=names(),parts=keys.length>1?text.split('/').map(part=>part.trim()):[text];
   if(parts.length!==keys.length){showError(`Enter all ${keys.length} key values, separated by /. For example: ${keys.join(' / ')}.`);return;}
   keys.forEach((name,i)=>{const part=$('analysisKeyPart'+i);if(part)part.value=parts[i];});applyReach();
   $('analysisSearch').click();input.blur();});
  clear.addEventListener('click',()=>{selectAnalysisKey(null);input.value='';$('analysisMode').value='columns';$('analysisColumn').value=home;analysisOffset=0;loadAnalysis();input.focus();});
  function sync(){
   const keys=names(),mode=$('analysisMode').value,column=$('analysisColumn').value,key=$('analysisKey').value;
   form.hidden=mode==='patterns'||!keys.length;
   const label=keys.length>1?keys.join(' / '):keys[0]||'key';input.placeholder=`Find ${label}`;input.setAttribute('aria-label',`Find a key by ${label}`);
   if(document.activeElement!==input)input.value=key?(keys.length>1?JSON.parse(key).join(' / '):key):'';
   if(mode==='columns'&&column&&!key)home=column;
   if(key)reach=column?'one':'all';
   form.classList.toggle('is-open',!!key);clear.hidden=!key;clear.setAttribute('aria-label',home?`Clear the key and return to ${home}`:'Clear the key');clear.title=clear.getAttribute('aria-label');
   scope.hidden=!home;scope.setAttribute('aria-label',key?'Columns shown for this key':'Where to look for the key');
   options[1].replaceChildren('column ',make('em','ds-scope-col',home));options[1].title=`Column ${home}`;
   for(const button of options){const on=button.dataset.value===reach;button.classList.toggle('is-on',on);button.setAttribute('aria-checked',String(on));}
   // The control names the open key and its columns, so the selection line steps aside.
   toolbar.querySelector('.ds-mismatch-where')?.classList.toggle('is-replaced',!!key);
   // With Keys gone, one key's changes count as the Mismatches view.
   if(mode==='keys')$('analysisByColumn').setAttribute('aria-pressed','true');
  }
  const before=analysisContext;analysisContext=function(...args){const result=before.apply(this,args);sync();return result;};
  sync();
 }
}

// JSON comparison as one page instead of three tabs: the two files, how arrays line up (found as soon as the files
// load), then Compare. The result opens with its counts and a list of every change, named by a readable path
// (accounts › id A1 › owner › region) and jumping the side-by-side view to it. The original inputs, rules and
// exports are untouched; the JSON text sits in a collapsed "View or edit the JSON".
{
 const panel=$('jsonPanel'),setup=panel?.querySelector('.json-array-setup');
 if(panel&&setup&&$('jsonCompare')&&typeof prepareJsonView==='function'){
  const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  panel.classList.add('ds-json');
  panel.querySelector('.enterprise-json-toolbar')?.classList.add('ds-json-hidden');
  // 1. The files: two named chips and their sizes, with Change files.
  const bar=panel.querySelector('.json-source-bar'),strip=make('div','ds-json-files');
  const chip=n=>{const box=make('div','ds-json-file'),mark=make('span','ds-json-file-mark',String(n)),name=make('strong',''),size=make('span','ds-json-file-size');box.append(mark,name,size);return {box,name,size};};
  const one=chip(1),two=chip(2),arrow=lucideNode('arrow-right');arrow.classList.add('ds-json-arrow');
  strip.append(one.box,arrow,two.box);
  if(bar){bar.prepend(strip);$('jsonSourceFiles')?.classList.add('ds-json-hidden');}
  const kb=bytes=>bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1048576).toFixed(1)} MB`;
  const syncFiles=()=>{const names=($('jsonSourceFiles')?.textContent||'').split(' ↔ ');
   one.name.textContent=names[0]||'File 1';two.name.textContent=names[1]||'File 2';
   one.size.textContent=kb(new Blob([$('jsonLeft').value]).size);two.size.textContent=kb(new Blob([$('jsonRight').value]).size);};
  // 2. How arrays line up.
  const head=make('div','ds-json-step-head'),title=make('h3','','Line up arrays'),lead=make('p','','Match items by a field, so a reordered array isn’t reported as changed. Arrays without a choice are compared by position.');
  const titles=make('div','');titles.append(title,lead);head.append(titles,$('jsonDiscover'));
  setup.querySelector('h3')?.classList.add('ds-json-hidden');setup.querySelector('p:not([id])')?.classList.add('ds-json-hidden');
  setup.prepend(head);$('jsonDiscover').textContent='Scan again';
  panel.querySelector('.json-advanced>summary').textContent='More array rules';
  // 3. The JSON text, out of the way until wanted.
  const source=make('details','ds-json-source'),sourceSummary=make('summary','','View or edit the JSON');source.append(sourceSummary,panel.querySelector('.json-inputs'));
  const actions=make('div','ds-json-actions');actions.append($('jsonStatus'),$('jsonCompare'));
  // One footer row: the two collapsed sections on the left, Compare on the right. An opened section drops below it.
  const footer=make('div','ds-json-footer'),advancedBox=panel.querySelector('.json-advanced');advancedBox.before(footer);footer.append(advancedBox,source,actions);
  // The two sections open from quiet tool buttons: an icon, the name, a chevron that turns, and for array rules a
  // count of the rules set. Beside Compare, one line says how the arrays will be matched.
  const tool=(details,glyph,text)=>{const summary=details.querySelector('summary'),label=make('span','ds-json-tool-label',text),badge=make('span','ds-json-tool-badge');badge.hidden=true;
   const chevron=lucideNode('chevron-down');chevron.classList.add('ds-json-tool-chevron');summary.replaceChildren(lucideNode(glyph),label,badge,chevron);summary.classList.add('ds-json-tool');return badge;};
  const rulesBadge=tool(advancedBox,'sliders-horizontal','Array rules');const rulesHeading=advancedBox.querySelector('h3');if(rulesHeading)rulesHeading.textContent='Rules for specific arrays';tool(source,'braces','View or edit JSON').remove();
  const plan=make('p','ds-json-plan');actions.prepend(plan);
  $('jsonCompare').replaceChildren(lucideNode('git-compare-arrows'),make('span','','Compare JSON'));
  const label=path=>path==='$'?'the root array':path.replace(/^\$\./,'');
  function syncPlan(){
   const keyed=jsonRules.filter(rule=>rule.mode==='keyed'),unordered=jsonRules.filter(rule=>rule.mode==='unordered');
   rulesBadge.hidden=!jsonRules.length;rulesBadge.textContent=String(jsonRules.length);rulesBadge.title=`${jsonRules.length} array rule${jsonRules.length===1?'':'s'} set`;
   const ignore=$('jsonDefault').value==='unordered';
   if(keyed.length===1)plan.textContent=`Matching ${label(keyed[0].path)} by ${keyed[0].field}`;
   else if(keyed.length>1)plan.textContent=`Matching ${keyed.length} arrays by key`;
   else if(unordered.length||ignore)plan.textContent='Some arrays ignore order';
   else plan.textContent=jsonArrays.length?'Arrays compared by position':'';
   if(keyed.length&&(keyed.length+unordered.length)<jsonArrays.length&&!ignore)plan.textContent+=', others by position';
  }
  $('jsonDefault').addEventListener('change',syncPlan);
  // "Comparing…" and failures show beside Compare in place of the readout; "Comparison complete" is left to the results.
  const status=$('jsonStatus'),syncStatus=()=>{const text=status.textContent.trim(),show=!!text&&!/^Comparison complete/.test(text);status.classList.toggle('ds-json-hidden',!show);plan.classList.toggle('ds-json-hidden',show);};
  new MutationObserver(syncStatus).observe(status,{childList:true,characterData:true,subtree:true});syncStatus();
  const loadBefore=loadUnifiedJson;loadUnifiedJson=async function(...args){const result=await loadBefore.apply(this,args);syncFiles();if(/^Files loaded/.test($('jsonStatus').textContent))$('jsonStatus').textContent='';if(!panel.hidden&&$('jsonLeft').value&&$('jsonRight').value)$('jsonDiscover').click();return result;};
  for(const id of ['jsonLeft','jsonRight'])$(id).addEventListener('input',syncFiles);
  const rescanNote=()=>{if(/^Inputs changed/.test($('jsonArrayStatus').textContent))$('jsonArrayStatus').textContent='The JSON changed. Scan again to update the arrays.';};
  for(const id of ['jsonLeft','jsonRight'])$(id).addEventListener('input',rescanNote);
  const resetBefore=resetJsonDiscovery;resetJsonDiscovery=function(...args){const out=resetBefore.apply(this,args);rescanNote();return out;};
  // Array rows: plain words for the choices and the counts.
  const renderBefore=renderJsonArrayChoices;renderJsonArrayChoices=function(...args){const result=renderBefore.apply(this,args);
   $('jsonArrayChoices').querySelectorAll('.json-array-choice').forEach((row,i)=>{const array=jsonArrays[i];if(!array)return;
    const count=row.querySelector('div>small');if(count)count.textContent=`${array.left_items} → ${array.right_items} items`;
    const label=row.querySelector('label');if(label?.firstChild?.nodeType===3)label.firstChild.textContent='';
    for(const option of row.querySelectorAll('option')){if(option.value==='ordered')option.textContent='By position';else if(/^\d+$/.test(option.value))option.textContent=`Match by ${array.fields[Number(option.value)]}`;}
    const note=row.querySelector(':scope>small');if(note){note.textContent='No field is unique in every item, so items are compared by position.';row.querySelector('select').disabled=true;row.classList.add('is-fixed');}
   });
   if(jsonArrays.length)$('jsonArrayStatus').textContent='';
   syncPlan();
   return result;};
  // 4. The result: counts, then the list of changes.
  const result=$('jsonResult'),band=make('div','ds-json-verdict'),tally=make('div','ds-json-tally');
  const heading=result.querySelector('.enterprise-json-result-heading');(heading?.firstElementChild||heading)?.prepend(band);band.append($("jsonResultTitle"),tally);
  $('jsonCounts')?.classList.add('ds-json-hidden');
  const ledger=make('section','ds-json-ledger'),ledgerHead=make('div','ds-json-ledger-head'),ledgerTitle=make('h4','','Changes'),ledgerNote=make('span','ds-json-ledger-note'),list=make('ol','ds-json-changes');
  ledgerHead.append(ledgerTitle,ledgerNote);ledger.append(ledgerHead,list);
  const viewControls=$('jsonPrevDiff').closest('.preview-controls');viewControls.classList.add('ds-json-viewbar');viewControls.before(ledger);
  const only=$('jsonChangesOnly').closest('label');only.classList.add('ds-json-switch');only.lastChild.textContent=' Only changed lines';
  const parse=text=>{try{return JSON.parse(text);}catch{return null;}};
  const crumbs=(path,doc)=>{
   const parts=[],rules=jsonResult.rules||[],pattern=/\.([^.[\]]+)|\["((?:[^"\\]|\\.)*)"\]|\[(\d+)\]/g;
   let match,node=doc,shape='$';const rest=(path||'').replace(/^\$/,'');
   while((match=pattern.exec(rest))){
    if(match[3]!==undefined){const index=Number(match[3]),item=Array.isArray(node)?node[index]:undefined,rule=rules.find(r=>r.path===shape&&r.mode==='keyed');
     parts.push(rule&&item&&typeof item==='object'&&item[rule.field]!==undefined?`${rule.field} ${item[rule.field]}`:`#${index+1}`);node=item;shape+='[*]';}
    else{const name=match[1]??JSON.parse(`"${match[2]}"`);parts.push(name);node=node&&typeof node==='object'?node[name]:undefined;shape+=match[1]!==undefined?`.${name}`:`["${match[2]}"]`;}
   }
   return parts.length?parts:['(whole document)'];};
  const brief=value=>{if(value==null)return '';const text=String(value);return text.length>80?text.slice(0,79)+'…':text;};
  // An added or removed object reads as its fields (status "OPEN", balance 10, …), not as raw JSON.
  const fields=(value,skip)=>{const data=parse(value);if(!data||typeof data!=='object'||Array.isArray(data))return brief(value);
   const shown=Object.entries(data).filter(([name])=>name!==skip).map(([name,v])=>`${name} ${v!==null&&typeof v==='object'?(Array.isArray(v)?`[${v.length}]`:'{…}'):JSON.stringify(v)}`);
   return brief(shown.join(', ')||'{}');};
  const KIND={changed:['Changed','is-changed'],added:['Added','is-added'],removed:['Removed','is-removed']};
  function renderLedger(){
   const diffs=jsonResult?.differences||[],left=parse($('jsonLeft').value),right=parse($('jsonRight').value);
   tally.replaceChildren();
   for(const kind of ['changed','added','removed']){const n=jsonResult?.counts?.[kind]||0;const item=make('span','ds-json-count '+KIND[kind][1]+(n?'':' is-zero'));item.append(make('strong','',number(n)),make('span','',KIND[kind][0].toLowerCase()));tally.append(item);}
   list.replaceChildren();ledger.hidden=!diffs.length;
   ledgerNote.textContent=diffs.length>200?`First 200 of ${number(diffs.length)}`:`${number(diffs.length)} in all`;
   diffs.slice(0,200).forEach((diff,i)=>{
    const [word,tone]=KIND[diff.kind]||['Changed','is-changed'];
    const li=make('li',''),button=make('button','ds-json-change '+tone);button.type='button';button.dataset.index=String(i);
    const path=make('span','ds-json-path');const segs=crumbs(diff.right_path||diff.left_path,diff.right_path?right:left);
    segs.forEach((seg,n)=>{if(n)path.append(make('span','ds-json-sep','›'));path.append(make('span',n===segs.length-1?'ds-json-leaf':'',seg));});
    const value=make('span','ds-json-value');
    if(diff.kind==='changed'){value.append(make('code','ds-json-old',brief(diff.left_value)),lucideNode('arrow-right'),make('code','ds-json-new',brief(diff.right_value)));}
    else{const shape=(diff.right_path||diff.left_path||'').replace(/\[\d+\]$/,'').replace(/\[\d+\]/g,'[*]'),rule=(jsonResult.rules||[]).find(r=>r.path===shape&&r.mode==='keyed');
     value.append(make('span','ds-json-word',word),make('code','',fields(diff.kind==='added'?diff.right_value:diff.left_value,rule?.field)));}
    button.append(path,value);button.title=`${word}: ${diff.left_path||'—'} → ${diff.right_path||'—'}`;
    button.addEventListener('click',()=>{jsonDiffIndex=i-1;moveJsonDifference(1);$('jsonCodeView').scrollIntoView({block:'nearest',behavior:calmMotion()?'auto':'smooth'});});
    li.append(button);list.append(li);});
  }
  // Previous / Next (and the list) bring the current difference into the code view, a few lines from the top.
  const moveBefore=moveJsonDifference;moveJsonDifference=function(...args){const out=moveBefore.apply(this,args);const view=$('jsonCodeView'),row=view.querySelector('.current-difference');
   if(row)view.scrollTop+=row.getBoundingClientRect().top-view.getBoundingClientRect().top-48;return out;};
  const prepareBefore=prepareJsonView;prepareJsonView=function(...args){renderLedger();return prepareBefore.apply(this,args);};
  const viewBefore=renderJsonView;renderJsonView=function(...args){const out=viewBefore.apply(this,args);
   list.querySelectorAll('.ds-json-change').forEach(button=>{const on=Number(button.dataset.index)===jsonDiffIndex;button.classList.toggle('is-current',on);button.setAttribute('aria-current',on?'true':'false');if(on)button.scrollIntoView({block:'nearest'});});
   return out;};
  syncFiles();
 }
}

// Saved ignore-key containers can be edited in place. Every edit asks why, and the card keeps the history: when,
// why, and which keys, name or reason changed. Finished comparisons keep the keys they ran with.
{
 const library=$('containerLibrary');
 if(library&&typeof loadContainers==='function'){
  const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  const stamp=at=>new Date(at*1000).toLocaleString(undefined,{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' IST';
  const widthOf=text=>{if(text.trim().startsWith('[')){try{const first=JSON.parse(text)[0];if(Array.isArray(first))return first.length;}catch{}}return 1;};
  // The distinct keys in the text, or null while it can't be read. The server checks it again on save.
  const keysOf=text=>{const value=text.trim();if(!value)return null;
   if(widthOf(value)>1||/^\[\s*\[/.test(value)){try{return new Set(JSON.parse(value).map(row=>JSON.stringify(row)));}catch{return null;}}
   const found=value.match(/"(?:[^"]|"")*"|[^,]+/g)||[];return new Set(found.map(part=>{const key=part.trim();return /^".*"$/.test(key)?key.slice(1,-1).replace(/""/g,'"'):key;}).filter(Boolean));};
  // Saving with a required field empty outlines it in red and moves there; typing in it clears the outline.
  const flagEmpty=fields=>{const blank=fields.filter(control=>!control.value.trim());
   for(const control of fields){if(blank.includes(control))control.setAttribute('aria-invalid','true');else control.removeAttribute('aria-invalid');}
   blank[0]?.focus();return blank.length>0;};
  const clearFlag=event=>{if(event.target.value?.trim())event.target.removeAttribute('aria-invalid');};
  const createFields=['containerName','containerReason','containerValues'].map(id=>$(id));
  for(const control of createFields)control.addEventListener('input',clearFlag);
  $('saveContainer').addEventListener('click',()=>flagEmpty(createFields),{capture:true});
  // One key as a pill. A key made of several columns shows its parts side by side in the same pill.
  const pill=(key,composite)=>{const node=make('code','ds-key-pill');let parts=[key];if(composite)try{parts=JSON.parse(key);}catch{}parts.forEach(part=>node.append(make('span','',String(part))));return node;};
  const PILLS=100;
  const pillList=(keys,composite)=>{const box=make('div','ds-key-pills');box.append(...keys.slice(0,PILLS).map(key=>pill(key,composite)));
   if(keys.length>PILLS){const more=make('button','ds-key-more',`Show all ${number(keys.length)}`);more.type='button';more.addEventListener('click',()=>more.replaceWith(...keys.slice(PILLS).map(key=>pill(key,composite))));box.append(more);}return box;};
  const chips=(keys,tone,composite,total=keys.length)=>{const row=make('div','ds-ch-keys '+tone);row.append(make('span','ds-ch-sign',`${tone==='is-added'?'Added':'Removed'} ${number(total)}`));
   for(const key of keys.slice(0,12))row.append(pill(key,composite));if(total>12)row.append(make('span','ds-ch-more',`and ${number(total-12)} more`));return row;};
  const wording=(label,change)=>{const row=make('div','ds-ch-text');row.append(make('span','ds-ch-sign',label),make('del','',change.before),lucideNode('arrow-right'),make('ins','',change.after));return row;};
  const iconButton=(glyph,label)=>{const button=make('button','ds-ch-icon');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.append(lucideNode(glyph));return button;};
  const section=(details,glyph,text,count)=>{const summary=details.querySelector('summary');summary.className='ds-ch-tool';const chevron=lucideNode('chevron-down');chevron.classList.add('ds-ch-chevron');summary.replaceChildren(lucideNode(glyph),make('span','',text));if(count)summary.append(make('span','ds-ch-badge',String(count)));summary.append(chevron);};

  function historyOf(item){
   const list=make('ol','ds-ch-history');
   for(const entry of [...item.history].reverse()){
    const li=make('li',entry.action==='created'?'is-created':''),head=make('div','ds-ch-head');
    head.append(make('strong','',entry.action==='created'?'Created':entry.note),make('time','',stamp(entry.at)));li.append(head);
    if(entry.keys){if(entry.keys.added_count)li.append(chips(entry.keys.added,'is-added',item.key_width>1,entry.keys.added_count));if(entry.keys.removed_count)li.append(chips(entry.keys.removed,'is-removed',item.key_width>1,entry.keys.removed_count));}
    if(entry.name)li.append(wording('Name',entry.name));
    if(entry.reason)li.append(wording('Reason',entry.reason));
    list.append(li);}
   if(item.history[0].action!=='created')list.append(make('li','is-created','Created before history was kept'));
   return list;}

  function edit(card,item){
   if(card.querySelector('.ds-ch-editor'))return;
   const form=make('form','ds-ch-editor'),field=(label,control,hint)=>{const box=make('label','ds-ch-field');box.append(make('span','',label),control);if(hint)box.append(make('small','',hint));form.append(box);return control;};
   const name=field('Name',make('input'));name.value=item.name;name.maxLength=100;
   const reason=field('Reason for excluding these keys',make('input'));reason.value=item.reason;reason.maxLength=2000;
   const values=field('Keys',make('textarea','ds-ch-values'));values.value=item.values;values.spellcheck=false;
   const diff=make('div','ds-ch-diff');diff.setAttribute('aria-live','polite');form.append(diff);
   const note=field('Why are you changing it?',make('input','ds-ch-note'));note.maxLength=2000;note.placeholder='e.g. Account 333 was reopened';
   const error=make('p','ds-ch-error');error.setAttribute('role','alert');error.hidden=true;
   const actions=make('div','ds-ch-actions'),cancel=make('button','subtle','Cancel'),save=make('button','primary','Save changes');cancel.type='button';save.type='submit';
   actions.append(cancel,save);form.append(error,actions);
   const before=keysOf(item.values)||new Set();let saving=false,changed=false;
   const sync=()=>{const after=keysOf(values.value);diff.replaceChildren();changed=name.value.trim()!==item.name||reason.value.trim()!==item.reason;
    if(after){const added=[...after].filter(key=>!before.has(key)),removed=[...before].filter(key=>!after.has(key));if(added.length)diff.append(chips(added,'is-added',widthOf(values.value)>1));if(removed.length)diff.append(chips(removed,'is-removed',item.key_width>1));changed=changed||!!(added.length||removed.length);}
    else diff.append(make('span','ds-ch-unread',values.value.trim()?'These keys can’t be read yet. Check the JSON format.':'Enter at least one key.'));
    save.disabled=saving;};
   const close=()=>{form.remove();card.classList.remove('is-editing');card.querySelector('.ds-ch-icon')?.focus();};
   form.addEventListener('input',event=>{clearFlag(event);error.hidden=true;sync();});cancel.addEventListener('click',close);
   form.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(!saving)close();}if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();if(!save.disabled)form.requestSubmit();}});
   form.addEventListener('submit',async event=>{event.preventDefault();if(saving)return;
    const fail=text=>{error.textContent=text;error.hidden=false;};
    if(flagEmpty([name,reason,values,note])){fail('Fill in the fields outlined in red.');return;}
    if(!keysOf(values.value)){values.setAttribute('aria-invalid','true');values.focus();return;}
    if(!changed){fail('Nothing has changed. Edit the name, reason or keys first.');return;}
    saving=true;save.textContent='Saving…';sync();
    try{await api('/api/key-containers',{id:item.id,name:name.value,reason:reason.value,values:values.value,key_width:widthOf(values.value),change_reason:note.value,revision:(item.history||[]).length});
     await loadContainers();
     const fresh=library.querySelector(`[data-container="${item.id}"]`),history=fresh?.querySelector('.ds-ch-log');if(history)history.open=true;fresh?.scrollIntoView({block:'nearest'});fresh?.querySelector('.ds-ch-icon')?.focus({preventScroll:true});
    }catch(problem){error.textContent=problem.message||String(problem);error.hidden=false;}
    finally{saving=false;save.textContent='Save changes';sync();}});
   card.classList.add('is-editing');card.append(form);sync();values.focus();values.setSelectionRange(values.value.length,values.value.length);}

  function decorate(){
   [...library.querySelectorAll('.container-card')].forEach((card,i)=>{
    const item=keyContainers[i];if(!item||card.dataset.container)return;card.dataset.container=item.id;
    const button=iconButton('pencil',`Edit ${item.name}`);button.addEventListener('click',()=>edit(card,item));card.append(button);
    const keys=card.querySelector('details'),tools=make('div','ds-ch-tools');section(keys,'key-round','Keys');
    const distinct=keysOf(item.values);if(distinct){keys.querySelector('pre')?.replaceWith(pillList([...distinct],item.key_width>1));
     const count=card.querySelector('.ds-card-meta .ds-badge');if(count)count.textContent=`${number(distinct.size)} key${distinct.size===1?'':'s'}`;}
    const edits=(item.history||[]).filter(entry=>entry.action==='edited'),last=edits[edits.length-1];
    if(last){const line=make('p','ds-ch-last');line.append(make('span','',`Changed ${stamp(last.at)}`),make('strong','',last.note));card.append(line);}
    card.append(tools);tools.append(keys);
    if(item.history?.length){const log=make('details','ds-ch-log');log.append(make('summary',''),historyOf(item));section(log,'history','History',edits.length);tools.append(log);}
   });}
  const loadBefore=loadContainers;loadContainers=async function(...args){const result=await loadBefore.apply(this,args);
   // Let the library repaint (title row, key count) before the card gains its tools.
   await Promise.resolve();decorate();
   // The form is empty again after a save, so its "3 keys detected" goes too.
   if(!$('containerValues').value)$('containerValues').dispatchEvent(new Event('input',{bubbles:true}));return result;};
  decorate();
 }
}

// Job history: the clean-up policy sits behind an info icon beside Refresh instead of a paragraph above the table.
// #cleanupPolicy stays the source (loadHistory rewrites it); the tip copies its text whenever it changes.
{
 const policy=$('cleanupPolicy'),actions=$('historyPanel')?.querySelector('.ds-history-head-actions');
 if(policy&&actions){
  const holder=document.createElement('div');holder.className='ds-info-holder';actions.prepend(holder);
  const text=document.createElement('p');
  addInfo(holder,'cleanupPolicyTip','How long jobs are kept',[text]);
  const copy=()=>{text.textContent=policy.textContent;holder.hidden=!policy.textContent.trim();};
  policy.classList.add('visually-hidden');new MutationObserver(copy).observe(policy,{childList:true,characterData:true,subtree:true});copy();
 }
}

// Job history: info, Refresh and New comparison sit on the page title's line, like the Projects tools. Leaving the
// page puts them back in the history card, where #reset's other code expects it.
{
 const actions=$('historyPanel')?.querySelector('.ds-history-head-actions'),home=$('historyPanel')?.querySelector(':scope>.section-title');
 const pageHeading=()=>document.querySelector('#mainWorkspace > .heading.ds');
 if(actions&&home){
  const place=name=>{
   const heading=pageHeading(),here=name==='historyPanel'&&!!heading;
   if(here&&actions.parentElement!==heading)heading.append(actions);else if(!here&&actions.parentElement!==home)home.append(actions);
   heading?.classList.toggle('has-history-tools',here);$('historyPanel').classList.toggle('has-tools-above',here);
  };
  const before=window.panel;window.panel=function(name){const result=before.apply(this,arguments);place(name);return result;};
  place(typeof currentView==='string'?currentView:'');
 }
}

// Job history fills the window: the card runs from where it starts to the bottom of the page, the table scrolls
// inside it when there are many rows, and Previous / Next stay at the card's foot.
{
 const panel=$('historyPanel'),main=$('mainWorkspace');
 if(panel&&main){
  let frame=0;
  const fit=()=>{frame=0;if(panel.hidden)return;
   const bottom=parseFloat(getComputedStyle(main).paddingBottom)||0,top=panel.getBoundingClientRect().top+scrollY;
   panel.style.setProperty('--history-h',Math.max(360,Math.floor(innerHeight-top-bottom))+'px');};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(fit);};
  addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(main);
  new MutationObserver(schedule).observe(panel,{attributes:true,attributeFilter:['hidden']});
  schedule();
 }
}

// Sidebar: under Compare files, a card for the open comparison: its two files, the stage it has reached with its
// result, and a four-part bar for the stages (finished, current, still to come). The bar's parts and the collapsed
// flyout's list mirror the comparison's own step buttons, so clicking one does the same thing. The Compare files
// dropdown lists the most recent comparisons with their match %, and Job history shows how many runs there are.
{
 const navNew=$('navNew'),menu=$('comparisonMenu');
 const box=document.createElement('div');box.className='sb-compare';navNew.before(box);
 const steps=[['navFiles','Files and headers'],['navScope','Keys and scope'],['navPipeline','Pipeline and logs'],['navResults','Analysis']];
 // The card: a button that opens the comparison where it is, then the bar.
 const card=document.createElement('div');card.className='sb-card';card.hidden=true;
 const main=document.createElement('button');main.type='button';main.className='sb-card-main';
 const fileRow=n=>{const row=document.createElement('span');row.className='sb-file';row.append(Object.assign(document.createElement('span'),{className:'sb-file-no',textContent:String(n)}),Object.assign(document.createElement('span'),{className:'sb-file-name'}));return row;};
 const leftRow=fileRow(1),rightRow=fileRow(2);
 const status=document.createElement('span');status.className='sb-status';
 const stageName=Object.assign(document.createElement('span'),{className:'sb-status-stage'}),stageNote=Object.assign(document.createElement('span'),{className:'sb-status-note'});
 status.append(stageName,stageNote);main.append(leftRow,rightRow,status);
 const bar=document.createElement('div');bar.className='sb-bar';bar.setAttribute('role','group');bar.setAttribute('aria-label','Stages of this comparison');
 const parts=steps.map(([id,name])=>{
  const part=document.createElement('button');part.type='button';part.className='sb-part';part.title=name;
  part.addEventListener('click',()=>{const step=$(id);if(step&&!step.disabled)step.click();});
  bar.append(part);return part;
 });
 card.append(main,bar);
 // Collapsed sidebar: four dots under the icon; the flyout lists the stages instead.
 const dots=document.createElement('button');dots.type='button';dots.className='sb-dots';dots.hidden=true;dots.setAttribute('aria-label','Show this comparison’s stages');
 const menuStages=document.createElement('ol');menuStages.className='sb-stages sb-menu-stages';menuStages.setAttribute('aria-label','Stages of this comparison');
 // The dots sit in a wrapper whose height folds away once they have merged back into the icon.
 const dotsWrap=document.createElement('div');dotsWrap.className='sb-dots-wrap';dotsWrap.append(dots);
 box.append(navNew,menu,card,dotsWrap);
 dots.addEventListener('click',()=>navNew.click());
 const rows=steps.map(([id,name],index)=>{
  const item=document.createElement('li');item.className='sb-stage';
  const button=document.createElement('button');button.type='button';
  const mark=document.createElement('span');mark.className='sb-mark';mark.append(Object.assign(document.createElement('span'),{className:'sb-num',textContent:String(index+1)}),lucideNode('check','sb-tick'));
  const note=document.createElement('span');note.className='sb-note';
  button.append(mark,Object.assign(document.createElement('span'),{className:'sb-name',textContent:name}),note);
  button.addEventListener('click',()=>{const step=$(id);if(!step||step.disabled)return;closeComparisonMenu();step.click();});
  item.append(button);menuStages.append(item);
  return {item,button,note,step:id};
 });
 const dotMarks=steps.map((_,index)=>{const dot=dots.appendChild(document.createElement('span'));dot.style.setProperty('--i',index);return dot;});
 const stem=name=>String(name||'').replace(/\.[^.]+$/,'');
 const matchPercent=summary=>{
  if(!summary||summary.changed_cells==null||!summary.changed_cells_by_column)return null;
  const compared=(summary.matched_keys||0)*Object.keys(summary.changed_cells_by_column).length;if(!compared)return null;
  const text=(100*(1-summary.changed_cells/compared)).toFixed(2);return (summary.changed_cells&&text==='100.00'?'>99.99':text)+'%';
 };
 // The stage the comparison has reached: files until the headers are confirmed, then keys, the run, and the analysis.
 const reached=item=>item.state==='complete'?3:['queued','running','error','cancelled'].includes(item.state)?2:item.state==='ready'&&item.headers_reviewed!==false?1:0;
 let current=0;
 main.addEventListener('click',()=>{const step=$(steps[current][0]);if(step&&!step.disabled)step.click();else openJob(job.id).catch(showError);});
 function sync(){
  const open=!!job&&!!job.files;
  box.classList.toggle('has-job',open);card.hidden=!open;dots.hidden=!open;menuStages.hidden=!open;
  if(!open)return;
  current=reached(job);const failed=['error','cancelled'].includes(job.state);
  leftRow.lastChild.textContent=job.files.left.name;rightRow.lastChild.textContent=job.files.right.name;
  const note=job.state==='running'?(Number.isFinite(job.progress?.percent)?`${job.progress.percent}%`:'Running'):job.state==='queued'?'Queued':failed?(job.state==='error'?'Failed':'Cancelled'):job.state==='complete'?(matchPercent(job.summary)?`${matchPercent(job.summary)} match`:''):'';
  stageName.textContent=steps[current][1];stageNote.textContent=note;card.classList.toggle('is-failed',failed);
  main.setAttribute('aria-label',`Open ${job.files.left.name} and ${job.files.right.name}: ${steps[current][1]}${note?', '+note:''}`);
  parts.forEach((part,index)=>{
   const step=$(steps[index][0]),state=index<current?'is-done':index===current?'is-current':'is-next';
   part.className='sb-part '+state+(failed&&index===current?' is-failed':'');part.disabled=!step||step.disabled;
   // While it runs, the current part fills with its progress.
   part.style.setProperty('--p',index===current&&job.state==='running'&&Number.isFinite(job.progress?.percent)?job.progress.percent:100);
   part.setAttribute('aria-label',`${steps[index][1]}: ${index<current?'done':index===current?'current':'not started'}`);
  });
  rows.forEach((row,index)=>{
   const step=$(row.step),here=!!step?.classList.contains('active')&&!$('comparisonFlow').hidden;
   row.item.className='sb-stage '+(index<current?'is-done':index===current?'is-current':'is-next')+(failed&&index===current?' is-failed':'')+(here?' is-here':'');
   row.button.disabled=!step||step.disabled;row.note.textContent=index===current?note.replace(/ match$/,''):'';
   if(here)row.button.setAttribute('aria-current','step');else row.button.removeAttribute('aria-current');
  });
  dotMarks.forEach((dot,index)=>{dot.className=index<current?'is-done':index===current?'is-current'+(failed?' is-failed':''):'is-next';});
  // A comparison opening, or reaching another stage, shows the dots again in the collapsed sidebar.
  const key=`${job.id}:${current}:${job.state}`;if(key!==shownKey){shownKey=key;reveal();}
 }
 // Collapsed sidebar: the dots show for a few seconds, then rise back into the Compare files icon, which gives a
 // small pulse as they land. They show again on collapsing, and when the comparison opens or changes stage.
 let shownKey='',hideTimer=0,pulseTimer=0;
 function merge(){
  clearTimeout(hideTimer);if(!dotsWrap.classList.contains('is-shown'))return;
  dotsWrap.classList.remove('is-shown');clearTimeout(pulseTimer);
  // The pulse lands with the last dot: three 60 ms staggers plus most of its 0.5 s rise.
  pulseTimer=setTimeout(()=>{navNew.classList.add('sb-absorb');pulseTimer=setTimeout(()=>navNew.classList.remove('sb-absorb'),450);},560);
 }
 let waitingForSplash=false;
 function reveal(){
  // While the loading splash still covers the page, wait for it to lift so the dots are seen.
  const splash=$('appPreloader');
  if(splash&&!splash.classList.contains('ready')){
   if(!waitingForSplash){waitingForSplash=true;new MutationObserver((_,observer)=>{if(!splash.classList.contains('ready'))return;observer.disconnect();waitingForSplash=false;setTimeout(reveal,300);}).observe(splash,{attributes:true,attributeFilter:['class']});}
   return;
  }
  if(!document.body.classList.contains('sidebar-collapsed')||dots.hidden)return;
  clearTimeout(hideTimer);navNew.classList.remove('sb-absorb');dotsWrap.classList.add('is-shown');hideTimer=setTimeout(merge,3200);
 }
 let wasCollapsed=document.body.classList.contains('sidebar-collapsed'),wasHoverOpen=false;
 new MutationObserver(()=>{
  const collapsed=document.body.classList.contains('sidebar-collapsed');
  // Closing a sidebar that only opened on hover is not a fresh collapse, so the dots stay merged then.
  if(collapsed&&!wasCollapsed&&!wasHoverOpen)reveal();
  if(!collapsed){clearTimeout(hideTimer);dotsWrap.classList.remove('is-shown');}
  wasCollapsed=collapsed;wasHoverOpen=document.body.classList.contains('sidebar-hover-open');
 }).observe(document.body,{attributes:true,attributeFilter:['class']});
 new MutationObserver(sync).observe($('comparisonFlow'),{subtree:true,attributes:true,attributeFilter:['class','disabled','hidden']});
 new MutationObserver(sync).observe($('phase'),{childList:true,characterData:true,subtree:true});
 const refreshBefore=refresh;refresh=async function(){const result=await refreshBefore.apply(this,arguments);sync();return result;};
 sync();

 // Dropdown: New comparison, then the three latest other comparisons. "Continue last comparison" stays (hidden) for
 // its keyboard shortcut; the recent list replaces it on screen.
 $('menuContinueComparison').hidden=true;
 const inner=menu.querySelector('.ds-menu-inner');
 const recent=document.createElement('div');recent.className='sb-recent';recent.hidden=true;
 inner.append(recent,menuStages);
 const count=document.createElement('span');count.className='sb-count';count.hidden=true;$('navHistory').append(count);
 const setCount=total=>{count.hidden=!total;count.textContent=total?number(total):'';};
 const STATES={running:'Running',queued:'Queued',preparing:'Preparing',uploading:'Uploading',ready:'Not started',error:'Failed',cancelled:'Cancelled'};
 async function loadRecent(){
  let list;try{list=await api('/api/jobs?offset=0');}catch{return;}
  setCount(list.counts?.all??list.total);
  const items=list.jobs.filter(item=>item.id!==job?.id).slice(0,3);
  recent.hidden=!items.length;if(!items.length)return;
  const head=Object.assign(document.createElement('p'),{className:'sb-recent-head',textContent:'Recent'});
  recent.replaceChildren(head,...items.map(item=>{
   const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.className='sb-recent-item';
   const name=Object.assign(document.createElement('span'),{className:'sb-recent-name',textContent:`${stem(item.files.left.name)} ⇄ ${stem(item.files.right.name)}`});
   const compared=item.compared_cells,cells=item.changed_cells;
   const pill=Object.assign(document.createElement('small'),{textContent:item.state==='complete'&&cells!=null&&compared?((cells&&(100*(1-cells/compared)).toFixed(2)==='100.00')?'>99.99':(100*(1-cells/compared)).toFixed(2))+'%':STATES[item.state]||'—'});
   button.title=`${item.files.left.name} and ${item.files.right.name}`;button.append(name,pill);
   button.addEventListener('click',()=>{closeComparisonMenu();openJob(item.id).catch(showError);});
   return button;
  }));
 }
 new MutationObserver(()=>{if(!menu.hidden&&!menu.classList.contains('is-closing'))loadRecent();}).observe(menu,{attributes:true,attributeFilter:['hidden']});
 loadRecent();
 const historyBefore=loadHistory;loadHistory=async function(){const result=await historyBefore.apply(this,arguments);if(lastHistory?.counts)setCount(lastHistory.counts.all);return result;};
 // Arrow keys move through every item in the dropdown, the recent comparisons and stages included.
 menu.addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  const options=[...menu.querySelectorAll('button')].filter(button=>!button.disabled&&button.offsetParent);if(!options.length)return;
  event.preventDefault();event.stopImmediatePropagation();
  const index=options.indexOf(document.activeElement),last=options.length-1;
  options[event.key==='Home'?0:event.key==='End'?last:event.key==='ArrowDown'?(index+1)%options.length:(index<=0?last:index-1)].focus();
 },{capture:true});
}

// Collapse and expand: the page takes its new margin once, then slides there with a transform (no per-frame layout
// of the workspace), in step with the sidebar's own width change.
{
 const main=$('mainWorkspace');let margin=parseFloat(getComputedStyle(main).marginLeft)||0,slide=null;
 new MutationObserver(()=>{
  const next=parseFloat(getComputedStyle(main).marginLeft)||0,delta=margin-next;margin=next;
  if(!delta||calmMotion())return;
  slide?.cancel();document.documentElement.classList.add('sb-sliding');
  slide=main.animate([{transform:`translateX(${delta}px)`},{transform:'translateX(0)'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
  slide.onfinish=slide.oncancel=()=>{document.documentElement.classList.remove('sb-sliding');};
 }).observe(document.body,{attributes:true,attributeFilter:['class']});
}

// Sidebar icons: Lucide, matching the sidebar design (two-way arrows for comparing, folders for projects, key-off for
// the ignore lists, a template for profiles, an open book for docs).
for(const [id,name] of Object.entries({navNew:'arrow-left-right',navProjects:'folders',navHistory:'history',navContainers:'key-off',navProfiles:'layout-template',navDocs:'book-open'})){
 const icon=$(id)?.querySelector('.side-icon');if(icon)icon.replaceChildren(lucideNode(name));
}

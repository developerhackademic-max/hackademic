import { startIdleSession } from './idle-session.js';

(()=>{
 const $=selector=>document.querySelector(selector);
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const loginView=$('#loginView'),app=$('#app'),loginForm=$('#loginForm'),loginMessage=$('#loginMessage');
 const toastElement=$('#toast');
 let csrf='',user=null,employee=null,tasks=[],view='overview',filter='open',toastTimer,stopIdleSession=null;

 function showToast(message){
  toastElement.textContent=message;
  toastElement.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{toastElement.hidden=true},3500);
 }

 function showLogin(message=''){
  app.hidden=true;
  loginView.hidden=false;
  loginMessage.textContent=message;
  loginMessage.hidden=!message;
 }

 async function logoutAfterInactivity(){
  try{await api('/api/auth/logout','POST',{})}
  catch(error){stopIdleSession=null;csrf='';user=null;employee=null;showLogin(`Automatic sign-out could not complete: ${error.message}`);return}
  if(stopIdleSession)stopIdleSession();
  stopIdleSession=null;csrf='';user=null;employee=null;tasks=[];loginForm.reset();showLogin('Signed out after one minute of inactivity.');
 }

 async function api(url,method='GET',data){
  const headers={};
  if(data!==undefined)headers['Content-Type']='application/json';
  if(method!=='GET'&&csrf)headers['X-CSRF-Token']=csrf;
  const response=await fetch(url,{
   method,
   credentials:'same-origin',
   headers,
   body:data===undefined?undefined:JSON.stringify(data)
  });
  let result;
  try{result=await response.json()}
  catch{throw new Error(`The employee service returned a non-JSON response (HTTP ${response.status}). Please contact your administrator.`)}
  if(!response.ok)throw new Error(result.error||'Request failed');
  return result;
 }

 function localToday(){
  const date=new Date();
  date.setHours(0,0,0,0);
  return date;
 }

 function daysUntil(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return null;
  const due=new Date(`${value}T00:00:00`);
  return Math.round((due-localToday())/86400000);
 }

 function formatDate(value){
  const days=daysUntil(value);
  if(days===null)return 'No deadline';
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
 }

 function dueLabel(task){
  if(task.status==='completed')return'Completed';
  const days=daysUntil(task.due_date);
  if(days===null)return'No deadline';
  if(days<0)return`Overdue by ${Math.abs(days)} day${Math.abs(days)===1?'':'s'}`;
  if(days===0)return'Due today';
  if(days<=3)return`Due in ${days} day${days===1?'':'s'}`;
  return`Due ${formatDate(task.due_date)}`;
 }

 const statusLabel=status=>({pending:'Pending',in_progress:'In progress',completed:'Completed'}[status]||'Pending');
 const priorityLabel=priority=>({high:'High',medium:'Medium',low:'Low'}[priority]||'Normal');
 const taskOpen=task=>task.status!=='completed';
 const taskCode=()=>employee.employee_code||`EMP/HACK/2806-${String(employee.id).padStart(3,'0')}`;

 function renderProfile(){
  const profileRows=[
   ['Employee ID',taskCode()],
   ['Department',employee.department||'Not listed'],
   ['Designation',employee.designation||'Not listed'],
   ['Work email',employee.email||user.email||'Not listed'],
   ['Joined',employee.joined_at?formatDate(employee.joined_at):'Not listed']
  ];
  $('#profileDetails').innerHTML=profileRows.map(([label,value])=>`<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
  const name=employee.name||user.name||'Employee';
  $('#sideName').textContent=name;
  $('#sideDesignation').textContent=employee.designation||employee.department||'Employee';
  $('#sideAvatar').textContent=name.trim().charAt(0).toUpperCase()||'E';
  $('#employeeCode').textContent=taskCode();
  $('#topName').textContent=name;
  $('#welcomeTitle').textContent=`Welcome back, ${name.split(/\s+/)[0]}`;
  $('#welcomeSubtitle').textContent=employee.department
   ? `${employee.department} · Here’s a clear view of your assigned work.`
   : 'Here’s a clear view of your assigned work.';
 }

 function renderUpcoming(){
  const upcoming=tasks.filter(taskOpen).slice().sort((a,b)=>String(a.due_date).localeCompare(String(b.due_date))).slice(0,4);
  $('#upcomingTasks').innerHTML=upcoming.length?upcoming.map(task=>`
   <article class="upcoming-task">
    <span class="priority-line ${task.priority==='high'?'priority-high':task.priority==='medium'?'priority-medium':''}" aria-hidden="true"></span>
    <div><div class="upcoming-title">${escapeHtml(task.title)}</div><div class="upcoming-meta"><span>${escapeHtml(task.id)}</span><span>${escapeHtml(dueLabel(task))}</span></div></div>
    <span class="task-state state-${escapeHtml(task.status)}">${escapeHtml(statusLabel(task.status))}</span>
   </article>`).join(''):'<div class="empty-state">No open tasks. You’re all caught up.</div>';
 }

 function renderOverview(){
  const open=tasks.filter(taskOpen);
  const dueSoon=open.filter(task=>{const days=daysUntil(task.due_date);return days!==null&&days>=0&&days<=3});
  $('#statAssigned').textContent=tasks.length;
  $('#statInProgress').textContent=tasks.filter(task=>task.status==='in_progress').length;
  $('#statDueSoon').textContent=dueSoon.length;
  $('#statCompleted').textContent=tasks.filter(task=>task.status==='completed').length;
  $('#openTaskCount').textContent=open.length||'';
  renderUpcoming();
 }

 function taskCard(task){
  const progress=Math.max(0,Math.min(100,Number(task.progress)||0));
  const dueDays=daysUntil(task.due_date);
  const dueClass=taskOpen(task)&&dueDays!==null&&dueDays<0?'due-overdue':taskOpen(task)&&dueDays!==null&&dueDays<=3?'due-soon':'';
  const statuses=['pending','in_progress','completed'];
  return `<article class="task-card">
   <div class="task-card-head"><div><span class="task-id">${escapeHtml(task.id)}</span><h3>${escapeHtml(task.title)}</h3></div><span class="task-state state-${escapeHtml(task.status)}">${escapeHtml(statusLabel(task.status))}</span></div>
   ${task.description?`<p class="task-description">${escapeHtml(task.description)}</p>`:''}
   <div class="task-meta"><span class="task-tag ${task.priority==='high'?'priority-high':task.priority==='medium'?'priority-medium':''}">${escapeHtml(priorityLabel(task.priority))} priority</span><span class="task-tag ${dueClass}">${escapeHtml(dueLabel(task))}</span></div>
   <div class="progress-wrap"><div class="progress-track" role="progressbar" aria-label="Task progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div class="progress-bar" style="width:${progress}%"></div></div><span>${progress}%</span></div>
   <form class="task-update" data-task-update="${escapeHtml(task.id)}">
    <label>Status<select name="status">${statuses.map(status=>`<option value="${status}"${status===task.status?' selected':''}>${statusLabel(status)}</option>`).join('')}</select></label>
    <label>Progress<input name="progress" type="number" min="0" max="100" step="1" value="${progress}" required></label>
    <button class="button button-primary" type="submit">Save</button>
   </form>
  </article>`;
 }

 function renderTasks(){
  const query=$('#taskSearch').value.trim().toLocaleLowerCase();
  const visible=tasks.filter(task=>{
   const matchesFilter=filter==='all'||(filter==='open'?taskOpen(task):task.status===filter);
   const text=`${task.title||''} ${task.description||''} ${task.id||''}`.toLocaleLowerCase();
   return matchesFilter&&(!query||text.includes(query));
  });
  $('#taskResultCount').textContent=`${visible.length} ${visible.length===1?'task':'tasks'}`;
  $('#taskList').innerHTML=visible.length?visible.map(taskCard).join(''):'<div class="empty-state">No tasks match this view.</div>';
 }

 function setView(nextView){
  view=nextView;
  document.querySelectorAll('[data-page]').forEach(section=>{section.hidden=section.dataset.page!==view});
  document.querySelectorAll('[data-view]').forEach(button=>{
   if(button.dataset.view===view)button.setAttribute('aria-current','page');
   else button.removeAttribute('aria-current');
  });
  $('#pageTitle').textContent=view==='tasks'?'My tasks':view==='leave'?'Leave request':'Overview';
  $('#rail').classList.remove('rail-open');
  $('#menuToggle').setAttribute('aria-expanded','false');
  if(view==='tasks')renderTasks();
  if(view==='leave')loadLeaveRequests();
 }

 async function loadLeaveRequests(){
  const container=$('#leaveRequests');
  container.innerHTML='<div class="empty-state">Loading your leave requests…</div>';
  try{
   const data=await api('/api/my/leave_requests');
   const statusLabel={pending:'Awaiting manager review',forwarded:'Forwarded to admin',approved:'Approved',rejected:'Rejected'};
   container.innerHTML=data.items.length?data.items.map(item=>`<article class="task-card"><div class="task-card-head"><h3>${escapeHtml(item.from_date)} – ${escapeHtml(item.to_date)}</h3><span class="task-state">${escapeHtml(statusLabel[item.status]||item.status)}</span></div><p class="task-description">${escapeHtml(item.reason)}</p>${item.status==='pending'?`<button class="button" type="button" data-delete-leave="${item.id}">Delete request</button>`:''}</article>`).join(''):'<div class="empty-state">You have not submitted any leave requests.</div>';
   container.onclick=async event=>{
    const button=event.target.closest('[data-delete-leave]');
    if(!button||!window.confirm('Delete this pending leave request?'))return;
    button.disabled=true;
    try{
     await api('/api/my/leave','POST',{id:button.dataset.deleteLeave,action:'delete'});
     showToast('Leave request deleted');
     await loadLeaveRequests();
    }catch(error){showToast(error.message);button.disabled=false}
   };
  }catch(error){container.innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}
 }

 function renderFilters(){
  const options=[['open','Open'],['pending','Pending'],['in_progress','In progress'],['completed','Completed'],['all','All']];
  $('#taskFilters').innerHTML=options.map(([value,label])=>`<button type="button" data-filter="${value}" aria-pressed="${filter===value}">${label}</button>`).join('');
 }

 async function loadWorkspace(){
  const [profileData,tasksData]=await Promise.all([api('/api/my/profile'),api('/api/my/tasks')]);
  employee=profileData.employee;
  tasks=Array.isArray(tasksData.items)?tasksData.items:[];
  if(!employee||!Number.isSafeInteger(Number(employee.id)))throw new Error('Your active employee profile could not be found');
  loginView.hidden=true;
  app.hidden=false;
  renderProfile();
  renderOverview();
  renderFilters();
  if(stopIdleSession)stopIdleSession();
  stopIdleSession=startIdleSession(logoutAfterInactivity);
  setView(view);
 }

 loginForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=loginForm.querySelector('button[type="submit"]');
  const data=Object.fromEntries(new FormData(loginForm));
  loginMessage.hidden=true;
  submit.disabled=true;
  try{
   const result=await api('/api/employee/login','POST',{
    employee_id:String(data.employee_id||'').trim(),
    password:String(data.password||'')
   });
   user=result.user;
   csrf=result.csrf;
   await loadWorkspace();
  }catch(error){
   loginMessage.textContent=error.message;
   loginMessage.hidden=false;
  }finally{submit.disabled=false}
 });

 document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>setView(button.dataset.view)));
 document.querySelectorAll('[data-open-tasks]').forEach(button=>button.addEventListener('click',()=>setView('tasks')));
 $('#taskFilters').addEventListener('click',event=>{
  const button=event.target.closest('[data-filter]');
  if(!button)return;
  filter=button.dataset.filter;
  renderFilters();
  renderTasks();
 });
 $('#taskSearch').addEventListener('input',renderTasks);
 $('#leaveForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  try{
   await api('/api/my/leave','POST',Object.fromEntries(new FormData(form)));
   form.reset();
   showToast('Leave request submitted to your manager');
   await loadLeaveRequests();
  }catch(error){showToast(error.message)}
  finally{button.disabled=false}
 });
 $('#taskList').addEventListener('submit',async event=>{
  const form=event.target.closest('[data-task-update]');
  if(!form)return;
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  const data=Object.fromEntries(new FormData(form));
  button.disabled=true;
  try{
   await api('/api/my/task','POST',{
    id:Number(form.dataset.taskUpdate),
    status:data.status,
    progress:Number(data.progress)
   });
   const tasksData=await api('/api/my/tasks');
   tasks=tasksData.items;
   renderOverview();
   renderTasks();
   showToast('Task progress saved');
  }catch(error){showToast(error.message)}
  finally{button.disabled=false}
 });
 $('#menuToggle').addEventListener('click',()=>{
  const open=$('#rail').classList.toggle('rail-open');
  $('#menuToggle').setAttribute('aria-expanded',String(open));
 });
 $('#signOut').addEventListener('click',async()=>{
  const button=$('#signOut');
  button.disabled=true;
  try{await api('/api/auth/logout','POST',{});if(stopIdleSession)stopIdleSession();stopIdleSession=null;csrf='';user=null;tasks=[];employee=null;loginForm.reset();showLogin();showToast('Signed out')}
  catch(error){showToast(error.message)}
  finally{button.disabled=false}
 });

 (async()=>{
  try{
   const result=await api('/api/auth/me');
   if(!result.user)return;
   if(result.user.role!=='employee'){showLogin('This workspace is for employee accounts. Sign in with an employee ID and password.');return}
   user=result.user;
   csrf=result.csrf;
   await loadWorkspace();
  }catch(error){showLogin(error.message)}
 })();
})();

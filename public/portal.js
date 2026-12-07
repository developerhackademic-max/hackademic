import { chooseDriveItem } from './drive-picker.js';
import { startIdleSession } from './idle-session.js';
import { portalAuth } from './portal-auth.js';

const selectedWorkspace=new URLSearchParams(location.search).get('workspace');
const requiredRole=selectedWorkspace==='manager'?'hr':selectedWorkspace==='admin'?'admin':null;
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let me=null,token='',page='overview',selectedCourse=null,stopIdleSession=null;
const toast=s=>{const el=$('#toast');el.textContent=s;el.style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.style.display='none',4500)};
async function logoutAfterInactivity(){try{await api('/api/auth/logout','POST',{})}catch(error){$('#app').classList.add('hidden');$('#login').classList.remove('hidden');toast(`Automatic sign-out could not complete: ${error.message}`);return}try{await portalAuth.signOut()}catch(error){console.error('Could not clear the Firebase client session after server sign-out',error)}token='';me=null;location.reload()}
async function api(url,method='GET',data){const timeout=method==='GET'?AbortSignal.timeout(20000):undefined;let r,j;try{r=await fetch(url,{method,credentials:'same-origin',headers:{...(data?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-CSRF-Token':token}:{})},body:data?JSON.stringify(data):undefined,signal:timeout});j=await r.json()}catch(error){if(error.name==='TimeoutError')throw Error('Request timed out. Check your connection and try again.');throw error}if(!r.ok)throw Error(j.error||'Request failed');return j}
const formData=f=>Object.fromEntries(new FormData(f));function handleForm(id,url,after){const f=document.getElementById(id);if(!f)return;f.addEventListener('submit',async e=>{e.preventDefault();try{const data=formData(f);await api(url,'POST',data);toast('Saved successfully');f.reset();if(after)after()}catch(err){toast(err.message)}})}
const titles={overview:'Dashboard',courses:'My Learning',lectures:'Lectures',materials:'Materials',assignments:'Assignments',receipts:'Fee Receipts',profile:'Profile',catalog:'Course Catalog',leads:'Queries',students:'Students',enrollments:'Enrollments',courseAdmin:'Course Management',servicesAdmin:'Service Management',blogAdmin:'Blog Posts',seoAdmin:'Website SEO',batches:'Batches',announcements:'Announcements',jobs:'Job Openings',applications:'Applications',employees:'Employees',tasks:'Tasks',leave:'Employee Leave Approvals',submissions:'Submissions & Grading',lessons:'LMS Video Upload',tickets:'Support Tickets'};
const workspaceNames={admin:'Admin',hr:'Manager',student:'Student',instructor:'Instructor',employee:'Employee'};
const navByRole={admin:['employees','tasks','enrollments','courseAdmin','lessons','seoAdmin','blogAdmin','leave'],student:['overview','lectures','materials','assignments','receipts','profile'],hr:['overview','leads','students','enrollments','courseAdmin','servicesAdmin','batches','employees','leave'],instructor:['overview','submissions','tickets'],employee:['tasks']};
if(requiredRole){const label=workspaceNames[requiredRole];$('#login .eyebrow').textContent=`${label.toUpperCase()} WORKSPACE`;$('#login h1').textContent=`${label} Portal Sign In`;$('.login-card > p').textContent=`Sign in with your ${label.toLowerCase()} account.`}
const studentNavIcons={
  overview:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>',
  lectures:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></svg>',
  materials:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/></svg>',
  assignments:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h3"/></svg>',
  receipts:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  profile:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>'
};
const profileIcons={
 award:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="m9 12-1 9 4-2 4 2-1-9"/></svg>',
 mail:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
 phone:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 3a14 14 0 0 1-7-7l3-2-2-6Z"/></svg>',
 course:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5A3.5 3.5 0 0 1 6.5 2H21v17H6.5A3.5 3.5 0 0 0 3 22z"/><path d="M3 5.5v13A3.5 3.5 0 0 1 6.5 15H21"/></svg>',
 batch:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/></svg>',
 calendar:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
 person:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>'
};
const adminMetricIcons={courses:profileIcons.course,services:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2"/></svg>',teamMembers:profileIcons.batch,certificates:profileIcons.award,blogPosts:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/></svg>',applications:profileIcons.mail,seo:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M8 10h5M8 13h3"/></svg>'};
function shell(){ $('#login').classList.add('hidden');$('#app').classList.remove('hidden');if(stopIdleSession)stopIdleSession();stopIdleSession=startIdleSession(logoutAfterInactivity);$('#userName').textContent=me.name;$('#userRole').textContent=me.role==='hr'?'Manager':me.role==='employee'?'Employee':me.role;$('#avatar').textContent=me.name.slice(0,1).toUpperCase();$('#roleName').textContent=workspaceNames[me.role]+' workspace';$('#nav').innerHTML=navByRole[me.role].map(p=>`<button data-page="${p}">${me.role==='student'?studentNavIcons[p]:''}<span>${esc(titles[p])}</span></button>`).join('');$('#nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b){show(b.dataset.page);$('aside').classList.remove('open')}};show(me.role==='admin'?'employees':me.role==='employee'?'tasks':'overview')}
function html(s){$('#content').innerHTML=s}function heading(s){return `<h3>${esc(s)}</h3>`}function panel(title,content){return `<section class="panel">${heading(title)}${content}</section>`}
function fields(list){return `<div class="form-grid">${list.map(([key,label,type='text',required=true])=>`<label>${esc(label)}${type==='textarea'?`<textarea name="${key}" ${required?'required':''}></textarea>`:`<input name="${key}" type="${type}" ${required?'required':''} ${type==='email'?'autocomplete="email"':type==='password'?'autocomplete="new-password"':''}>`}</label>`).join('')}<button class="primary full">Save →</button></div>`}
function form(id,fieldList){return `<form id="${id}">${fields(fieldList)}</form>`}
function table(rows,columns,actions){if(!rows?.length)return `<p class="muted">No records yet.</p>`;return `<div class="tablewrap"><table><thead><tr>${columns.map(([k,l])=>`<th>${esc(l)}</th>`).join('')}${actions?'<th>Actions</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr>${columns.map(([k])=>`<td>${esc(r[k])}</td>`).join('')}${actions?`<td>${actions(r)}</td>`:''}</tr>`).join('')}</tbody></table></div>`}
function statusActions(r,t,values){return `<select class="status" data-table="${t}" data-id="${r.id}">${values.map(v=>`<option ${v===r.status?'selected':''} value="${v}">${v}</option>`).join('')}</select>`}
function bindStatuses(){document.querySelectorAll('.status').forEach(s=>s.onchange=async()=>{try{await api('/api/manage/update','POST',{table:s.dataset.table,id:s.dataset.id,status:s.value});toast('Status updated');if(s.dataset.table==='tasks')await tasks()}catch(e){toast(e.message)}})}
async function show(p){page=p;selectedCourse=null;$('#pageTitle').textContent=titles[p]||p;$('#breadcrumb').textContent=p.toUpperCase();document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));html('<p class="muted">Loading workspace…</p>');const views={overview,courses:myCourses,lectures,materials,assignments,receipts:feeReceipts,profile,catalog,leads,students,enrollments,courseAdmin,servicesAdmin,blogAdmin,seoAdmin,batches,announcements,jobs,applications,employees,tasks,leave,submissions,lessons:lessonsAdmin,tickets};try{if(views[p])await views[p]()}catch(e){html(`<p class="muted">${esc(e.message)}</p>`)}}
async function overview(){const d=await api('/api/dashboard');if(me.role==='student')return studentOverview(d);if(me.role==='admin')return adminOverview(d);if(me.role==='hr')return managerOverview(d);html(`<div class="welcome"><h2>Welcome back, ${esc(me.name.split(' ')[0])} 👋</h2><p>Your ${esc(workspaceNames[me.role].toLowerCase())} workspace is ready. Manage what matters, all in one place.</p></div><div class="stats">${Object.entries(d.stats).map(([k,v])=>`<div class="stat"><small>${esc(k.replace(/([A-Z])/g,' $1'))}</small><b>${esc(v)}</b></div>`).join('')}</div>${panel('Latest announcements',d.announcements.map(a=>`<div class="lesson"><h4>${esc(a.title)}</h4><p>${esc(a.body)}</p></div>`).join('')||'<p class="muted">No announcements yet.</p>')}`)}
function managerOverview(d){const actions=[['leads','Queries',profileIcons.mail],['students','Add Student',profileIcons.person],['enrollments','Enroll Student',profileIcons.batch],['employees','Add Employee',profileIcons.person],['batches','Manage Batches',profileIcons.calendar],['courseAdmin','Manage Courses',profileIcons.course],['servicesAdmin','Add Service',adminMetricIcons.services],['lessons','Upload LMS Video',studentNavIcons.lectures],['leave','Approve Employee Leave',profileIcons.calendar]];html(`<div class="admin-dashboard"><section class="admin-dashboard-banner"><div><h2>Manager Dashboard</h2><p>Manage enquiries, students, employees, courses, services and class recordings.</p></div><div class="admin-dashboard-live">${profileIcons.calendar}<span>Manager workspace</span></div></section><div class="admin-metrics-grid">${Object.entries(d.stats).map(([key,value])=>`<article class="admin-metric-card"><span class="admin-metric-icon">${adminMetricIcons[key]||profileIcons.calendar}</span><span class="admin-metric-label">${esc(key.replace(/([A-Z])/g,' $1'))}</span><strong>${esc(value)}</strong><span class="admin-metric-track" aria-hidden="true"></span></article>`).join('')}</div><section class="admin-quick-actions"><h3>Manager Actions</h3><div class="admin-action-grid">${actions.map(([target,label,icon])=>`<button class="admin-action" type="button" data-manager-page="${target}"><span class="admin-action-icon">${icon}</span><span>${esc(label)}</span><span class="admin-action-arrow" aria-hidden="true">→</span></button>`).join('')}</div></section>${panel('Latest announcements',d.announcements.map(a=>`<div class="lesson"><h4>${esc(a.title)}</h4><p>${esc(a.body)}</p></div>`).join('')||'<p class="muted">No announcements yet.</p>')}</div>`);document.querySelectorAll('[data-manager-page]').forEach(button=>button.onclick=()=>show(button.dataset.managerPage))}
function adminOverview(d){const metrics=[['courses','Courses'],['services','Services'],['teamMembers','Team Members'],['certificates','Certificates'],['blogPosts','Blog Posts'],['applications','Applications']];const actions=[['courseAdmin','Create Course','courses'],['servicesAdmin','Add Service','services'],['blogAdmin','New Blog','blogPosts'],['seoAdmin','Website SEO','seo'],['applications','Review Applications','applications']];html(`<div class="admin-dashboard"><section class="admin-dashboard-banner"><div><h2>Admin Dashboard</h2><p>Actionable metrics, growth signals and quick management links.</p></div><div class="admin-dashboard-live">${profileIcons.calendar}<span>Current platform totals</span></div></section><div class="admin-metrics-grid">${metrics.map(([key,label])=>`<article class="admin-metric-card"><span class="admin-metric-icon">${adminMetricIcons[key]}</span><span class="admin-metric-label">${esc(label)}</span><strong>${esc(d.stats[key])}</strong><span class="admin-metric-track" aria-hidden="true"></span></article>`).join('')}</div><section class="admin-quick-actions"><h3>Quick Actions</h3><div class="admin-action-grid">${actions.map(([page,label,icon])=>`<button class="admin-action" type="button" data-admin-page="${page}"><span class="admin-action-icon">${adminMetricIcons[icon]}</span><span>${esc(label)}</span><span class="admin-action-arrow" aria-hidden="true">→</span></button>`).join('')}</div></section></div>`);document.querySelectorAll('[data-admin-page]').forEach(button=>button.onclick=()=>show(button.dataset.adminPage))}
function studentOverview(d){
 const courseNames=d.courses.map(course=>course.title).join(' · ');
 const recommendations=d.recommendations.map(item=>`<button class="recommended-lesson" type="button" data-recommendation-course="${item.course_id}"><strong>${esc(item.title)}</strong><small>${esc(item.course)}</small></button>`).join('')||'<p class="muted">You are caught up. No unfinished lessons to recommend.</p>';
 const announcements=d.announcements.map(item=>`<article class="lesson"><h4>${esc(item.title)}</h4><p>${esc(item.body)}</p></article>`).join('')||'<p class="muted">No announcements yet.</p>';
 html(`<div class="welcome student-welcome"><h2>Welcome back, ${esc(me.name.split(' ')[0])}! 👋</h2><p>${courseNames?esc(courseNames):'Explore your learning dashboard and course progress.'}</p></div>
 <div class="student-dashboard">
  <section class="student-dashboard-card">
   <div class="student-card-heading"><span class="dashboard-icon">${studentNavIcons.overview}</span><div><h3>Attendance Summary</h3><p>Track your class attendance and participation.</p></div></div>
   <div class="attendance-metrics"><div><strong>—</strong><small>Total Classes</small></div><div><strong>—</strong><small>Present</small></div><div><strong>—</strong><small>Absent</small></div></div>
   <div class="attendance-rate"><span>Attendance Rate</span><strong>Not recorded</strong></div>
   <p class="attendance-note">Attendance data will appear here once it is recorded for your classes.</p>
  </section>
  <section class="student-dashboard-card">
   <div class="student-card-heading"><span class="dashboard-icon">${studentNavIcons.assignments}</span><div><h3>Classes Summary</h3><p>Your learning activity to date.</p></div></div>
   <div class="class-metrics"><div><strong>${esc(d.stats.classesDone)}</strong><small>Classes Done</small></div><div><strong>${esc(d.stats.submissions)}</strong><small>Submissions</small></div></div>
  </section>
  <section class="recommendations-card"><div class="recommendations-heading"><div><h3>Recommended for you</h3><p>Based on your course progress, continue with these lessons.</p></div></div><div class="recommended-grid">${recommendations}</div></section>
  <div class="dashboard-shortcuts">
   <button class="dashboard-shortcut" type="button" data-dashboard-page="lectures"><span class="dashboard-icon blue">${studentNavIcons.lectures}</span><strong>${esc(d.stats.lecturesAvailable)}</strong><small>Lectures Available</small></button>
   <button class="dashboard-shortcut" type="button" data-dashboard-page="materials"><span class="dashboard-icon green">${studentNavIcons.materials}</span><strong>${esc(d.stats.materialsAvailable)}</strong><small>Materials Available</small></button>
   <button class="dashboard-shortcut" type="button" data-dashboard-page="assignments"><span class="dashboard-icon purple">${studentNavIcons.assignments}</span><strong>${esc(d.stats.assignmentsAvailable)}</strong><small>Assignments Available</small></button>
  </div>
  ${panel('Latest announcements',announcements)}
 </div>`);
 document.querySelectorAll('[data-dashboard-page]').forEach(button=>button.onclick=()=>show(button.dataset.dashboardPage));
 document.querySelectorAll('[data-recommendation-course]').forEach(button=>button.onclick=()=>courseDetail(button.dataset.recommendationCourse));
}
async function myCourses(){const d=await api('/api/my/courses');html(`<div class="welcome"><h2>Keep your momentum going</h2><p>Pick up where you left off and track your progress.</p></div><div class="cards">${d.items.map(c=>`<div class="item"><span class="tag">${esc(c.category)}</span><h3>${esc(c.title)}</h3><p>${esc(c.duration)} · ${c.done}/${c.lesson_count} lessons completed</p><div class="bar"><span style="width:${c.lesson_count?100*c.done/c.lesson_count:0}%"></span></div><button class="primary" data-course="${c.id}">Continue learning →</button></div>`).join('')||'<p>You are not enrolled yet. Contact the institute to enroll.</p>'}</div>`);document.querySelectorAll('[data-course]').forEach(b=>b.onclick=()=>courseDetail(b.dataset.course))}
async function lectures(){const d=await api('/api/my/recordings');const recordings=d.items.filter(item=>safeWebUrl(item.video_url)).map(item=>`<article class="recording-card"><span class="tag">${esc(item.course)}</span><h3>${esc(item.title)}</h3>${item.summary?`<p>${esc(item.summary)}</p>`:''}<a class="primary" href="${esc(safeWebUrl(item.video_url))}" target="_blank" rel="noopener noreferrer">Watch in Google Drive →</a></article>`).join('');html(`<div class="welcome"><h2>Class recordings</h2><p>Watch recordings shared with your enrolled course account.</p></div><div class="recordings-list">${recordings||'<section class="panel"><h3>No class recordings available yet</h3><p class="muted">Recordings will appear here when they are added to your enrolled courses.</p></section>'}</div>`)}
async function courseDetail(id){selectedCourse=id;const d=await api('/api/my/courses/'+id);html(`<button class="secondary" id="back">← Dashboard</button><div class="welcome" style="margin-top:20px"><h2>${esc(d.course.title)}</h2><p>${esc(d.course.description)}</p></div>${panel('Lessons',d.lessons.map(l=>`<div class="lesson"><h4>${l.done?'✓ ':''}${esc(l.title)}</h4><p>${esc(l.content)}</p>${l.video_url?`<p><a class="action" href="${esc(safeWebUrl(l.video_url))}" target="_blank" rel="noopener noreferrer">Watch recording in Google Drive →</a></p>`:''}${!l.done&&me.role==='student'?`<button class="action" data-done="${l.id}">Mark completed</button>`:''}</div>`).join(''))}${panel('Knowledge checks',d.assessments.map(a=>`<div class="lesson"><b>${esc(a.title)}</b> · Pass score ${a.pass_score}% <button class="action" data-quiz="${a.id}">Start quiz</button></div>`).join('')||'<p>No quizzes</p>')}${panel('Assignments',d.assignments.map(a=>`<div class="lesson"><h4>${esc(a.title)}</h4><p>${esc(a.instructions)}</p><form class="submit-assignment" data-id="${a.id}"><textarea name="content" placeholder="Paste your assignment or project link and summary" required></textarea><button class="action">Submit assignment</button></form></div>`).join('')||'<p>No assignments</p>')}`);$('#back').onclick=()=>show('overview');document.querySelectorAll('[data-done]').forEach(b=>b.onclick=async()=>{try{await api('/api/progress','POST',{lesson_id:b.dataset.done});toast('Lesson completed');courseDetail(id)}catch(e){toast(e.message)}});document.querySelectorAll('[data-quiz]').forEach(b=>b.onclick=()=>quiz(b.dataset.quiz));bindAssignmentForms()}
async function enrolledCourseDetails(){const d=await api('/api/my/courses');return Promise.all(d.items.map(async course=>({course,detail:await api('/api/my/courses/'+course.id)})))}
function safeWebUrl(value){try{const url=new URL(String(value));return url.protocol==='http:'||url.protocol==='https:'?url.href:''}catch{return ''}}
function materialCard(lesson){return `<article class="lesson material-topic"><h4>${esc(lesson.title)}</h4><p>Class topic</p><div class="material-demo-resource"><div class="material-demo-file"><span class="tag">PDF or Slides</span><strong>Class material</strong><small>Demo placeholder — waiting for upload</small></div></div></article>`}
async function materials(){const courses=await enrolledCourseDetails();const content=courses.map(({course,detail})=>panel(course.title,detail.lessons.map(materialCard).join('')||'<p class="muted">No class topics are available yet.</p>')).join('')||'<p class="muted">You are not enrolled in any courses yet.</p>';html(`<div class="welcome"><h2>Course materials</h2><p>Demo PDFs and slides, organized by the topic covered in each class. Real files will appear after upload.</p></div>${content}`)}
async function assignments(){const courses=await enrolledCourseDetails();const items=courses.flatMap(({course,detail})=>detail.assignments.map(assignment=>({course,assignment})));const content=items.map(({course,assignment})=>panel(`${course.title} · ${assignment.title}`,`<p>${esc(assignment.instructions)}</p>${assignment.due_at?`<p class="muted">Due: ${esc(assignment.due_at)}</p>`:''}<form class="submit-assignment" data-id="${assignment.id}"><label>Your submission<textarea name="content" placeholder="Paste your assignment or project link and summary" required></textarea></label><button class="action">Submit assignment</button></form>`)).join('')||'<p class="muted">No assignments are available for your enrolled courses yet.</p>';html(`<div class="welcome"><h2>Your assignments</h2><p>Review instructions and submit work for your enrolled courses.</p></div>${content}`);bindAssignmentForms()}
function bindAssignmentForms(){document.querySelectorAll('.submit-assignment').forEach(f=>f.onsubmit=async e=>{e.preventDefault();try{await api('/api/submissions','POST',{assignment_id:f.dataset.id,content:new FormData(f).get('content')});toast('Assignment submitted')}catch(e){toast(e.message)}})}
function feeReceipts(){html(`<div class="welcome"><h2>Fee receipts</h2><p>Your fee payment documents.</p></div>${panel('Receipts', '<p class="muted">No fee receipts have been added to your account yet. Contact the institute for payment records.</p>')}`)}
function profileDetail(icon,label,value){return `<div class="profile-detail"><span class="profile-detail-icon">${profileIcons[icon]}</span><span class="profile-detail-copy"><small>${esc(label)}</small><strong>${esc(value)}</strong></span></div>`}
async function profile(){
 const [d,google]=await Promise.all([api('/api/my/profile'),api('/api/auth/google-link-status')]);
 let clientAuthError='';
 try{await portalAuth.initialize()}catch(error){clientAuthError=error.message}
 const courses=d.courses.map(course=>course.title),courseLabel=courses.join(', ')||'Not enrolled',firstCourse=d.courses[0];
 const enrolled=firstCourse?new Date(firstCourse.enrolled_at).toLocaleDateString():'Not enrolled';
 const leftCourse=courses.length>1?`${courses[0]} + ${courses.length-1} more`:courseLabel;
 const attendanceStats='<div><strong>Not recorded</strong><small>Present</small></div><div><strong>Not recorded</strong><small>Total</small></div>';
 const googleMessage=google.linked?'Your verified Google account matches your Firebase email.':
  !google.emailVerified?'Verify your Firebase email before linking Google.':
  'Link the Google account that uses the same email address as your Firebase account.';
 const googleAction=google.linked?'':!google.emailVerified
  ?'<button class="primary" id="sendEmailVerification" type="button">Send verification email</button>'
  :'<button class="primary" id="linkGoogle" type="button">Link Google account</button>';
 html(`<div class="profile-page"><h2 class="profile-page-title">My Profile</h2><div class="student-profile"><section class="profile-summary"><div class="profile-cover"></div><div class="profile-avatar">${profileIcons.person}</div><div class="profile-summary-body"><h3>${esc(d.profile.name)}</h3><p class="profile-course">${esc(leftCourse)}</p><span class="profile-badge">HACKADEMIC Student</span><section class="profile-attendance"><h4>${profileIcons.calendar}Attendance</h4><div class="profile-rate"><span>Rate</span><strong>Not recorded</strong></div><div class="profile-progress"><span></span></div><div class="profile-attendance-stats">${attendanceStats}</div></section></div></section><section class="profile-details-card"><div class="profile-details-heading"><span class="profile-detail-icon">${profileIcons.award}</span><h3>Personal Details</h3></div><div class="profile-details-grid">${profileDetail('mail','Email',d.profile.email)}${profileDetail('phone','Phone',d.profile.phone||'Not provided')}${profileDetail('course',courses.length>1?'Courses':'Course',courseLabel)}${profileDetail('batch','Batch','Not assigned')}${profileDetail('calendar','Enrolled',enrolled)}</div></section></div>${panel('Google Drive access',`<p>${esc(googleMessage)}</p>${clientAuthError?`<p class="muted">${esc(clientAuthError)}</p>`:''}${googleAction}`)}</div>`);
 const verifyButton=$('#sendEmailVerification');
 if(verifyButton)verifyButton.onclick=async()=>{try{await portalAuth.sendVerification();toast('Verification email sent')}catch(error){toast(error.message)}};
 const linkButton=$('#linkGoogle');
 if(linkButton)linkButton.onclick=async()=>{linkButton.disabled=true;try{await portalAuth.linkGoogle(token);toast('Google account linked');profile()}catch(error){linkButton.disabled=false;toast(error.message)}};
}
async function quiz(id){const q=await api('/api/assessments/'+id);html(`<button class="secondary" id="back">← Back to course</button>${panel(q.title,`<form id="quizForm">${q.questions.map((x,i)=>`<div class="question"><h4>${i+1}. ${esc(x.q)}</h4>${x.options.map((o,j)=>`<label><input type="radio" name="q${i}" value="${j}" required> ${esc(o)}</label>`).join('')}</div>`).join('')}<button class="primary">Submit quiz</button></form><div id="result"></div>`)}`);$('#back').onclick=()=>courseDetail(selectedCourse);$('#quizForm').onsubmit=async e=>{e.preventDefault();try{const answers=q.questions.map((_,i)=>Number(new FormData(e.target).get('q'+i)));const r=await api('/api/attempts','POST',{assessment_id:id,answers});$('#result').textContent=`Score: ${r.score}% — ${r.passed?'Passed':'Try again'}`;toast('Quiz submitted')}catch(e){toast(e.message)}}}
async function catalog(){const d=await api('/api/courses');html(`<div class="welcome"><h2>Explore career-ready skills</h2><p>Contact Hackademic to confirm course availability and enrollment details.</p></div><div class="cards">${d.items.map(c=>`<div class="item"><span class="tag">${esc(c.category)}</span><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><small>${esc(c.level)} · ${esc(c.duration)}</small></div>`).join('')}</div>`)}
async function leads(){const d=await api('/api/manage/leads');html(panel('Website enquiries',table(d.items,[['id','ID'],['name','Name'],['email','Email'],['phone','Phone'],['interest','Interest'],['message','Message'],['status','Status'],['created_at','Received']],r=>statusActions(r,'leads',['new','contacted','qualified','closed']))));bindStatuses()}
async function students(){const d=await api('/api/manage/users');html(panel('Create student login',form('studentForm',[['name','Full name'],['email','Email','email'],['password','Temporary password (12+ characters)','password']]))+panel('User directory',table(d.items,[['id','ID'],['name','Name'],['email','Email'],['role','Role'],['active','Active']])));handleForm('studentForm','/api/manage/student',()=>show('students'))}
function defaultExpiryDate(){return new Date(Date.now()+180*24*60*60*1000).toISOString().slice(0,10)}
function enrollmentActions(record){
 if(me.role!=='admin')return'<span class="muted">Admin approval required</span>';
 if(record.status==='revoking')return`<button class="action danger" type="button" data-cancel-enrollment="${record.id}">Retry cancellation</button>`;
 const renewal=['cancelled','expired'].includes(record.status)||(record.status==='active'&&record.drive_access_status==='granted'),action=renewal?'renew':'approve';
 const label=renewal?'Renew Drive access':record.status==='pending'?'Approve & grant access':'Retry Drive access';
 const form=`<form class="enrollment-action" data-action="${action}" data-id="${record.id}"><label>Access until<input type="date" name="expiry_date" value="${defaultExpiryDate()}" required></label><button class="action">${label}</button></form>`;
 return record.status==='active'?`${form}<button class="action danger" type="button" data-cancel-enrollment="${record.id}">Cancel access</button>`:form
}
async function enrollments(){
 const [d,c,u]=await Promise.all([api('/api/manage/enrollments'),api('/api/courses'),api('/api/manage/users')]);
 const students=u.items.filter(x=>x.role==='student');
 const rows=d.items.map(item=>({...item,expires_at:item.expires_at?item.expires_at.slice(0,10):'—'}));
 html(panel('Request enrollment',`<p class="muted">New enrollments remain pending until an administrator verifies the student’s linked Google account and grants course-folder access.</p><form id="enrollForm" class="form-grid"><label>Student<select name="user_id" required>${students.map(x=>`<option value="${x.id}">${esc(x.name)} — ${esc(x.email)}</option>`).join('')}</select></label><label>Course<select name="course_id" required>${c.items.map(x=>`<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select></label><button class="primary full">Request enrollment</button></form>`)+panel('Enrollment records',table(rows,[['student','Student'],['course','Course'],['status','Enrollment'],['drive_access_status','Drive access'],['expires_at','Expires'],['created_at','Date']],enrollmentActions)));
 handleForm('enrollForm','/api/manage/enroll',()=>show('enrollments'));
 document.querySelectorAll('.enrollment-action').forEach(form=>form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');button.disabled=true;
  try{await api(`/api/manage/enrollment/${form.dataset.id}/${form.dataset.action}`,'POST',formData(form));toast('Enrollment access updated');enrollments()}
  catch(error){button.disabled=false;toast(error.message)}
 });
 document.querySelectorAll('[data-cancel-enrollment]').forEach(button=>button.onclick=async()=>{
  if(!window.confirm('Cancel this enrollment and remove its Google Drive access?'))return;
  button.disabled=true;
  try{await api(`/api/manage/enrollment/${button.dataset.cancelEnrollment}/cancel`,'POST',{});toast('Enrollment cancelled');enrollments()}
  catch(error){button.disabled=false;toast(error.message)}
 });
}
async function courseAdmin(){
 const [d,folderData]=await Promise.all([api('/api/manage/courses'),api('/api/manage/course-drive-folders')]);
 const folders=new Map(folderData.items.map(item=>[Number(item.course_id),item]));
 const folderPanel=me.role==='admin'?panel('Register a course Drive folder',`<p class="muted">Choose an admin-owned folder with no public or domain-wide sharing. Students receive Viewer access only after enrollment approval.</p><form id="driveFolderForm" class="form-grid"><label>Course<select name="course_id" required>${d.items.map(course=>`<option value="${course.id}">${esc(course.title)}</option>`).join('')}</select></label><input type="hidden" name="folder_id"><button class="secondary" id="chooseCourseFolder" type="button">Choose folder in Google Drive</button><span id="selectedFolderName" class="muted">No folder selected</span><button class="primary full">Register folder</button></form>`):'';
 const courses=d.items.map(course=>({...course,drive_folder:folders.get(Number(course.id))?.folder_name||'Not registered'}));
 html(panel('Add course',form('courseForm',[['title','Course title'],['slug','URL slug'],['category','Category'],['duration','Duration'],['price','Price (₹)','number'],['description','Description','textarea',false]]))+folderPanel+panel('Course library',table(courses,[['id','ID'],['title','Course'],['category','Category'],['duration','Duration'],['price','Price'],['drive_folder','Drive folder'],['published','Published']])));
 handleForm('courseForm','/api/manage/course',()=>show('courseAdmin'));
 const folderForm=$('#driveFolderForm');
 if(folderForm){
  $('#chooseCourseFolder').onclick=async()=>{
   try{const item=await chooseDriveItem({foldersOnly:true});if(!item)return;if(item.mimeType!=='application/vnd.google-apps.folder')throw Error('Choose a Google Drive folder');folderForm.elements.namedItem('folder_id').value=item.id;$('#selectedFolderName').textContent=item.name}
   catch(error){toast(error.message)}
  };
  folderForm.onsubmit=async event=>{event.preventDefault();try{await api('/api/manage/course-drive-folder','POST',formData(folderForm));toast('Course folder registered');courseAdmin()}catch(error){toast(error.message)}};
 }
}
async function servicesAdmin(){const d=await api('/api/manage/services'),rows=d.items.map(service=>({...service,visibility:service.published?'Published':'Hidden'}));html(panel('Add or edit service',`<form id="serviceForm" class="form-grid"><input type="hidden" name="id"><label>Service name<input name="title" required maxlength="140"></label><label>URL slug<input name="slug" required maxlength="120" placeholder="example-service"></label><label>Description<textarea name="description" maxlength="1500" required></textarea></label><label>Visibility<select name="published"><option value="1">Published</option><option value="0">Hidden</option></select></label><button class="primary" type="submit">Save service</button><button class="secondary" id="cancelServiceEdit" type="button" hidden>Cancel edit</button></form>`)+panel('Services on the website',table(rows,[['title','Service'],['slug','Slug'],['visibility','Visibility']],service=>`<div class="admin-row-actions"><button class="action" type="button" data-edit-service="${service.id}">Edit</button><button class="action danger" type="button" data-delete-service="${service.id}">Delete</button></div>`)));const form=$('#serviceForm'),cancel=$('#cancelServiceEdit');form.onsubmit=async event=>{event.preventDefault();const editing=Boolean(form.elements.namedItem('id').value);try{await api('/api/manage/service','POST',formData(form));toast(editing?'Service updated':'Service added');servicesAdmin()}catch(error){toast(error.message)}};document.querySelectorAll('[data-edit-service]').forEach(button=>button.onclick=()=>{const service=d.items.find(item=>item.id===Number(button.dataset.editService));if(!service)return;for(const key of ['id','title','slug','description','published'])form.elements.namedItem(key).value=service[key];form.querySelector('[type="submit"]').textContent='Save changes';cancel.hidden=false;form.scrollIntoView({behavior:'smooth',block:'start'})});cancel.onclick=()=>{form.reset();form.elements.namedItem('id').value='';form.querySelector('[type="submit"]').textContent='Save service';cancel.hidden=true};document.querySelectorAll('[data-delete-service]').forEach(button=>button.onclick=async()=>{const service=d.items.find(item=>item.id===Number(button.dataset.deleteService));if(!service||!window.confirm(`Delete "${service.title}"?`))return;try{await api('/api/manage/service/'+service.id,'DELETE',{});toast('Service deleted');servicesAdmin()}catch(error){toast(error.message)}})}
async function blogAdmin(){
 const d=await api('/api/manage/blog_posts');
 html(panel('Create or edit a blog post',`<form id="blogForm" class="form-grid"><input type="hidden" name="id"><label>Post title<input name="title" required maxlength="180"></label><label>URL slug<input name="slug" required maxlength="160" placeholder="example-post"></label><label>Category<input name="category" required maxlength="80" value="Cybersecurity"></label><label>Short summary<textarea name="excerpt" maxlength="500"></textarea></label><label class="full">Post content<textarea name="content" maxlength="20000" required></textarea></label><label>Publication status<select name="status"><option value="draft">Draft</option><option value="published">Published</option></select></label><label class="full">Cover image (JPEG, PNG, or WebP; up to 2 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp"><input name="image_url" type="hidden"><span id="blogImagePreview" aria-live="polite"></span></label><button class="primary" type="submit">Save post</button><button class="secondary" id="cancelBlogEdit" type="button" hidden>Cancel edit</button></form>`)+panel('Blog posts',table(d.items,[['title','Title'],['slug','Slug'],['category','Category'],['status','Status'],['updated_at','Updated']],post=>`<div class="admin-row-actions"><button class="action" type="button" data-edit-blog="${post.id}">Edit</button>${post.status==='published'?`<a class="action" href="/blog-post.html?slug=${encodeURIComponent(post.slug)}" target="_blank" rel="noopener noreferrer">View</a>`:''}<button class="action danger" type="button" data-delete-blog="${post.id}">Delete</button></div>`)));
 const form=$('#blogForm'),cancel=$('#cancelBlogEdit'),imageInput=form.elements.namedItem('image'),imageUrlInput=form.elements.namedItem('image_url'),imagePreview=$('#blogImagePreview');
 const showImagePreview=src=>{
  imagePreview.replaceChildren();
  if(!src)return;
  const image=document.createElement('img');
  image.src=src;
  image.alt='Selected blog cover preview';
  image.style.cssText='display:block;width:min(100%,360px);max-height:200px;object-fit:cover;border-radius:10px;margin-top:8px';
  imagePreview.append(image);
 };
 const readImageFile=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(new Error('Could not read the selected image'));
  reader.readAsDataURL(file);
 });
 imageInput.onchange=async()=>{
  const file=imageInput.files[0];
  if(!file){showImagePreview(imageUrlInput.value);return}
  if(file.size>2*1024*1024){imageInput.value='';showImagePreview(imageUrlInput.value);toast('Image must be no larger than 2 MB');return}
  try{
   const imageData=await readImageFile(file);
   if(imageInput.files[0]===file)showImagePreview(imageData);
  }catch(error){imageInput.value='';showImagePreview(imageUrlInput.value);toast(error.message)}
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  const editing=Boolean(form.elements.namedItem('id').value),submit=form.querySelector('[type="submit"]');
  const file=imageInput.files[0];
  submit.disabled=true;
  try{
   const data=formData(form);
   delete data.image;
   if(file){
    submit.textContent='Uploading image…';
    const upload=await api('/api/manage/blog-image','POST',{image_data:await readImageFile(file)});
    data.image_url=upload.image_url;
   }
   await api('/api/manage/blog','POST',data);
   await blogAdmin();
   toast(editing?'Blog post updated':'Blog post saved');
  }catch(error){toast(error.message)}
  finally{submit.disabled=false;submit.textContent=editing?'Save changes':'Save post'}
 };
 document.querySelectorAll('[data-edit-blog]').forEach(button=>button.onclick=()=>{
  const post=d.items.find(item=>item.id===Number(button.dataset.editBlog));
  if(!post)return;
  for(const key of ['id','title','slug','excerpt','content','status'])form.elements.namedItem(key).value=post[key]??'';
  form.elements.namedItem('category').value=post.category||'Cybersecurity';
  imageUrlInput.value=post.image_url||'';
  showImagePreview(imageUrlInput.value);
  form.querySelector('[type="submit"]').textContent='Save changes';
  cancel.hidden=false;
  form.scrollIntoView({behavior:'smooth',block:'start'});
 });
 cancel.onclick=()=>{
  form.reset();
  form.elements.namedItem('id').value='';
  imageUrlInput.value='';
  showImagePreview('');
  form.querySelector('[type="submit"]').textContent='Save post';
  cancel.hidden=true;
 };
 document.querySelectorAll('[data-delete-blog]').forEach(button=>button.onclick=async()=>{
  const post=d.items.find(item=>item.id===Number(button.dataset.deleteBlog));
  if(!post||!window.confirm(`Delete "${post.title}"?`))return;
  button.disabled=true;
  let deleteError;
  try{await api('/api/manage/blog/'+post.id,'DELETE',{})}
  catch(error){deleteError=error}
  try{await blogAdmin()}
  catch(error){toast(deleteError?`${deleteError.message}; refresh failed: ${error.message}`:error.message);button.disabled=false;return}
  if(deleteError)toast(deleteError.message);
  else toast('Blog post deleted');
 });
}
async function seoAdmin(){const d=await api('/api/manage/seo');const options=d.pages.map(item=>`<option value="${esc(item.page)}">${esc(item.url)}</option>`).join('');html(panel('Page SEO settings',`<form id="seoPageForm" class="form-grid"><label>Website page<select name="page">${options}</select></label><label>SEO title<input name="title" maxlength="200" required></label><label>Meta description<textarea name="description" maxlength="320" rows="3"></textarea></label><label>Canonical URL<input name="canonical" type="url" maxlength="500"></label><label>Search indexing<select name="robots"><option value="index,follow">Index and follow</option><option value="noindex,follow">Do not index, follow links</option><option value="index,nofollow">Index, do not follow links</option><option value="noindex,nofollow">Do not index or follow</option></select></label><label>Social sharing title<input name="og_title" maxlength="200"></label><label>Social sharing description<textarea name="og_description" maxlength="320" rows="3"></textarea></label><label>Social image URL<input name="og_image" maxlength="500" placeholder="https://... or /assets/..."></label><label class="seo-checkbox"><input name="include_sitemap" type="checkbox"> Include this page in sitemap</label><label>Sitemap update frequency<select name="changefreq"><option>weekly</option><option>monthly</option><option>yearly</option><option>daily</option><option>hourly</option><option>always</option><option>never</option></select></label><label>Sitemap priority<input name="priority" type="number" min="0" max="1" step="0.1" required></label><button class="primary full">Save SEO settings</button></form>`)+panel('robots.txt',`<p class="muted">Control crawler access. Keep the sitemap directive so search engines can discover indexed pages.</p><form id="seoRobotsForm"><label>Robots directives<textarea name="content" rows="8" maxlength="4000" required>${esc(d.robots_txt)}</textarea></label><button class="primary">Save robots.txt</button></form>`)+panel('Sitemap',`<p>The sitemap is generated from pages marked indexable and included above. <a class="action" href="/sitemap.xml" target="_blank" rel="noopener noreferrer">View current sitemap</a></p>`));const form=$('#seoPageForm'),pageSelect=form.elements.namedItem('page');const loadPage=()=>{const item=d.pages.find(entry=>entry.page===pageSelect.value);if(!item)return;for(const key of ['title','description','canonical','robots','og_title','og_description','og_image','changefreq','priority'])form.elements.namedItem(key).value=item[key]??'';form.elements.namedItem('include_sitemap').checked=Boolean(item.include_sitemap)};pageSelect.onchange=loadPage;loadPage();form.onsubmit=async event=>{event.preventDefault();const data=formData(form);data.include_sitemap=String(form.elements.namedItem('include_sitemap').checked?1:0);try{await api('/api/manage/seo/page','POST',data);toast('SEO settings saved');seoAdmin()}catch(error){toast(error.message)}};$('#seoRobotsForm').onsubmit=async event=>{event.preventDefault();try{await api('/api/manage/seo/robots','POST',formData(event.currentTarget));toast('robots.txt saved')}catch(error){toast(error.message)}}}
async function batches(){
 const [d,c]=await Promise.all([api('/api/manage/batches'),api('/api/manage/courses')]);
 if(!Array.isArray(c.items))throw Error('Could not load courses. Refresh and try again.');
 const courses=c.items;
 const createBatchForm=courses.length
  ?`<form id="batchForm" class="form-grid"><label>Course<select name="course_id" required><option value="" disabled selected>Select a course</option>${courses.map(course=>`<option value="${course.id}">${esc(course.title)}</option>`).join('')}</select></label><label>Batch name<input name="name" required maxlength="140"></label><label>Start date<input name="starts_on" type="date" required></label><label>Mode<select name="mode" required><option>Hybrid</option><option>On-site</option><option>Online</option></select></label><label>Schedule<input name="schedule" maxlength="120" placeholder="e.g. Sat–Sun, 10:00 AM"></label><label>Seats<input name="seats" type="number" min="1" max="500" value="20" required></label><button class="primary full">Create batch</button></form>`
  :`<div class="lesson" role="status"><p>No courses are available for batching yet. Add a course first in Course Management.</p><button class="secondary" id="batchCourseManagement" type="button">Open Course Management</button></div>`;
 html(panel('Create batch',createBatchForm)+panel('Scheduled batches',table(d.items,[['name','Batch'],['course','Course'],['starts_on','Start'],['mode','Mode'],['schedule','Schedule'],['seats','Seats']])));
 if(!courses.length){
  $('#batchCourseManagement').onclick=()=>show('courseAdmin');
  return;
 }
 handleForm('batchForm','/api/manage/batch',()=>show('batches'));
}
async function announcements(){html(panel('Publish announcement',`<form id="announcementForm"><label>Title<input name="title" required></label><label>Message<textarea name="body" required></textarea></label><label>Audience<select name="audience"><option value="all">Everyone</option><option value="student">Students</option><option value="instructor">Instructors</option><option value="hr">HR</option></select></label><button class="primary">Publish</button></form>`));handleForm('announcementForm','/api/manage/announcement',()=>show('announcements'))}
async function jobs(){const d=await api('/api/manage/jobs');html(panel('Post job vacancy',form('jobForm',[['title','Job title'],['department','Department'],['location','Location'],['type','Employment type'],['description','Job description','textarea',false]]))+panel('Job openings',table(d.items,[['id','ID'],['title','Title'],['department','Department'],['location','Location'],['status','Status']])));handleForm('jobForm','/api/manage/job',()=>show('jobs'))}
async function applications(){const d=await api('/api/manage/applications');html(panel('Candidate pipeline',table(d.items,[['name','Candidate'],['email','Email'],['job','Job'],['resume_url','Resume link'],['created_at','Applied']],r=>statusActions(r,'applications',['applied','screening','interview','offered','rejected']))));bindStatuses()}
async function employees(){
 const d=await api('/api/manage/employees');
 const missing=d.items.filter(employee=>employee.login_status==='missing');
 const rows=d.items.map(employee=>({
  ...employee,
  login:employee.login_status==='enabled'?'Enabled':employee.login_status==='disabled'?'Disabled':employee.login_status==='missing'?'Not configured':'Email in use'
 }));
 const loginForm=missing.length?panel('Create login for existing employee',`<form id="employeeLoginForm" class="form-grid"><label>Employee<select name="employee_id" required>${missing.map(employee=>`<option value="${employee.id}">${esc(employee.employee_code)} · ${esc(employee.name)} — ${esc(employee.email)}</option>`).join('')}</select></label><label>Initial password (12+ characters)<input name="password" type="password" minlength="12" autocomplete="new-password" required></label><button class="primary full">Create employee login</button></form>`):'';
 const addEmployeeForm=`${form('employeeForm',[['name','Full name'],['email','Email','email'],['department','Department'],['designation','Designation'],['joined_at','Joining date','date'],['password','Initial password (12+ characters)','password']])}<p class="muted">An employee ID is assigned automatically. Share the formatted employee ID and initial password with the employee after saving.</p>`;
 const directory=panel('Employee directory',table(rows,[['employee_code','Employee ID'],['name','Name'],['email','Email'],['department','Department'],['designation','Designation'],['login','Login'],['status','Status']],employee=>`<div class="btnline"><button class="action" type="button" data-edit-employee="${employee.id}">Edit details</button>${employee.login_status==='enabled'||employee.login_status==='disabled'?`<button class="secondary" type="button" data-toggle-employee-login="${employee.id}" data-active="${employee.login_status==='enabled'}">${employee.login_status==='enabled'?'Deactivate login':'Activate login'}</button>`:''}${employee.login_status==='enabled'||employee.login_status==='disabled'?`<button class="secondary" type="button" data-reset-employee-password="${employee.id}">Reset password</button>`:''}</div>`));
 const editPanel=panel('Edit employee details',`<form id="employeeEditForm" class="form-grid" hidden><input type="hidden" name="employee_id"><label>Full name<input name="name" maxlength="100" required></label><label>Email<input name="email" type="email" maxlength="254" required autocomplete="email"></label><label>Department<input name="department" maxlength="120" required></label><label>Designation<input name="designation" maxlength="120" required></label><label>Joining date<input name="joined_at" type="date" required></label><button class="primary">Save employee details</button><button class="secondary" type="button" data-cancel-employee-edit>Cancel</button></form><p class="muted" id="employeeEditHint">Choose Edit details for an employee to update their profile.</p>`);
 const passwordPanel=panel('Reset employee password',`<form id="employeePasswordForm" class="form-grid" hidden><input type="hidden" name="employee_id"><p class="muted full" id="employeePasswordHint"></p><label>New password (12+ characters)<input name="password" type="password" minlength="12" maxlength="256" autocomplete="new-password" required></label><button class="primary">Set new password</button><button class="secondary" type="button" data-cancel-password-reset>Cancel</button></form>`);
 html(panel('Add employee',addEmployeeForm)+loginForm+directory+editPanel+passwordPanel);
 const employeeForm=$('#employeeForm');
 employeeForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=employeeForm.querySelector('button[type="submit"],button:not([type])');
  submit.disabled=true;
  try{
   const result=await api('/api/manage/employee','POST',formData(employeeForm));
   employeeForm.reset();
   toast(`Employee added. Login ID: ${result.employee_code}`);
   await show('employees');
  }catch(error){toast(error.message)}
  finally{submit.disabled=false}
 });
 handleForm('employeeLoginForm','/api/manage/employee-account',()=>show('employees'));
 const editForm=$('#employeeEditForm'),passwordForm=$('#employeePasswordForm');
 $('#content').onclick=async event=>{
  const editButton=event.target.closest('[data-edit-employee]');
  const toggleButton=event.target.closest('[data-toggle-employee-login]');
  const resetButton=event.target.closest('[data-reset-employee-password]');
  if(event.target.closest('[data-cancel-employee-edit]')){editForm.hidden=true;$('#employeeEditHint').hidden=false;return}
  if(event.target.closest('[data-cancel-password-reset]')){passwordForm.hidden=true;return}
  if(editButton){
   const employee=d.items.find(item=>Number(item.id)===Number(editButton.dataset.editEmployee));
   if(!employee)return;
   for(const key of ['employee_id','name','email','department','designation','joined_at']){
    editForm.elements.namedItem(key).value=key==='employee_id'?employee.id:employee[key]||'';
   }
   editForm.hidden=false;$('#employeeEditHint').hidden=true;editForm.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(resetButton){
   const employee=d.items.find(item=>Number(item.id)===Number(resetButton.dataset.resetEmployeePassword));
   if(!employee)return;
   passwordForm.elements.namedItem('employee_id').value=employee.id;
   $('#employeePasswordHint').textContent=`Set a new password for ${employee.employee_code} · ${employee.name}. The current password cannot be viewed.`;
   passwordForm.hidden=false;passwordForm.elements.namedItem('password').value='';
   passwordForm.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(toggleButton){
   toggleButton.disabled=true;
   try{
    const active=toggleButton.dataset.active!=='true';
    await api('/api/manage/employee-login','POST',{employee_id:toggleButton.dataset.toggleEmployee,active});
    toast(`Employee login ${active?'activated':'deactivated'}`);
    await employees();
   }catch(error){toast(error.message);toggleButton.disabled=false}
  }
 };
 editForm.onsubmit=async event=>{
  event.preventDefault();
  const button=editForm.querySelector('button[type="submit"],button:not([type])');
  button.disabled=true;
  try{
   await api('/api/manage/employee-update','POST',formData(editForm));
   toast('Employee details updated');await employees();
  }catch(error){toast(error.message);button.disabled=false}
 };
 passwordForm.onsubmit=async event=>{
  event.preventDefault();
  const button=passwordForm.querySelector('button[type="submit"],button:not([type])');
  button.disabled=true;
  try{
   await api('/api/manage/employee-password','POST',formData(passwordForm));
   toast('Employee password reset');await employees();
  }catch(error){toast(error.message);button.disabled=false}
 };
}
function taskDaysUntil(task){const today=Date.parse(`${new Date().toISOString().slice(0,10)}T00:00:00.000Z`);return Math.round((Date.parse(`${task.due_date}T00:00:00.000Z`)-today)/86400000)}
function taskDueLabel(task){if(task.status==='completed')return'Completed';const days=taskDaysUntil(task);return days<0?`Overdue by ${Math.abs(days)} day${Math.abs(days)===1?'':'s'}`:days===0?'Due today':days<=3?`Due in ${days} day${days===1?'':'s'}`:`Due ${task.due_date}`}
function taskReminderPanel(items){const active=items.filter(task=>task.status!=='completed'),overdue=active.filter(task=>taskDaysUntil(task)<0),dueSoon=active.filter(task=>taskDaysUntil(task)>=0&&taskDaysUntil(task)<=3),pending=active.filter(task=>task.status==='pending'),alerts=active.filter(task=>taskDaysUntil(task)<=3).sort((a,b)=>a.due_date.localeCompare(b.due_date));return panel('Due-date reminders',`<div class="stats"><div class="stat"><small>Overdue</small><b>${overdue.length}</b></div><div class="stat"><small>Due within 3 days</small><b>${dueSoon.length}</b></div><div class="stat"><small>Pending</small><b>${pending.length}</b></div></div>${alerts.map(task=>`<div class="lesson"><span class="tag">${esc(taskDueLabel(task))}</span><strong> ${esc(task.title)}</strong> · ${esc(task.due_date)}${task.employee?` · ${esc(task.employee)}`:''}</div>`).join('')||'<p class="muted">No overdue or upcoming deadlines.</p>'}`)}
async function taskManagement(){const [d,employeesData]=await Promise.all([api('/api/manage/tasks'),api('/api/manage/employees')]),employees=employeesData.items.filter(employee=>employee.status==='active'&&employee.login_status==='enabled'),taskForm=employees.length?`<form id="taskForm" class="form-grid"><label>Assign to<select name="employee_id" required>${employees.map(employee=>`<option value="${employee.id}">${esc(employee.name)} — ${esc(employee.email)}</option>`).join('')}</select></label><label>Task title<input name="title" maxlength="180" required></label><label class="full">Description<textarea name="description" maxlength="2000"></textarea></label><label>Deadline<input name="due_date" type="date" required></label><label>Priority<select name="priority" required><option value="medium" selected>Medium</option><option value="high">High</option><option value="low">Low</option></select></label><button class="primary full">Assign task</button></form>`:'<p class="muted">Create an employee login before assigning tasks.</p>',rows=d.items.map(task=>({...task,due_reminder:taskDueLabel(task),progress_label:`${task.progress}%`}));html(taskReminderPanel(d.items)+panel('Assign a task',taskForm)+panel('Task monitoring',table(rows,[['title','Task'],['employee','Employee'],['due_date','Deadline'],['priority','Priority'],['due_reminder','Reminder'],['progress_label','Progress'],['status','Status']],task=>statusActions(task,'tasks',['pending','in_progress','completed']))));handleForm('taskForm','/api/manage/task',()=>show('tasks'));bindStatuses()}
async function employeeTasks(){const d=await api('/api/my/tasks'),rows=d.items.map(task=>({...task,due_reminder:taskDueLabel(task),progress_label:`${task.progress}%`}));html(`<div class="welcome"><h2>My tasks</h2><p>Update your progress and keep track of deadlines.</p></div>${taskReminderPanel(d.items)}${panel('Assigned tasks',table(rows,[['title','Task'],['description','Details'],['due_date','Deadline'],['priority','Priority'],['due_reminder','Reminder'],['progress_label','Progress']],task=>`<form class="employee-task-update" data-task-id="${task.id}"><label>Status<select name="status"><option value="pending" ${task.status==='pending'?'selected':''}>Pending</option><option value="in_progress" ${task.status==='in_progress'?'selected':''}>In progress</option><option value="completed" ${task.status==='completed'?'selected':''}>Completed</option></select></label><label>Progress (%)<input type="number" name="progress" min="0" max="100" value="${task.progress}" required></label><button class="action">Save progress</button></form>`))}`);document.querySelectorAll('.employee-task-update').forEach(form=>form.onsubmit=async event=>{event.preventDefault();try{await api('/api/my/task','POST',{id:form.dataset.taskId,...formData(form)});toast('Task progress updated');employeeTasks()}catch(error){toast(error.message)}})}
async function tasks(){return me.role==='employee'?employeeTasks():taskManagement()}
async function leave(){
 const isManager=me.role==='hr';
 const [requests,employeesData]=await Promise.all([
  api('/api/manage/leave_requests'),
  isManager?api('/api/manage/employees'):Promise.resolve({items:[]})
 ]);
 const createRequest=isManager
  ?panel('Create leave request',`<form id="leaveForm"><label>Employee<select name="employee_id" required>${employeesData.items.map(employee=>`<option value="${employee.id}">${esc(employee.name)}</option>`).join('')}</select></label><label>From<input type="date" name="from_date" required></label><label>To<input type="date" name="to_date" required></label><label>Reason<textarea name="reason" maxlength="500" required></textarea></label><button class="primary">Submit</button></form>`)
  :'';
 const requestActions=request=>{
  let actions='';
  if(isManager){
   if(request.status==='pending')actions=`<button class="secondary" type="button" data-leave-action="forwarded" data-leave-id="${request.id}">Forward to Admin</button>`;
   else if(request.status==='forwarded')actions='<span class="muted">Awaiting admin decision</span>';
   return actions;
  }
  if(request.status==='forwarded')actions=`<button class="action" type="button" data-leave-action="approved" data-leave-id="${request.id}">Approve</button><button class="secondary" type="button" data-leave-action="rejected" data-leave-id="${request.id}">Reject</button>`;
  else if(request.status==='pending')actions='<span class="muted">Awaiting manager review</span>';
  if(me.role==='admin')return `<div class="btnline">${actions}<button class="secondary" type="button" data-leave-delete="${request.id}">Delete request</button></div>`;
  return actions;
 };
 html(createRequest+panel('Leave requests',table(requests.items,[['employee','Employee'],['from_date','From'],['to_date','To'],['reason','Reason'],['status','Status']],requestActions)));
 if(isManager)handleForm('leaveForm','/api/manage/leave',()=>show('leave'));
 $('#content').onclick=async event=>{
  const deleteButton=event.target.closest('[data-leave-delete]');
  if(deleteButton){
   if(!window.confirm('Delete this leave request?'))return;
   deleteButton.disabled=true;
   try{
    await api('/api/manage/update','POST',{
     table:'leave_requests',id:deleteButton.dataset.leaveDelete,action:'delete'
    });
    toast('Leave request deleted');
    await leave();
   }catch(error){toast(error.message);deleteButton.disabled=false}
   return;
  }
  const button=event.target.closest('[data-leave-action]');
  if(!button)return;
  button.disabled=true;
  try{
   await api('/api/manage/update','POST',{
    table:'leave_requests',id:button.dataset.leaveId,status:button.dataset.leaveAction
   });
   toast(button.dataset.leaveAction==='forwarded'?'Leave request forwarded to Admin':'Leave request decision saved');
   await leave();
  }catch(error){toast(error.message);button.disabled=false}
 };
}
async function submissions(){const d=await api('/api/manage/submissions');html(panel('Student assignments',table(d.items,[['student','Student'],['course','Course'],['assignment','Assignment'],['content','Submission'],['grade','Grade']],r=>`<form class="grade" data-id="${r.id}"><input type="number" name="grade" min="0" max="100" value="${r.grade??''}" required placeholder="0–100"><input name="feedback" value="${esc(r.feedback)}" placeholder="Feedback"><button class="action">Grade</button></form>`)));document.querySelectorAll('.grade').forEach(f=>f.onsubmit=async e=>{e.preventDefault();try{await api('/api/manage/grade','POST',{id:f.dataset.id,...formData(f)});toast('Grade saved')}catch(e){toast(e.message)}})}
async function lessonsAdmin(){
 const [d,folderData]=await Promise.all([api('/api/manage/courses'),api('/api/manage/course-drive-folders')]);
 const folders=new Map(folderData.items.map(item=>[Number(item.course_id),item]));
 const courses=d.items.filter(course=>course.id!=null).map(course=>({id:course.id,title:String(course.title||course.name||course.slug||'').trim()})).filter(course=>course.title);
 const courseOptions=courses.length?courses.map(course=>`<option value="${esc(course.id)}">${esc(course.title)}</option>`).join(''):'<option value="" selected disabled>No courses found. Add one in Course Management.</option>';
 html(panel('Create lesson and add class recording',`<p class="muted">Videos must already be in the registered course folder in the admin-owned Google Drive.</p><form id="lessonForm"><label>Course<select name="course_id" id="lessonCourse" required>${courseOptions}</select></label><label>Lesson title<input name="title" maxlength="180" required></label><label>Lesson content<textarea name="content" maxlength="12000" required></textarea></label><input type="hidden" name="drive_file_id"><button class="secondary" id="chooseLessonVideo" type="button">Choose Drive video</button><span id="selectedLessonVideo" class="muted">No video selected</span><label>Order<input name="sort_order" type="number" value="5" min="1"></label><button class="primary">Publish lesson</button></form>`));
 const form=$('#lessonForm'),courseSelect=$('#lessonCourse'),pickerButton=$('#chooseLessonVideo');
 const updatePickerButton=()=>{pickerButton.disabled=!courseSelect.value||!folders.has(Number(courseSelect.value));form.elements.namedItem('drive_file_id').value='';$('#selectedLessonVideo').textContent=!courses.length?'Add a course in Course Management first':pickerButton.disabled?'Register a Drive folder for this course first':'No video selected'};
 courseSelect.onchange=updatePickerButton;
 updatePickerButton();
 pickerButton.onclick=async()=>{
  const folder=folders.get(Number(courseSelect.value));
  if(!folder)return;
  try{
   const item=await chooseDriveItem({folderId:folder.folder_id});
   if(!item)return;
   if(!String(item.mimeType||'').startsWith('video/'))throw Error('Choose a video file');
   form.elements.namedItem('drive_file_id').value=item.id;
   $('#selectedLessonVideo').textContent=item.name;
  }catch(error){toast(error.message)}
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  try{await api('/api/manage/lesson','POST',formData(form));toast('Lesson saved successfully');lessonsAdmin()}
  catch(error){toast(error.message)}
 };
}
async function tickets(){const d=await api('/api/tickets');html(panel('Open support request',form('ticketForm',[['subject','Subject'],['message','How can we help?','textarea']]))+panel('Support history',table(d.items,[['subject','Subject'],['message','Message'],['status','Status'],['reply','Reply'],['created_at','Created']],me.role==='admin'?r=>statusActions(r,'tickets',['open','resolved']):null)));handleForm('ticketForm','/api/tickets',()=>show('tickets'));bindStatuses()}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const data=formData(e.target);try{const d=await portalAuth.signIn(data.email,data.password,requiredRole);me=d.user;token=d.csrf;shell()}catch(error){toast(error.message)}};
$('#logout').onclick=async()=>{try{await api('/api/auth/logout','POST',{})}catch(error){toast(error.message)}try{await portalAuth.signOut()}catch(error){toast(error.message)}location.reload()};
$('#menu').onclick=()=>$('aside').classList.toggle('open');
(async()=>{try{const d=await api('/api/auth/me');if(!d.user)return;if(requiredRole&&d.user.role!==requiredRole){token=d.csrf;try{await api('/api/auth/logout','POST',{})}catch(error){token='';toast(`This is the ${workspaceNames[requiredRole]} panel. Sign out before continuing: ${error.message}`);return}token='';toast(`Your previous session was signed out. Sign in with your ${workspaceNames[requiredRole].toLowerCase()} account.`);return}me=d.user;token=d.csrf;shell()}catch(error){toast(error.message)}})();

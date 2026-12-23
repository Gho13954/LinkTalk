'use strict';
const $ = id => document.getElementById(id);
const paths = {
  former:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  notebook:'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6V3zM3 7h5m-5 5h5m-5 5h5m3-10h5m-5 4h3',
  textFile:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6',
  upload:'M12 16V3L7 8m5-5 5 5M4 16v5h16v-5',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  heading:'M5 4v16M19 4v16M5 12h14',
  bold:'M6 4h7a4 4 0 0 1 0 8H6zm0 8h8a4 4 0 0 1 0 8H6z',
  italic:'M10 4h9M5 20h9M14.5 4l-5 16',
  list:'M4 6h.4M4 12h.4M4 18h.4M9 6h12M9 12h12M9 18h12',
  quote:'M4 5v14M9 7h12M9 12h12M9 17h7',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 4v.1',
  chat:'M9 18H7a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5h-3l-5 4zM7.5 10.5h.2m4.2 0h.2m4.2 0h.2',
  contacts:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5V3zM2 8h4m-4 8h4m9-7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m-7 8a4.5 4 0 0 1 9 0',
  compose:'M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M10 11l9-9 3 3-9 9-4 1z',
  up:'m6 15 6-6 6 6', down:'m6 9 6 6 6-6',
  accounts:'M4 4h16v16H4zM4 8h16M9 20v-3a3 3 0 1 1 6 0v3M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  key:'M14 11a6 6 0 1 0-2-2L3 18v3h4v-3h3v-3h2zm3-5h.01',
  view:'M2 12q10-16 20 0-10 16-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  conceal:'M3 3l18 18M9 5q7-3 13 7l-3 4M6 7l-4 5q6 10 14 6M10 10a3 3 0 0 0 4 4',
  report:'M4 3v17h17M9 15v-4m5 4V5m5 10V8',
  sliders:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  return:'M10 4 3 11l7 7M4 11h10q7 0 7 8',
  collapse:'M3 5h18M11 12h10M3 19h18M6 9l-3 3 3 3',
  expand:'M3 5h18M3 12h10M3 19h18M18 9l3 3-3 3',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  newUser:'M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20a6 6 0 0 1 12 0m4-14v8m-4-4h8',
  edit:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4m-5 11h8',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  sort:'M7 20V4L3 8m14-4v16l4-4M7 4l4 4m6 12-4-4',
  previous:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7',
  save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8',
  moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3.5a4 4 0 0 1 0 7.5m1 3a5 5 0 0 1 5 5v2',
  bell:'M18 9a6 6 0 1 0-12 0c0 5-2 6-3 8h18c-1-2-3-3-3-8M10 20q2 3 4 0',
  logout:'M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m6-14 5 5-5 5m-7-5h12',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  add:'M5 12h14M12 5v14', x:'M6 6l12 12M18 6 6 18', back:'M4 12h16m-9-7-7 7 7 7',
  send:'M21 3 3 10l8 3 3 8 7-18Zm0 0L11 13', menu:'M3 6h18M3 12h18M3 18h18',
  smile:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 5 8 0M9 9h.1m5.9 0h.1',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z'
};
function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => {
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  if (el.title) el.setAttribute('aria-label',el.title);
});

const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const adminPage = !!$('management');
const section = adminPage?'Admin':'Chat';
const tokenKey='linktalk.'+section+'.token';
const noticeKey=tokenKey+'.notice';
const remembered=adminPage ? null : browserCredentials('Chat');
if (adminPage) browserCredentials('Admin').clear().catch(()=>{});
let token = sessionStorage.getItem(tokenKey), state, connected = false, setup = false, changingPassword=false;
sessionStorage.removeItem('token');
let toastTimer;
const user = id => state.profile?.id === id ? state.profile : state.users.find(u => u.id === id);
const key = name => 'linktalk.' + state.me + '.' + name;
const headers = () => ({Authorization:'Bearer '+token});
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true,3200);
}
async function showMessage(title, message, action) {
  const box=$('messageBox'), cancel=$('messageCancel'), accept=$('messageAccept');
  const closed=()=>new Promise(resolve=>box.addEventListener('close',resolve,{once:true}));
  while (box.open) await closed();
  const destructive=action==='删除';
  box.classList.toggle('destructive',destructive);
  $('messageIcon').innerHTML=icon(destructive?'trash':'info');
  $('messageTitle').textContent=title;
  $('messageBody').textContent=message;
  cancel.hidden=!action;
  cancel.autofocus=!!action;
  accept.autofocus=!action;
  accept.textContent=action || '确定';
  // Escape leaves returnValue unchanged, so never reuse a previous confirmation.
  box.returnValue='';
  box.showModal();
  await closed();
  return box.returnValue==='accept';
}
function signOut(reason) {
  if (!token) return;
  token = null;
  if (reason) sessionStorage.setItem(noticeKey,reason);
  sessionStorage.removeItem(tokenKey);
  location.replace(location.pathname);
}
async function api(path,body) {
  const response = await fetch('/api/'+path,body === undefined ? {headers:headers()} : {
    method:'POST',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  if (response.status === 413) throw Error('请求过大，请拆分内容');
  if (response.status === 429) throw Error('尝试次数过多，请稍后重试');
  const result = await response.json().catch(()=>null);
  if (response.status === 401) signOut(result?.message);
  if (!response.ok || result?.tag !== 1) throw Error(result?.message || '操作失败，请检查输入或服务状态');
  return result.data;
}

function passwordVisibility(input) {
  const wrapper=document.createElement('span');
  wrapper.className='passwordInput';
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='icon';
  input.before(wrapper);
  wrapper.append(input,toggle);
  function show(visible) {
    input.type=visible?'text':'password';
    toggle.title=visible?'隐藏密码':'显示密码';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-pressed',String(visible));
    toggle.innerHTML=icon(visible?'conceal':'view');
  }
  toggle.onclick=()=>show(input.type==='password');
  input.form.addEventListener('reset',()=>show(false));
  input.closest('dialog')?.addEventListener('close',()=>show(false));
  show(false);
}
document.querySelectorAll('input[type=password]').forEach(passwordVisibility);

async function showLogin() {
  const info = await api('Account/SetupStatus');
  const fields=$('login').elements;
  setup = info.required && adminPage;
  const notices=[sessionStorage.getItem(noticeKey)];
  sessionStorage.removeItem(noticeKey);
  if (info.required) {
    if (!adminPage || !info.local) {
      notices.push('请先由管理员在服务器本机初始化');
      $('enter').disabled = true;
    } else {
      $('loginTitle').textContent = '创建管理员';
      fields.account.value='admin';
      fields.password.placeholder='至少 6 位';
      fields.password.autocomplete='new-password';
      fields.password.minLength=6;
      $('enter').textContent='创建并登录';
    }
  } else if (adminPage) {
    $('loginTitle').textContent='管理后台';
  } else {
    try {
      const saved=await remembered.load();
      if (saved) {
        fields.account.value=saved.account;
        fields.password.value=saved.password;
        $('remember').checked=true;
      }
    } catch { notices.push('无法读取保存的密码，请重新输入'); }
  }
  if (remembered && !remembered.available) {
    $('remember').disabled=true;
    $('rememberLabel').title='请允许浏览器存储本站数据';
  }
  $('auth').hidden=false;
  for (const message of notices) if (message) await showMessage('登录提示',message);
}
if (remembered) $('remember').onchange=async e=>{
  if (e.target.checked) return;
  try { await remembered.clear(); }
  catch { await showMessage('登录提示','无法移除保存的密码，请清除本站数据'); }
};
$('login').onsubmit = async e => {
  e.preventDefault();
  if ($('enter').disabled) return;
  const fields=e.target.elements;
  const data={account:fields.account.value.trim(),password:fields.password.value,admin:adminPage};
  $('enter').disabled=true;
  try {
    if (setup) { await api('Account/Setup',data); setup=false; }
    const login=await api('Account/Login',data);
    if (remembered && $('remember').checked) {
      try { await remembered.save(data.account,data.password); }
      catch { sessionStorage.setItem(tokenKey+'.warning','此浏览器无法保存密码'); }
    }
    sessionStorage.setItem(tokenKey,login.token);
    location.reload();
  } catch (err) {
    $('enter').disabled=false;
    await showMessage(setup?'创建失败':'登录失败',err.message);
    fields.password.focus();
    fields.password.select();
  }
};
$('logout').onclick = async () => {
  $('profileMenu').hidePopover?.();
  if (!adminPage && !await notebook.canLeave()) return;
  try { await api('Account/Logout',{}); signOut(); } catch(err) { toast(err.message); }
};

function showPasswordForm(member) {
  $('profileMenu').hidePopover?.();
  const form=$('passwordForm');
  form.reset();
  const target=member||user(state.me);
  form.dataset.member=member?String(member.id):'';
  form.elements.account.value=target.account;
  $('passwordTitle').textContent=member?'重置密码 · '+target.account:'修改密码';
  $('currentField').hidden=form.elements.currentPassword.disabled=!!member;
  form.elements.currentPassword.required=!member;
  $('passwordBox').showModal();
  (member?form.elements.newPassword:form.elements.currentPassword).focus();
}
$('changePassword').onclick=async()=>{
  if (!adminPage && !await notebook.canLeave()) return;
  showPasswordForm();
};
$('closePassword').onclick=()=>$('passwordBox').close();
$('passwordBox').onclose=()=>$('passwordForm').reset();
$('passwordForm').onsubmit=async e=>{
  e.preventDefault();
  const f=e.target.elements;
  if (f.newPassword.value!==f.confirmPassword.value) {
    await showMessage('密码提示','两次输入的密码不一致');
    f.confirmPassword.focus();
    f.confirmPassword.select();
    return;
  }
  const submit=e.target.querySelector('.primary');
  submit.disabled=true;
  const memberId=Number(e.target.dataset.member);
  changingPassword=!memberId;
  try {
    if (memberId) {
      await api('Admin/ResetPassword',{id:memberId,newPassword:f.newPassword.value});
      $('passwordBox').close();
      toast('密码已重置');
      await refresh();
      return;
    }
    await api((adminPage?'Admin':'Account')+'/ChangePassword',{currentPassword:f.currentPassword.value,newPassword:f.newPassword.value});
    if (remembered) await remembered.clear().catch(()=>{});
    signOut('密码已修改，请重新登录。');
  } catch(err) {
    await showMessage('保存失败',err.message);
  } finally {
    changingPassword=false;
    submit.disabled=false;
  }
};

function permission() {
  if (!('Notification' in window)) return 'unsupported';
  // Consult the browser each time, including site permissions managed by Edge.
  if (!window.isSecureContext && Notification.permission!=='granted') return 'unsupported';
  return Notification.permission;
}
const visibleNotices=new Map();
function notify(m,id) {
  const display = () => {
    if (!user(m.from) || !token) return;
    if (m.id<=Number(localStorage[key('notified'+id)]||0)) return;
    const title = (id?'':'广播 · ')+user(m.from).name;
    const body=id?'发来一条私信':'发来一条新消息';
    localStorage[key('notified'+id)]=m.id;
    const fallback=()=>{
      if (token && user(m.from)) pageNotice(title,body,id,m.from);
    };
    if (permission()!=='granted') return fallback();
    let notification;
    try {
      notification=new Notification(title,{icon:document.querySelector('link[rel=icon]').href,body,tag:key('message'+m.id)});
    } catch { return fallback(); }
    visibleNotices.set(notification,m.from);
    notification.onclose=()=>visibleNotices.delete(notification);
    notification.onerror=()=>{
      visibleNotices.delete(notification);
      fallback();
    };
    notification.onclick = () => {
      window.focus();
      openPeer(id);
      notification.close();
    };
  };
  try {
    if (navigator.locks) navigator.locks.request(key('notify'),display).catch(()=>{});
    else display();
  } catch { /* Desktop notifications can be blocked by OS policy. */ }
}

let revision = 0;
async function clearRemovedAccount() {
  const account=user(state.me)?.account;
  for (const notice of visibleNotices.keys()) notice.close();
  for (const name of Object.keys(localStorage)) if (name.startsWith(key(''))) localStorage.removeItem(name);
  try {
    const saved=await remembered?.load();
    if (saved && saved.account.toLowerCase()===account?.toLowerCase()) await remembered.clear();
  } finally { signOut('账号已删除，当前登录已退出。'); }
}
async function refresh() {
  const version = ++revision;
  const data = await api(section+'/State');
  if (version!==revision) return;
  const previous=state;
  state = data;
  if (user(state.me)?.admin!==adminPage) return signOut();
  if (!adminPage && previous) {
    const ids=new Set(state.users.map(u=>u.id));
    const removed=previous.users.filter(u=>!ids.has(u.id));
    if (removed.length) removePeers(removed.map(u=>u.id));
  }
  paint();
}
async function stream() {
  while (token) {
    const abort = new AbortController();
    let timer;
    const heartbeat = () => {
      clearTimeout(timer);
      timer = setTimeout(()=>abort.abort(),45000);
    };
    try {
      heartbeat();
      const response = await fetch('/api/'+section+'/Events',{headers:headers(),signal:abort.signal});
      if (response.status===401) return signOut((await response.json()).message);
      if (!response.ok) throw Error();
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer='',first=true;
      while (true) {
        const {value,done} = await reader.read();
        if (done) { if (!changingPassword && token) await refresh(); break; }
        heartbeat();
        buffer+=value;
        const lines=buffer.split('\n');
        buffer=lines.pop();
        for (const line of lines) {
          const update=JSON.parse(line);
          if (update.kind==='removed') return clearRemovedAccount();
          if (update.kind==='ping') continue;
          if (update.kind==='report') { if (adminPage) reportChanged(); continue; }
          if (update.kind==='message') { if (!adminPage) receive(update.message); continue; }
          connected=true;
          const oldLimit=state.historyLimit;
          await refresh();
          await syncPage(first,update.kind,oldLimit);
          first=false;
        }
      }
    } catch(err) { console.warn('实时连接中断',err); }
    finally { clearTimeout(timer); abort.abort(); connected=false; header(); }
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
}
async function init() {
  if (!token) return showLogin();
  await refresh();
  if (!token) return;
  const warning=sessionStorage.getItem(tokenKey+'.warning');
  if (warning) { toast(warning); sessionStorage.removeItem(tokenKey+'.warning'); }
  $('shell').hidden=false;
  await initPage();
  stream();
}
window.addEventListener('DOMContentLoaded',()=>init().catch(err=>{
  toast(err.message+'，正在重试');
  setTimeout(()=>location.reload(),4000);
}));

// Match the radial reveal and icon motion in AirLingo.
const page = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let dark = localStorage.theme === 'dark';
let transition;
function applyTheme() {
  page.classList.toggle('dark',dark);
  document.querySelectorAll('.theme').forEach(button => {
    button.title = dark ? '日间' : '夜间';
    button.setAttribute('aria-label',button.title);
    if (button.querySelector('span')) button.querySelector('span').textContent=button.title;
  });
}
async function changeTheme(event) {
  const {left,top,width,height} = event.currentTarget.getBoundingClientRect();
  const x = left+width/2, y = top+height/2;
  const r = Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+2;
  dark = !dark;
  localStorage.theme = dark?'dark':'light';
  transition?.skipTransition();
  if (!document.startViewTransition || reducedMotion.matches) return applyTheme();
  const current = transition = document.startViewTransition(applyTheme);
  try {
    await current.ready;
    if (current!==transition) return;
    const circle = radius => 'circle('+radius+'px at '+x+'px '+y+'px)';
    page.animate({clipPath:[circle(0),circle(r)]},{
      duration:480, easing:'cubic-bezier(.333333,0,.666667,1)',
      pseudoElement:'::view-transition-new(root)'
    });
    await current.finished;
  } catch {
    current.skipTransition();
    if (current===transition) applyTheme();
  } finally {
    if (transition===current) transition=undefined;
  }
}
applyTheme();
document.querySelectorAll('.theme').forEach(button=>{
  button.innerHTML = icon('moon')+icon('sun');
  if (button.closest('#rail')) button.insertAdjacentHTML('beforeend','<span>'+button.title+'</span>');
  button.onclick = changeTheme;
});
window.addEventListener('resize',()=>transition?.skipTransition());
window.addEventListener('pageshow', event=>{ if (event.persisted) location.reload(); });

// Older browsers without the native popover control.
if (!('showPopover' in HTMLElement.prototype)) {
  const menu=$('profileMenu');
  menu.hidden=true;
  $('profile').onclick=()=>menu.hidden=!menu.hidden;
  document.addEventListener('click',e=>{ if (!e.target.closest('#profile')) menu.hidden=true; });
  document.addEventListener('keydown',e=>{ if (e.key==='Escape') menu.hidden=true; });
}

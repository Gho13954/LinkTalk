'use strict';
let peer = 0, messages = [], switching = 0;
const drafts = new Map();
const pendingSends = new Map();
let contactsMode = false;
const inNotes = () => !$('noteEditor').hidden;
const displayName = u => u.name + (u.id===state.me?'（我）':'');
const senderName = id => user(id)?.name || '已删除用户';
const chat = id => state.chats.find(c => c.peer === id);
const day = value => new Date(value).toLocaleDateString('zh-CN');
const time = value => new Date(value).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
const shortDate = value => day(value)===day(Date.now()) ? time(value) : new Date(value).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
function avatar(id, dot = false) {
  if (!id) return '<span class="avatar world">'+icon('globe')+'</span>';
  const u = user(id);
  if (!u) return '<span class="avatar former">'+icon('former')+'</span>';
  return `<span class="avatar color${id%7}">${esc(Array.from(u.name)[0].toUpperCase())}${dot?(u.online?'<i></i>':'<i class="offline"></i>'):''}</span>`;
}
function row(id, roster=false) {
  const u = id && user(id), last = chat(id)?.last;
  const unread = last && last.from !== state.me && last.id > Number(localStorage[key('read'+id)] || 0);
  const intro = last ? (last.from === state.me?'我：':id?'':senderName(last.from)+'：') + last.text : '';
  const sub = roster ? '@'+u.account : (id && !u.enabled ? '不可用' : intro || (id ? (u.online?'在线':'离线') : '全体成员'));
  return `<button class="person ${!roster && peer === id?'active':''}" data-peer="${id}">
    ${avatar(id,true)}<span class="details"><b><span>${id?esc(u.name):'广播'}</span>${id===state.me?'<span class="meTag">我</span>':''}</b><small>${esc(sub)}</small></span>
    <span class="trailing">${last && !roster?shortDate(last.sentAt):''}${unread?'<i></i>':''}</span></button>`;
}
function renderNav() {
  $('global').innerHTML = row(0);
  const q = $('find').value.trim().toLowerCase();
  const peers = state.chats.filter(c=>c.peer && (contactsMode ? user(c.peer).enabled : c.last || c.peer===peer));
  $('global').hidden = inNotes() || contactsMode || !!q && !'广播'.includes(q);
  $('people').innerHTML = peers.filter(c => matches(user(c.peer),q))
    .sort((a,b)=>contactsMode ? Number(b.peer===state.me)-Number(a.peer===state.me) || user(a.peer).name.localeCompare(user(b.peer).name,'zh') : (b.last?.id||0)-(a.last?.id||0) || Number(user(b.peer).online)-Number(user(a.peer).online))
    .map(c=>row(c.peer,contactsMode)).join('') || (q && $('global').hidden?'<p class="nothing">无匹配结果</p>':contactsMode?'<p class="nothing">暂无其他成员</p>':'');
  const count = state.chats.filter(c=>c.last && c.last.from!==state.me && c.last.id>Number(localStorage[key('read'+c.peer)]||0)).length;
  document.title = (count?'('+count+') ':'')+'LinkTalk';
  $('chats').classList.toggle('hasUnread',count>0 && (inNotes() || contactsMode));
}
function matches(u,q) { return (displayName(u)+' '+u.account).toLowerCase().includes(q); }
function header() {
  if (!state) return;
  const u = user(peer);
  $('title').textContent = peer?displayName(u):'广播';
  const members = state.users.filter(u=>u.enabled);
  const online = members.filter(u=>u.online).length;
  $('status').textContent = !connected?'正在重连…': peer ?
    '@'+u.account+' · '+(!u.enabled?'不可用':u.online?'在线':'离线') : members.length+' 位成员 · '+online+' 人在线';
  $('status').classList.toggle('online', connected && (!peer || u.online));
  $('text').disabled = !!peer && !u.enabled;
  $('text').placeholder = $('text').disabled?'对方账号不可用':'输入消息…';
  updateInput();
}
function paint() {
  const me = user(state.me);
  $('profile').innerHTML = avatar(me.id,connected)+'<span>'+esc(me.name)+'</span>';
  $('profile').title = me.name+' · @'+me.account;
  header();
  renderNav();
}
function nearBottom() {
  const box = $('history');
  return box.scrollHeight - box.scrollTop - box.clientHeight < 90;
}
function bottom() {
  $('history').scrollTop = $('history').scrollHeight;
  $('latest').hidden = true;
  markRead();
}
function reading(id) {
  return !inNotes() && document.hasFocus() && !document.hidden && !$('notificationBox').open &&
    $('shade').hidden && id===peer && nearBottom();
}
function markRead() {
  if (!state || !reading(peer) || !messages.length) return;
  const id = messages.at(-1).id;
  if (id > Number(localStorage[key('read'+peer)]||0)) {
    localStorage[key('read'+peer)] = id;
    renderNav();
  }
}
function drawHistory(scroll=true) {
  const box = $('history');
  let previous = '';
  box.innerHTML = messages.map(m=>{
    const date = day(m.sentAt), mine = m.from===state.me;
    const divider = previous===date?'':`<div class="date">${date===day(Date.now())?'今天':date}</div>`;
    previous = date;
    const name = mine || peer ? '' : '<div class="meta">'+esc(senderName(m.from))+'</div>';
    return divider+`<article class="${mine?'mine':''}">${avatar(m.from)}
      <div class="message">${name}<div class="bubble">${esc(m.text)}</div></div>
      <time>${time(m.sentAt)}</time></article>`;
  }).join('') || `<div class="empty">${avatar(peer)}<h2>${peer===state.me?'发给自己':peer?'与 '+esc(user(peer).name)+' 的私聊':'广播'}</h2></div>`;
  if (!$('messageSearch').hidden && $('keyword').value) return searchMessages();
  if (scroll) bottom();
  else $('latest').hidden = nearBottom();
}
async function loadHistory(scroll=true) {
  const version = ++switching;
  const history = await api('Chat/History?peer='+peer);
  if (version !== switching) return;
  if (pendingSends.has(peer)) history.forEach(acknowledge);
  const newer = messages.filter(m=>m.id>(history.at(-1)?.id??0));
  messages = history.concat(newer).slice(-state.historyLimit);
  if (messages.length) chat(peer).last = messages.at(-1);
  drawHistory(scroll);
  renderNav();
}
async function openPeer(id) {
  if (!chat(id)) return;
  $('messageSearch').hidden=true;
  $('keyword').value='';
  closeSide();
  if (contactsMode || inNotes()) changeList('chats');
  $('notificationBox').close();
  drafts.set(peer,$('text').value);
  peer = id;
  messages = [];
  $('history').replaceChildren();
  $('text').value = drafts.get(id)||'';
  $('emojis').hidden = true;
  paint();
  try { await loadHistory(); if (innerWidth>740) $('text').focus(); }
  catch(err) { toast(err.message); }
}
function removePeers(ids) {
  for (const id of ids) {
    drafts.delete(id);
    pendingSends.delete(id);
    localStorage.removeItem(key('read'+id));
    localStorage.removeItem(key('notified'+id));
  }
  for (const [notification,from] of visibleNotices) if (ids.includes(from)) notification.close();
  if (peer && !ids.includes(peer)) return;
  hits=[];
  cursor=0;
  // Never carry the deleted conversation's draft over to the broadcast composer.
  if (peer) {
    peer=0;
    messages=[];
    $('text').value=drafts.get(0)||'';
    $('text').blur();
    $('messageSearch').hidden=true;
    $('keyword').value='';
    $('emojis').hidden=true;
    $('history').replaceChildren();
    loadHistory().catch(err=>toast(err.message));
  } else {
    drawHistory(nearBottom());
  }
}
function receive(m) {
  acknowledge(m);
  const id = m.to===0 ? 0 : m.from===state.me?m.to:m.from;
  if (!chat(id) || !user(m.from)) return;
  if (!chat(id).last || chat(id).last.id < m.id) chat(id).last = m;
  if (id===peer && !messages.some(x=>x.id===m.id)) {
    const scroll = nearBottom() || m.from===state.me;
    messages = [...messages,m].sort((a,b)=>a.id-b.id).slice(-state.historyLimit);
    drawHistory(scroll);
  }
  renderNav();
  if (m.from!==state.me) notify(m,id);
}
// The live stream can confirm delivery before the HTTP request finishes.
function acknowledge(m) {
  if (m.from!==state.me || !m.requestId || pendingSends.get(m.to)?.requestId!==m.requestId) return;
  pendingSends.delete(m.to);
  if (m.to===peer) updateInput();
}
function updateInput() {
  const value = $('text').value;
  const pending=pendingSends.get(peer);
  $('length').textContent = value.length>1800 ? value.length+' / 2000' : '';
  $('send').disabled = !!pending || !value.trim() || $('text').disabled;
  $('delivery').hidden=!pending;
  $('deliveryStatus').textContent=!pending?'':pending.failed?'未确认 · '+pending.text:'发送中…';
  $('deliveryStatus').title=pending?.failed?pending.text:'';
  $('retrySend').hidden=$('dismissSend').hidden=!pending?.failed;
}
$('text').oninput = updateInput;
$('text').onkeydown = e => {
  if (e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229) {
    e.preventDefault();
    if (!e.repeat && !$('send').disabled) $('composer').requestSubmit();
  }
};
function sendId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Plain HTTP on the LAN has getRandomValues but no randomUUID.
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
async function deliver(pending) {
  const {to,text,requestId}=pending;
  pending.failed=false;
  pendingSends.set(to,pending);
  updateInput();
  try {
    const message=await api('Chat/Send',{to,text,requestId});
    if (pendingSends.get(to)===pending) receive(message);
  } catch(err) {
    if (pendingSends.get(to)!==pending) return;
    pending.failed=true;
    if (peer===to) {
      updateInput();
      toast(err.message);
    }
  }
}
$('retrySend').onclick=()=>{
  const pending=pendingSends.get(peer);
  if (pending?.failed) deliver(pending);
};
$('dismissSend').onclick=()=>{
  if (!pendingSends.get(peer)?.failed) return;
  pendingSends.delete(peer);
  updateInput();
};
$('composer').onsubmit = e => {
  e.preventDefault();
  const input=$('text');
  if (input.disabled || pendingSends.has(peer) || !input.value.trim()) return;
  const pending={to:peer,text:input.value,requestId:sendId()};
  drafts.delete(peer);
  input.value='';
  input.focus();
  deliver(pending);
};
const emojiGroups = {
  常用:'👍 👌 🙏 😊 😂 😅 🤝 👏 ✅ 🎉 💪 ❤️ ☕️ 👀 💡 🚀 👋 🫡 🙌 💯 📌 🔥 ✨ 🌹',
  表情:'😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫣 🤭 🤫 🤥 😶 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🤒 🤕 😷 🤧 🤑 🤠 😈 👻 👽 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾',
  手势:'👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 👀 👂 🫶 🫡 👷 🧑‍💻 🧑‍🔧 🙋 🙇 🤦 🤷 🏃 🧘',
  动物:'🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐒 🐔 🐧 🐦 🐤 🐣 🐥 🦆 🦉 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢 🐍 🐙 🐠 🐬 🐳 🦈 🐘 🐿️ 🦔 🐾 🐉',
  食物:'🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥝 🥑 🍅 🌽 🥕 🍄 🍞 🥐 🥨 🧀 🍳 🥞 🍗 🍔 🍟 🍕 🥪 🌮 🍜 🍲 🍚 🍣 🍱 🥟 🍤 🥮 🍦 🍰 🎂 🍩 🍪 🍫 🍬 🍿 🌰 ☕️ 🍵 🧋 🧃 🥛 🥤 🍻 🥂',
  符号:'❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💕 💞 💔 💖 💯 💢 💥 💫 💦 💨 💬 💭 💤 ✅ ☑️ ✔️ ❌ ⭕ ❗ ❓ ⚠️ ⛔ 🆗 🆕 🔴 🟠 🟡 🟢 🔵 🟣 ⬆️ ⬇️ ⬅️ ➡️ 🔄 ⏰ ⏳ ⌛ 📣 🔔 📌 📎 📝 📅 📊 💻 📱 ⚙️ 🔧 🔑 🔒 💡 🔥 ⭐ ✨ ⚡ ☀️ 🌙 ☁️ 🌧️ ❄️ 🌈 🌹 🌻 🌱 🍀 🎁 🎈 🎉 🎊 🏆 🥇 🚀 ✈️ 🚗 🏠'
};
const allEmoji = new Set(Object.values(emojiGroups).join(' ').split(' '));
function recentEmoji() {
  try { return JSON.parse(localStorage[key('emoji')]).filter(item=>allEmoji.has(item)); }
  catch { return []; }
}
function showEmojiGroup(name) {
  const defaults = emojiGroups[name].split(' ');
  const list = name==='常用'?[...new Set([...recentEmoji(),...defaults])].slice(0,32):defaults;
  for (const tab of $('emojiTabs').children) tab.classList.toggle('selected',tab.textContent===name);
  const grid=$('emojiGrid');
  grid.replaceChildren(...list.map(item=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=item;
    return button;
  }));
  grid.scrollTop=0;
}
$('emojiTabs').innerHTML=Object.keys(emojiGroups).map(name=>'<button type="button">'+name+'</button>').join('');
$('emojiTabs').onclick=e=>{if(e.target.tagName==='BUTTON') showEmojiGroup(e.target.textContent);};
$('smile').onclick=()=>{
  $('emojis').hidden=!$('emojis').hidden;
  if (!$('emojis').hidden) showEmojiGroup('常用');
};
$('emojiGrid').onclick=e=>{
  if (e.target.tagName!=='BUTTON') return;
  const item=e.target.textContent, t=$('text');
  if (t.disabled || t.value.length-t.selectionEnd+t.selectionStart+item.length>t.maxLength) return;
  t.setRangeText(item,t.selectionStart,t.selectionEnd,'end');
  t.focus();
  updateInput();
  $('emojis').hidden=true;
  localStorage[key('emoji')]=JSON.stringify([...new Set([item,...recentEmoji()])].slice(0,16));
};
document.addEventListener('keydown',e=>{if(e.key==='Escape') $('emojis').hidden=true;});
$('find').oninput = () => inNotes() ? notebook.render() : renderNav();
$('history').onscroll = () => { $('latest').hidden = nearBottom(); markRead(); };
$('latest').onclick = bottom;
window.addEventListener('focus',markRead);
document.addEventListener('visibilitychange',markRead);
$('notificationBox').addEventListener('close',markRead);
window.addEventListener('storage',()=>{ if (state) renderNav(); });
function closeSide() { $('shell').classList.remove('expanded'); $('shade').hidden = true; }
$('menu').onclick = () => { $('shell').classList.add('expanded'); $('shade').hidden = false; };
$('closeSide').onclick = $('shade').onclick = ()=>{closeSide();markRead();};
let chatScroll=0;
function changeList(mode) {
  const notes=mode==='notes', wasNotes=inNotes();
  if (!wasNotes && notes) chatScroll=nearBottom()?null:$('history').scrollTop;
  contactsMode=mode==='contacts';
  for (const id of ['chats','contacts','notes']) $(id).classList.toggle('selected',id===mode);
  $('heading').hidden=$('searchChat').hidden=$('conversation').hidden=$('people').hidden=notes;
  $('noteQuota').hidden=$('noteEditor').hidden=$('noteActions').hidden=$('newNote').hidden=$('noteList').hidden=!notes;
  $('navTitle').textContent=$(mode).title;
  $('find').value='';
  renderNav();
  if (notes) notebook.open();
  else if (wasNotes) {
    if (chatScroll===null) bottom();
    else $('history').scrollTop=chatScroll;
  }
}
for (const id of ['chats','contacts','notes']) $(id).onclick=()=>changeList(id);
function toggleRail(expanded) {
  $('shell').classList.toggle('wideRail',expanded);
  const toggle=$('toggleRail');
  toggle.innerHTML=icon(expanded?'collapse':'expand');
  toggle.title=expanded?'收起':'展开';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-expanded',String(expanded));
  localStorage.chatRail=expanded?'expanded':'collapsed';
}
toggleRail(localStorage.chatRail==='expanded');
$('toggleRail').onclick=()=>toggleRail(!$('shell').classList.contains('wideRail'));
document.addEventListener('click',e=>{
  const button = e.target.closest('[data-peer]');
  if (button) openPeer(Number(button.dataset.peer));
  if (!e.target.closest('#emojis,#smile')) $('emojis').hidden=true;
});

let currentNotice;
function pageNotice(title,body,id,from) {
  currentNotice?.close();
  const box=$('pageNotice');
  let timer;
  const expire=()=>{
    clearTimeout(timer);
    if (!document.hidden) timer=setTimeout(notice.close,6000);
  };
  const notice=currentNotice={close() {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',expire);
    visibleNotices.delete(notice);
    box.hidden=true;
    $('pageSender').textContent=$('pageBody').textContent='';
    $('openNotice').onclick=$('dismissNotice').onclick=null;
    currentNotice=null;
  }};
  $('pageSender').textContent=title;
  $('pageBody').textContent=body;
  $('openNotice').onclick=()=>{
    notice.close();
    if (id!==undefined) openPeer(id);
  };
  $('dismissNotice').onclick=notice.close;
  visibleNotices.set(notice,from);
  box.hidden=false;
  document.addEventListener('visibilitychange',expire);
  expire();
}
function notificationPanel() {
  const status=permission();
  $('notificationTitle').textContent=status==='unsupported'?'页内通知':'桌面通知';
  $('noticeStatus').textContent={
    granted:'已开启',default:'未开启',denied:'已使用页内通知，请在浏览器中允许桌面通知',
    unsupported:'已开启，桌面通知需受信任的地址'
  }[status];
  $('noticeAction').textContent=status==='default'?'开启':'测试';
}
$('bell').onclick=()=>{
  notificationPanel();
  $('notificationBox').showModal();
};
$('closeNotice').onclick=()=>$('notificationBox').close();
$('noticeAction').onclick=async()=>{
  const testPage=()=>{
    $('notificationBox').close();
    pageNotice('LinkTalk','已发送');
  };
  try {
    if (['unsupported','denied'].includes(permission())) return testPage();
    if (permission()==='default') await Notification.requestPermission();
    notificationPanel();
    if (permission()!=='granted') return;
    const n=new Notification('LinkTalk',{icon:document.querySelector('link[rel=icon]').href,body:'桌面通知已开启',tag:'linktalk-test'});
    $('noticeStatus').textContent='已发送';
    n.onerror=()=>{ $('noticeStatus').textContent='发送失败，请检查系统通知权限'; };
    n.onclick=()=>{
      window.focus();
      $('notificationBox').close();
      toast('通知测试成功');
      n.close();
    };
  } catch { $('noticeStatus').textContent='请检查浏览器通知权限'; }
};
async function initPage() {
    const requested = Number(location.hash.slice(1));
    if (chat(requested)) peer=requested;
    history.replaceState(null,'','/');
    paint();
    await loadHistory();
}
async function syncPage(first,kind) {
  if (inNotes()) notebook.render();
  if (first || kind==='settings') await loadHistory(nearBottom());
}

let hits=[], cursor=0;
function selectHit(index) {
  hits[cursor]?.classList.remove('found');
  const total=hits.length;
  cursor=total?(index+total)%total:0;
  $('earlier').disabled=$('later').disabled=!total;
  $('matches').textContent=$('keyword').value?(total?(cursor+1)+' / '+total:'0'):'';
  if (!total) return;
  hits[cursor].classList.add('found');
  hits[cursor].scrollIntoView({block:'center'});
}
function searchMessages() {
  hits[cursor]?.classList.remove('found');
  const q=$('keyword').value.trim().toLowerCase();
  hits=q?[...$('history').querySelectorAll('.bubble')].filter(el=>el.textContent.toLowerCase().includes(q)):[];
  selectHit(hits.length-1);
}
$('searchChat').onclick=()=>{
  $('messageSearch').hidden=false;
  $('keyword').focus();
  searchMessages();
};
$('keyword').oninput=searchMessages;
$('earlier').onclick=()=>selectHit(cursor-1);
$('later').onclick=()=>selectHit(cursor+1);
$('endSearch').onclick=()=>{
  $('messageSearch').hidden=true;
  $('keyword').value='';
  searchMessages();
  bottom();
};
$('keyword').onkeydown=e=>{
  if (e.key==='Escape') $('endSearch').click();
  if (e.key==='Enter') selectHit(cursor+(e.shiftKey?1:-1));
};

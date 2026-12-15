function edit(u) {
  if (u?.admin) return;
  const f = $('editor'), fields = f.elements;
  f.reset();
  f.dataset.id = u?.id || 0;
  fields.account.value = u?.account || '';
  fields.name.value = u?.name || '';
  $('initialPassword').hidden = fields.password.disabled = !!u;
  fields.password.required = !u;
  fields.password.placeholder = '至少 6 位';
  $('modalTitle').textContent = u?'编辑用户':'新增用户';
  $('modal').showModal();
}
$('editor').onsubmit = async e => {
  e.preventDefault();
  const f=e.target;
  const data = {...Object.fromEntries(new FormData(f)),id:+f.dataset.id};
  try {
    await api('Admin/SaveUser',data);
    $('modal').close();
    f.reset();
    await refresh();
    toast('用户已保存');
  } catch(err) { await showMessage('保存失败',err.message); }
};
$('limits').onsubmit=async e=>{
  e.preventDefault();
  const historyLimit=+$('limit').value;
  if (historyLimit<state.historyLimit && !await showMessage('删除历史记录',
    '每个会话保留最近 '+historyLimit+' 条，确定删除超出部分？','删除')) return;
  try {
    await api('Admin/Settings',{historyLimit,noteLimit:+$('noteLimit').value});
    await refresh();
    toast('设置已保存');
  } catch(err) { toast(err.message); }
};


let tab = 'user', report = [], filters = {}, pageNo = 1, ascending = true;
let filtered = [], reportRequest = 0, refreshTimer;
const pageSize = 10;
const labels = {user:'用户管理',report:'会话报表',settings:'全局参数'};
const userColumns = ['序号','账号','姓名','状态','创建时间','修改时间'];
const timestamp = value => value ? new Date(value).toLocaleString('sv-SE',{hour12:false}) : '—';
const selected = new Set();
let deleting=false;
const rowKey = item => String(item.id);
function selection() {
  const rows=$('rows').querySelectorAll('tr[data-key]');
  for (const row of rows) {
    const checked=selected.has(row.dataset.key);
    row.classList.toggle('checked',checked);
    row.querySelector('input').checked=checked;
  }
  $('allRows').checked=rows.length>0 && selected.size===rows.length;
  $('allRows').indeterminate=selected.size>0 && selected.size<rows.length;
  $('allRows').disabled=!rows.length;
  $('editUser').disabled=$('resetPassword').disabled=selected.size!==1 || user(Number([...selected][0]))?.admin;
  $('deleteUsers').disabled=deleting || !selected.size;
}
$('columns').onchange=e=>{
  selected.clear();
  if (e.target.checked) {
    for (const row of $('rows').querySelectorAll('tr[data-key]')) selected.add(row.dataset.key);
  }
  selection();
};
$('rows').onclick=e=>{
  const row=e.target.closest('tr[data-key]');
  if (!row) return;
  const id=row.dataset.key;
  if (selected.has(id)) selected.delete(id); else selected.add(id);
  selection();
};
$('editUser').onclick=()=>{
  if (selected.size===1) edit(user(Number([...selected][0])));
};
$('deleteUsers').onclick=async()=>{
  if (deleting || !selected.size) return;
  const ids=Array.from(selected,Number);
  const target=ids.length===1?'「'+user(ids[0]).account+'」':'所选 '+ids.length+' 个用户';
  if (!await showMessage('删除用户','确定删除'+target+'及其数据？','删除')) return;
  deleting=true;
  selection();
  try {
    await api('Admin/DeleteUsers',{ids});
    selected.clear();
    await refresh();
    toast('已删除');
  } catch(err) { await showMessage('删除失败',err.message); }
  finally { deleting=false; selection(); }
};
const statusLabel = u => u.online?'在线':'离线';

function header() {
  $('ownerName').textContent = connected ? user(state.me).name : '正在重连…';
}
function paint() {
  header();
  if (tab==='user') draw();
}
function draw() {
  const f=filters;
  filtered = state.users.filter(u=>
    (!f.account || u.account.toLowerCase().includes(f.account)) &&
    (!f.name || u.name.toLowerCase().includes(f.name)) &&
    (!f.status || statusLabel(u)===f.status)
  );
  if (!ascending) filtered.reverse();
  const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
  pageNo=Math.min(pageNo,pages);
  const start=(pageNo-1)*pageSize;
  const headings=userColumns;
  $('columns').innerHTML='<tr><th class="check"><input id="allRows" type="checkbox" aria-label="全选本页"></th>'+
    headings.map((label,i)=>'<th>'+label+(i===0?(ascending?' ↑':' ↓'):'')+'</th>').join('')+'</tr>';
  const items=filtered.slice(start,start+pageSize);
  const keys=new Set(items.map(rowKey));
  for (const id of selected) if (!keys.has(id)) selected.delete(id);
  $('rows').innerHTML=items.map((item,index)=>{
    const id=rowKey(item);
    const check=`<td class="check"><input type="checkbox" aria-label="选择 ${id}"></td>`;
    const data=
      `<td>${ascending?start+index+1:filtered.length-start-index}</td><td>${esc(item.account)}</td><td>${esc(item.name)}</td>
       <td class="presence ${item.online?'online':'offline'}">${statusLabel(item)}</td>
       <td>${timestamp(item.createdAt)}</td><td>${timestamp(item.updatedAt)}</td>`;
    return `<tr data-key="${id}">${check}${data}</tr>`;
  }).join('') || `<tr><td colspan="${headings.length+1}" class="emptyRow">暂无记录</td></tr>`;
  selection();
  $('pages').textContent='共 '+filtered.length+' 条　'+pageNo+' / '+pages;
  $('prev').disabled=pageNo===1;
  $('next').disabled=pageNo===pages;
  $('sort').title=ascending?'降序排列':'升序排列';
}
async function loadReport() {
  const request=++reportRequest;
  try {
    const result=await api('Admin/Report');
    if (tab!=='report' || request!==reportRequest) return;
    report=result.rows;
    aggregate=result;
    drawCharts();
  } catch(err) { toast(err.message); }
}
function reportChanged() {
  if (tab==='report' && !refreshTimer) refreshTimer=setTimeout(()=>{
    refreshTimer=null;
    if (tab==='report') loadReport();
  },1000);
}
function syncPage(first,kind,oldLimit) {
  if (kind==='settings') $('noteLimit').value=state.noteLimit;
  if (state.historyLimit!==oldLimit) $('limit').value=state.historyLimit;
  if (tab==='report' && (first || kind==='settings')) loadReport();
}
function switchTab(name) {
  tab=name;
  $('title').textContent=labels[name];
  document.title=labels[name]+' · LinkTalk';
  for (const id of Object.keys(labels)) $(id+'Tab').classList.toggle('active',id===name);
  $('query').hidden=$('results').hidden=name!=='user';
  $('charts').hidden=name!=='report';
  $('limits').hidden=name!=='settings';
  if (name==='user') $('query').reset();
  if (name==='report') loadReport();
  if (name==='settings') {
    $('limit').value=state.historyLimit;
    $('noteLimit').value=state.noteLimit;
  }
  hideNav();
}
function initPage() {
  switchTab('user');
  if (localStorage.adminCollapsed==='true') toggleNav(true);
}
$('query').onsubmit=e=>{
  e.preventDefault();
  selected.clear();
  filters={account:$('accountFilter').value.trim().toLowerCase(),name:$('nameFilter').value.trim().toLowerCase(),
    status:$('statusFilter').value};
  pageNo=1;
  draw();
};
$('query').onreset=()=>{
  selected.clear();
  filters={}; pageNo=1; ascending=true;
  draw();
};
$('prev').onclick=()=>{ pageNo--; draw(); };
$('next').onclick=()=>{ pageNo++; draw(); };
$('sort').onclick=()=>{ ascending=!ascending; pageNo=1; draw(); };
$('export').onclick=async()=>{
  const button=$('export');
  button.disabled=true;
  try {
    const response=await fetch('/api/Admin/Export',{headers:headers()});
    if (!response.ok) {
      const error=await response.json().catch(()=>null);
      if (response.status===401) return signOut(error?.message);
      throw Error(error?.message || '导出失败');
    }
    const link=document.createElement('a');
    const filename=response.headers.get('Content-Disposition')?.match(/filename\*=UTF-8''([^;]+)/i);
    link.download=filename?decodeURIComponent(filename[1]):'LinkTalk-对话记录.xlsx';
    link.href=URL.createObjectURL(await response.blob());
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  } catch(err) { toast(err.message || '导出失败'); }
  finally { button.disabled=false; }
};
$('newUser').onclick=()=>edit();
$('close').onclick=()=>$('modal').close();
for (const id of Object.keys(labels)) $(id+'Tab').onclick=()=>switchTab(id);
function hideNav() {
  $('shell').classList.remove('expanded');
  $('shade').hidden=true;
}
function toggleNav(collapse) {
  $('shell').classList.toggle('collapsed',collapse);
  $('menu').innerHTML=icon(collapse?'expand':'collapse');
  $('menu').title=collapse?'展开':'收起';
  $('menu').setAttribute('aria-label',$('menu').title);
  localStorage.adminCollapsed=String(collapse);
}
$('menu').onclick=()=>{
  if (innerWidth>740) return toggleNav(!$('shell').classList.contains('collapsed'));
  $('shell').classList.add('expanded');
  $('shade').hidden=false;
};
$('shade').onclick=hideNav;
window.addEventListener('resize',()=>{ if (innerWidth>740) hideNav(); });

$('resetPassword').onclick=()=>{
  const member=user(Number([...selected][0]));
  if (selected.size===1 && member && !member.admin) showPasswordForm(member);
};

let aggregate;
function drawCharts() {
  if (!aggregate) return;
  const sum = type => report.reduce((n,r)=>n+(r.global===type?r.messages:0),0);
  const global=sum(true), direct=sum(false), total=global+direct;
  $('totalCount').textContent=total.toLocaleString();
  $('roomCount').textContent=aggregate.conversations.toLocaleString();
  $('senderCount').textContent=aggregate.senders.toLocaleString();
  const percent=total?100*global/total:0;
  const segment=(kind,value,offset)=>`<circle class="${kind}" cx="90" cy="90" r="72" pathLength="100"
    stroke-dasharray="${value} ${100-value}" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)"/>`;
  $('share').innerHTML=`<svg viewBox="0 0 180 180" aria-hidden="true">
    ${segment('base',100,0)}${total?segment('publicBar',percent,0)+segment('privateBar',100-percent,percent):''}
    </svg><div><strong>${total.toLocaleString()}</strong>消息数</div>`;
  const legend=(label,kind,n)=>`<div><i class="${kind}"></i>${label}<b>${n.toLocaleString()}</b><span>${total?(n*100/total).toFixed(1):'0'}%</span></div>`;
  $('legend').innerHTML=legend('广播','publicBar',global)+legend('私聊','privateBar',direct);
  if (!total) {
    $('trend').innerHTML='<p>暂无记录</p>';
    $('detail').textContent='';
    return;
  }

  // Work in whole calendar days, independent of the client's time zone and DST.
  const dayNumber=iso=>Date.parse(iso+'T00:00:00Z')/86400000;
  const iso=day=>new Date(day*86400000).toISOString().slice(0,10);
  const last=dayNumber(aggregate.today);
  const first=Math.min(dayNumber(report.at(-1).date),last-6);
  const end=Math.max(first,last,dayNumber(report[0].date));
  const step=Math.max(1,Math.ceil((end-first+1)/28));
  const buckets=Array.from({length:Math.ceil((end-first+1)/step)},(_,i)=>{
    const start=first+i*step;
    const label=iso(start);
    return {label,range:step===1?label:label+' 至 '+iso(Math.min(end,start+step-1)),global:0,direct:0};
  });
  for (const row of report) {
    const index=Math.floor((dayNumber(row.date)-first)/step);
    buckets[index][row.global?'global':'direct']+=row.messages;
  }
  const unit=Math.max(1,Math.ceil(Math.max(...buckets.map(b=>b.global+b.direct))/4));
  const y=n=>180-n*40/unit;
  const ticks=[0,1,2,3,4].map(i=>`<span>${unit*(4-i)}</span>`).join('');
  const labelEvery=Math.max(1,Math.ceil(buckets.length/7));
  const bars=buckets.map((b,i)=>{
    const total=b.global+b.direct;
    const label=b.range+'，广播 '+b.global+'，私聊 '+b.direct;
    return `<button data-day="${i}" aria-label="${label}">
      <svg viewBox="0 0 32 180" preserveAspectRatio="none" aria-hidden="true">
        <rect class="publicBar" width="32" y="${y(b.global)}" height="${180-y(b.global)}"/>
        <rect class="privateBar" width="32" y="${y(total)}" height="${y(b.global)-y(total)}"/>
      </svg>
      <span>${i%labelEvery===0?b.label.slice(5).replace('-','/'):''}</span>
    </button>`;
  }).join('');
  $('trend').innerHTML=`<div class="ticks">${ticks}</div><div class="bars">${bars}</div>`;
  function highlight(index) {
    const b=buckets[index];
    $('trend').querySelector('.current')?.classList.remove('current');
    $('trend').querySelector('[data-day="'+index+'"]').classList.add('current');
    $('detail').innerHTML=`<span>${b.range}</span><span><i class="publicBar"></i>广播 ${b.global}</span><span><i class="privateBar"></i>私聊 ${b.direct}</span>`;
  }
  $('trend').querySelectorAll('button').forEach((el,index)=>{
    el.onmouseenter=el.onclick=el.onfocus=()=>highlight(index);
  });
  highlight(buckets.findLastIndex(b=>b.global+b.direct));
}

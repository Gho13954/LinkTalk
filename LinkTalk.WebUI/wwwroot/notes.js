'use strict';
const notebook = (()=>{
  const title=$('noteTitle'), body=$('noteBody'), panel=$('notePreview');
  let items=[], current=null, busy=false, loaded=false, dirty=false, preview=false;
  const md=new markdownit({html:false,breaks:true});
  // Imported documents must not load remote resources or execute embedded HTML.
  md.renderer.rules.image=(tokens,i)=>md.utils.escapeHtml(tokens[i].content || '图片');
  const nameOf=n=>n.title || n.content.trim().split('\n',1)[0].replace(/^#+\s*/, '').slice(0,80) || '未命名';
  const confirmDiscard=()=>showMessage('放弃修改','放弃这篇笔记未保存的修改？','放弃');
  const canLeave=()=>!busy && (!dirty || confirmDiscard());

  function controls() {
    const full=items.length>=state.noteLimit;
    const empty=!body.value.trim() && !title.value.trim();
    $('noteQuota').textContent=loaded ? items.length+' / '+state.noteLimit+' 篇' : '';
    $('importNote').disabled=busy || !loaded || full;
    $('newNote').disabled=$('importNote').disabled || !current;
    $('saveNote').disabled=busy || !dirty || empty || (!current && full);
    $('deleteNote').disabled=busy || !current;
    $('exportNote').disabled=busy || empty;
    title.readOnly=preview || busy || !loaded;
    body.readOnly=busy || !loaded;
    $('noteTools').inert=body.readOnly;
  }
  function changed() {
    dirty=title.value!==(current?.title || '') || body.value!==(current?.content || '');
    controls();
  }
  function render() {
    controls();
    const q=$('find').value.trim().toLowerCase();
    const visible=items.filter(n=>!q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
    $('noteList').innerHTML=visible.map(n=>{
      const text=n.content.trim().slice(0,140).replace(/\s+/g,' ');
      return '<button class="noteRow" aria-current="'+(n.id===current?.id)+'" data-note="'+n.id+'">'+
        '<b>'+esc(nameOf(n))+'</b><time>'+shortDate(n.updatedAt)+'</time>'+
        '<small>'+esc(text || '—')+'</small></button>';
    }).join('') || (loaded?'<p class="nothing">'+(q?'无匹配结果':'暂无笔记')+'</p>':'');
  }
  function setMode(value) {
    preview=value;
    $('noteTools').hidden=body.hidden=preview;
    panel.hidden=!preview;
    $('editNote').setAttribute('aria-pressed',String(!preview));
    $('previewNote').setAttribute('aria-pressed',String(preview));
    if (preview) {
      panel.innerHTML=md.render(body.value);
      panel.querySelectorAll('a').forEach(a=>{
        a.target='_blank';
        a.rel='noopener noreferrer';
      });
      panel.scrollTop=0;
    }
    controls();
  }
  function select(note) {
    current=note || null;
    title.value=current?.title || '';
    body.value=current?.content || '';
    body.scrollTop=0;
    dirty=false;
    setMode(false);
    render();
  }
  async function open() {
    if (busy) return;
    if (dirty) return render();
    busy=true;
    controls();
    try {
      items=await api('Notes/List');
      const next=items.find(n=>n.id===current?.id) || items[0];
      loaded=true;
      if (next && current?.id===next.id && current.version===next.version) render();
      else select(next);
    } catch(err) { toast(err.message); }
    finally { busy=false; controls(); }
  }

  $('noteList').onclick=async e=>{
    const row=e.target.closest('[data-note]');
    if (!row || busy) return;
    if (row.dataset.note!==current?.id) {
      if (!await canLeave()) return;
      select(items.find(n=>n.id===row.dataset.note));
    }
    closeSide();
  };
  $('newNote').onclick=async()=>{
    if (!await canLeave()) return;
    $('find').value='';
    select(null);
    closeSide();
    title.focus();
  };
  $('editNote').onclick=()=>{setMode(false);body.focus();};
  $('previewNote').onclick=()=>setMode(true);
  title.oninput=body.oninput=changed;
  title.onkeydown=e=>{if (e.key==='Enter' && !e.isComposing) body.focus();};
  $('saveNote').onclick=async()=>{
    if ($('saveNote').disabled) return;
    busy=true;
    controls();
    try {
      const note=await api('Notes/Save',{id:current?.id,version:current?.version || 0,title:title.value.trim(),content:body.value});
      items=[note,...items.filter(n=>n.id!==note.id)];
      current=note;
      title.value=note.title;
      dirty=false;
      $('find').value='';
      render();
      toast('已保存');
    } catch(err) { toast(err.message); }
    finally { busy=false; controls(); }
  };
  $('deleteNote').onclick=async()=>{
    if (!current || busy) return;
    const note=current;
    if (!await showMessage('删除笔记','确定删除「'+nameOf(note)+'」？','删除')) return;
    if (busy || current!==note) return;
    busy=true;
    controls();
    try {
      await api('Notes/Delete',{id:note.id,version:note.version});
      items=items.filter(n=>n.id!==note.id);
      $('find').value='';
      select(items[0]);
      toast('已删除');
    } catch(err) { toast(err.message); }
    finally { busy=false; controls(); }
  };

  $('importNote').onclick=()=>$('noteFile').click();
  $('noteFile').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if (!file || busy) return;
    if (!/\.(md|markdown)$/i.test(file.name)) return toast('请选择 Markdown 文件');
    busy=true;
    controls();
    try {
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if (dirty && !await confirmDiscard()) return;
      $('find').value='';
      select(null);
      title.value=file.name.replace(/\.[^.]+$/,'').slice(0,title.maxLength);
      body.value=text;
      changed();
      setMode(true);
      closeSide();
    } catch { toast('请使用 UTF-8 编码的 Markdown 文件'); }
    finally { busy=false; controls(); }
  };
  function plainText(content) {
    const doc=document.createElement('div');
    doc.innerHTML=md.render(content);
    for (const link of doc.querySelectorAll('a')) {
      const href=link.getAttribute('href');
      if (href && href!==link.textContent) link.append(' ('+href+')');
    }
    for (const cell of doc.querySelectorAll('td:not(:last-child),th:not(:last-child)')) cell.append('\t');
    for (const list of doc.querySelectorAll('ol,ul')) {
      let index=list.start;
      for (const li of list.children) li.prepend(list.tagName==='OL' ? String(index++)+'. ' : '• ');
    }
    // The renderer already separates block elements and hard line breaks with newlines.
    return doc.textContent.replace(/\n+$/,'').replace(/\n/g,'\r\n');
  }
  function downloadNote(format) {
    const text=format==='md'?body.value:'\uFEFF'+plainText(body.value);
    const link=document.createElement('a');
    link.download=nameOf({title:title.value.trim(),content:body.value}).replace(/[\\/:*?"<>|]/g,'_')+'.'+format;
    link.href=URL.createObjectURL(new Blob([text],{type:format==='md'?'text/markdown;charset=utf-8':'text/plain;charset=utf-8'}));
    link.click();
    $('exportBox').close();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  $('exportNote').onclick=()=>$('exportBox').showModal();
  $('closeExport').onclick=()=>$('exportBox').close();
  $('exportMd').onclick=()=>downloadNote('md');
  $('exportTxt').onclick=()=>downloadNote('txt');

  function format(kind) {
    if (body.readOnly || preview) return;
    const start=body.selectionStart, end=body.selectionEnd;
    const prefix={heading:'## ',list:'- ',quote:'> '}[kind];
    const marker={bold:'**',italic:'*',code:String.fromCharCode(96)}[kind];
    const from=prefix && start ? body.value.lastIndexOf('\n',start-1)+1 : start;
    const text=body.value.slice(from,end);
    const value=prefix ? prefix+text.replaceAll('\n','\n'+prefix) : marker+text+marker;
    body.focus();
    body.setRangeText(value,from,end,'end');
    if (!prefix) body.setSelectionRange(start+marker.length,end+marker.length);
    changed();
  }
  $('noteTools').onclick=e=>{
    const kind=e.target.closest('[data-format]')?.dataset.format;
    if (kind) format(kind);
  };
  document.addEventListener('keydown',e=>{
    if (!inNotes() || !token || e.isComposing || !(e.ctrlKey || e.metaKey) || document.querySelector('dialog[open]')) return;
    const key=e.key.toLowerCase();
    if (key==='s') { e.preventDefault(); $('saveNote').click(); }
    if (e.target===body && (key==='b' || key==='i')) { e.preventDefault(); format(key==='b'?'bold':'italic'); }
  });
  window.addEventListener('beforeunload',e=>{
    if (dirty && token) { e.preventDefault(); e.returnValue=true; }
  });
  return {open,render,canLeave};
})();

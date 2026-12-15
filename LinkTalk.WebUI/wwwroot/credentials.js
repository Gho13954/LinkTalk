'use strict';

// An opt-in credential for this browser profile, never part of a server-side user record.
// Anyone with access to this profile can use the same autofill and reveal controls.
function browserCredentials(scope) {
  const available = window.isSecureContext && !!window.crypto?.subtle && !!window.indexedDB;
  const ivKey='linktalk.'+scope+'.iv';
  const encoder = new TextEncoder();
  const purpose = encoder.encode('LinkTalk/'+scope);
  function open() {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('LinkTalkLogin',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('credentials');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>resolve(request.result);
    });
  }
  async function access(mode,action) {
    const db=await open();
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('credentials',mode);
        const request=action(tx.objectStore('credentials'));
        tx.oncomplete=()=>resolve(request.result);
        tx.onabort=()=>reject(tx.error);
      });
    } finally { db.close(); }
  }
  return {
    available,
    async save(account,password) {
      const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const bytes=encoder.encode(JSON.stringify({account,password}));
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:purpose},key,bytes);
      await access('readwrite',s=>s.put({key,data},scope));
      localStorage.setItem(ivKey,JSON.stringify([...iv]));
    },
    async load() {
      if (!available || !localStorage.getItem(ivKey)) return;
      const iv=new Uint8Array(JSON.parse(localStorage.getItem(ivKey)));
      const row=await access('readonly',s=>s.get(scope));
      if (!row) return;
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:purpose},row.key,row.data);
      return JSON.parse(new TextDecoder().decode(data));
    },
    async clear() {
      localStorage.removeItem(ivKey);
      if (available) await access('readwrite',s=>s.delete(scope));
    }
  };
}

'use strict';

// An opt-in credential for this browser profile, never part of a server-side user record.
// Anyone with access to this profile can use the same autofill and reveal controls.
function browserCredentials(scope) {
  const subtle = window.crypto?.subtle;
  const available = !!window.indexedDB && !!window.crypto?.getRandomValues && !!(subtle || window.nacl?.secretbox);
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
      const bytes=encoder.encode(JSON.stringify({account,password}));
      let row, material;
      if (subtle) {
        const key=await subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
        material=crypto.getRandomValues(new Uint8Array(12));
        const data=await subtle.encrypt({name:'AES-GCM',iv:material,additionalData:purpose},key,bytes);
        row={key,data};
      } else {
        // HTTP cannot create a non-extractable CryptoKey. Keep the random key
        // separate from the ciphertext. Scripts on this origin can read both.
        const nonce=nacl.randomBytes(nacl.secretbox.nonceLength);
        material=nacl.randomBytes(nacl.secretbox.keyLength);
        row={nonce,data:nacl.secretbox(bytes,nonce,material)};
      }
      await access('readwrite',s=>s.put(row,scope));
      localStorage.setItem(ivKey,JSON.stringify([...material]));
    },
    async load() {
      if (!available || !localStorage.getItem(ivKey)) return;
      const material=new Uint8Array(JSON.parse(localStorage.getItem(ivKey)));
      const row=await access('readonly',s=>s.get(scope));
      if (!row) return;
      const data=row.nonce ? nacl.secretbox.open(row.data,row.nonce,material) :
        await subtle.decrypt({name:'AES-GCM',iv:material,additionalData:purpose},row.key,row.data);
      if (!data) throw Error('无法读取凭据');
      return JSON.parse(new TextDecoder().decode(data));
    },
    async clear() {
      localStorage.removeItem(ivKey);
      if (window.indexedDB) await access('readwrite',s=>s.delete(scope));
    }
  };
}

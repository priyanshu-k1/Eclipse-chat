const DB_NAME = 'eclipse-crypto';
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const requestToPromise = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const openDb = (dbName) =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('meta');
      request.result.createObjectStore('kv');
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
  });

const ensureWrapKey = async (db) => {
  const candidate = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');
    const existing = store.get('wrap');
    let key;
    existing.onsuccess = () => {
      if (existing.result) {
        key = existing.result;
      } else {
        key = candidate;
        store.put(candidate, 'wrap');
      }
    };
    tx.oncomplete = () => resolve(key);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const openStore = async ({ dbName = DB_NAME } = {}) => {
  const db = await openDb(dbName);
  const wrapKey = await ensureWrapKey(db);

  const seal = async (name, value) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: textEncoder.encode(name) },
      wrapKey,
      textEncoder.encode(JSON.stringify(value))
    );
    return { iv, ct };
  };

  const unseal = async (name, record) => {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: record.iv, additionalData: textEncoder.encode(name) },
      wrapKey,
      record.ct
    );
    return JSON.parse(textDecoder.decode(plain));
  };

  return {
    async get(name) {
      const record = await requestToPromise(db.transaction('kv').objectStore('kv').get(name));
      return record ? unseal(name, record) : null;
    },
    async put(name, value) {
      const record = await seal(name, value);
      await requestToPromise(db.transaction('kv', 'readwrite').objectStore('kv').put(record, name));
    },
    async del(name) {
      await requestToPromise(db.transaction('kv', 'readwrite').objectStore('kv').delete(name));
    },
    async list(prefix) {
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      const records = await new Promise((resolve, reject) => {
        const out = [];
        const request = db.transaction('kv').objectStore('kv').openCursor(range);
        request.onsuccess = () => {
          const cursor = request.result;
          if (cursor) {
            out.push({ name: cursor.key, record: cursor.value });
            cursor.continue();
          } else {
            resolve(out);
          }
        };
        request.onerror = () => reject(request.error);
      });
      return Promise.all(records.map(async ({ name, record }) => ({ name, value: await unseal(name, record) })));
    },
    async delPrefix(prefix) {
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      await requestToPromise(db.transaction('kv', 'readwrite').objectStore('kv').delete(range));
    }
  };
};

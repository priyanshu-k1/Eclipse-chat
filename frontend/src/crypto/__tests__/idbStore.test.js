import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../idbStore.js';

const rawKv = (dbName) =>
  new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1);
    open.onsuccess = () => {
      const all = open.result.transaction('kv').objectStore('kv').getAll();
      all.onsuccess = () => resolve(all.result);
      all.onerror = () => reject(all.error);
    };
  });

test('values round trip and are not stored in the clear', async () => {
  const dbName = 'db-roundtrip';
  const store = await openStore({ dbName });
  await store.put('u1:device', { pickle: '{"signing_key":"TOPSECRET"}', deviceId: 'd1' });
  assert.deepEqual(await store.get('u1:device'), { pickle: '{"signing_key":"TOPSECRET"}', deviceId: 'd1' });
  assert.equal(await store.get('u1:missing'), null);

  const raw = JSON.stringify((await rawKv(dbName)).map((r) => [...new Uint8Array(r.ct)]));
  assert.ok(!Buffer.from(JSON.parse(raw)[0]).toString('latin1').includes('TOPSECRET'));
});

test('the wrap key survives reopening and is non-extractable', async () => {
  const dbName = 'db-reopen';
  const first = await openStore({ dbName });
  await first.put('u1:root', { publicKey: 'abc' });
  const second = await openStore({ dbName });
  assert.deepEqual(await second.get('u1:root'), { publicKey: 'abc' });

  const key = await new Promise((resolve) => {
    const open = indexedDB.open(dbName, 1);
    open.onsuccess = () => {
      const r = open.result.transaction('meta').objectStore('meta').get('wrap');
      r.onsuccess = () => resolve(r.result);
    };
  });
  assert.equal(key.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', key));
});

test('two tabs opening at once end up with one wrap key', async () => {
  const dbName = 'db-race';
  const [a, b] = await Promise.all([openStore({ dbName }), openStore({ dbName })]);
  await a.put('u2:device', { n: 1 });
  assert.deepEqual(await b.get('u2:device'), { n: 1 });
});

test('records cannot be swapped between names (AAD binds the name)', async () => {
  const dbName = 'db-swap';
  const store = await openStore({ dbName });
  await store.put('u3:device', { v: 'device' });
  const rec = (await rawKv(dbName)).at(-1);
  await new Promise((resolve) => {
    const open = indexedDB.open(dbName, 1);
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(rec, 'u3:root');
      tx.oncomplete = resolve;
    };
  });
  await assert.rejects(store.get('u3:root'));
});

test('delPrefix removes only one user', async () => {
  const store = await openStore({ dbName: 'db-prefix' });
  await store.put('a:device', 1);
  await store.put('a:root', 2);
  await store.put('b:device', 3);
  await store.delPrefix('a:');
  assert.equal(await store.get('a:device'), null);
  assert.equal(await store.get('a:root'), null);
  assert.equal(await store.get('b:device'), 3);
});

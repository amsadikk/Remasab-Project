import fs from 'node:fs';

// Firestore-backed store with the same interface as JsonStore.
// Needs `firebase-admin` and a service account key (see README).
export class FirestoreStore {
  async init(keyPath) {
    const admin = (await import('firebase-admin')).default;
    const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(key) });
    this.db = admin.firestore();
    this.db.settings({ ignoreUndefinedProperties: true });
    return this;
  }

  _c(col) { return this.db.collection(col); }

  async flush() { /* nothing to flush */ }

  async all(col) {
    const snap = await this._c(col).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  async get(col, id) {
    const d = await this._c(col).doc(id).get();
    return d.exists ? { id: d.id, ...d.data() } : null;
  }
  async find(col, pred) { return (await this.all(col)).filter(pred); }

  async insert(col, obj) {
    const ref = this._c(col).doc();
    await ref.set(obj);
    return { id: ref.id, ...obj };
  }

  async insertMany(col, objs) {
    const out = [];
    for (let i = 0; i < objs.length; i += 400) {
      const batch = this.db.batch();
      for (const o of objs.slice(i, i + 400)) {
        const ref = this._c(col).doc();
        batch.set(ref, o);
        out.push({ id: ref.id, ...o });
      }
      await batch.commit();
    }
    return out;
  }

  async update(col, id, patch) {
    const ref = this._c(col).doc(id);
    if (!(await ref.get()).exists) return null;
    await ref.update(patch);
    return this.get(col, id);
  }

  async remove(col, id) {
    const ref = this._c(col).doc(id);
    if (!(await ref.get()).exists) return false;
    await ref.delete();
    return true;
  }

  async prune(col, pred) {
    const docs = (await this.all(col)).filter(pred);
    for (let i = 0; i < docs.length; i += 400) {
      const batch = this.db.batch();
      docs.slice(i, i + 400).forEach((d) => batch.delete(this._c(col).doc(d.id)));
      await batch.commit();
    }
  }

  async getMeta(key, def) {
    const d = await this._c('meta').doc(key).get();
    return d.exists ? d.data().value : def;
  }
  async setMeta(key, value) { await this._c('meta').doc(key).set({ value }); }

  async clearAll() {
    for (const col of ['users', 'zones', 'bins', 'readings', 'predictions', 'complaints', 'pickups', 'routes', 'meta']) {
      const docs = await this.all(col);
      for (let i = 0; i < docs.length; i += 400) {
        const batch = this.db.batch();
        docs.slice(i, i + 400).forEach((d) => batch.delete(this._c(col).doc(d.id)));
        await batch.commit();
      }
    }
  }
}

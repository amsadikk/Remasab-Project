import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// Simple file-backed store. Good for development and a pilot demo (one server process).
export class JsonStore {
  constructor(file) {
    this.file = path.resolve(file);
    this.data = { meta: {} };
    this.timer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    if (fs.existsSync(this.file)) {
      try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { /* start empty */ }
    }
    if (!this.data.meta) this.data.meta = {};
  }

  _col(name) { return (this.data[name] ||= []); }

  _save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data));
      fs.renameSync(tmp, this.file);
    }, 150);
  }

  async flush() {
    clearTimeout(this.timer);
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  async all(col) { return [...this._col(col)]; }
  async get(col, id) { return this._col(col).find((d) => d.id === id) || null; }
  async find(col, pred) { return this._col(col).filter(pred); }

  async insert(col, obj) {
    const doc = { id: randomUUID(), ...obj };
    this._col(col).push(doc);
    this._save();
    return doc;
  }

  async insertMany(col, objs) {
    const docs = objs.map((o) => ({ id: randomUUID(), ...o }));
    this._col(col).push(...docs);
    this._save();
    return docs;
  }

  async update(col, id, patch) {
    const doc = this._col(col).find((d) => d.id === id);
    if (!doc) return null;
    Object.assign(doc, patch);
    this._save();
    return doc;
  }

  async remove(col, id) {
    const arr = this._col(col);
    const i = arr.findIndex((d) => d.id === id);
    if (i === -1) return false;
    arr.splice(i, 1);
    this._save();
    return true;
  }

  async prune(col, pred) {
    this.data[col] = this._col(col).filter((d) => !pred(d));
    this._save();
  }

  async getMeta(key, def) { return key in this.data.meta ? this.data.meta[key] : def; }
  async setMeta(key, value) { this.data.meta[key] = value; this._save(); }

  async clearAll() { this.data = { meta: {} }; this._save(); }
}

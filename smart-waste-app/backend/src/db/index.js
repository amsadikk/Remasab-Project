import { config } from '../config.js';
import { JsonStore } from './jsonStore.js';
import { FirestoreStore } from './firestoreStore.js';

async function create() {
  if (config.dbDriver === 'firestore') {
    return new FirestoreStore().init(config.firebaseServiceAccount);
  }
  return new JsonStore(config.dataFile);
}

export const store = await create();

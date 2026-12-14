// Usage: npm run create-user -- "Full Name" email@example.com password role
// role: admin | driver | citizen
import bcrypt from 'bcryptjs';
import { store } from '../src/db/index.js';

const [name, email, password, role] = process.argv.slice(2);
if (!name || !email || !password || !['admin', 'driver', 'citizen'].includes(role)) {
  console.error('Usage: npm run create-user -- "Full Name" email password admin|driver|citizen');
  process.exit(1);
}
const clean = email.trim().toLowerCase();
if ((await store.find('users', (u) => u.email === clean)).length) {
  console.error('A user with that email already exists.');
  process.exit(1);
}
await store.insert('users', {
  name, email: clean, role, phone: '', passwordHash: bcrypt.hashSync(password, 10), createdAt: new Date().toISOString(),
});
await store.flush();
console.log(`Created ${role}: ${clean}`);
process.exit(0);

// Sets a new password for an existing account, straight in the database.
// Use it when you can't receive the "Forgot password" email (for example a made-up admin address).
//
//   node scripts/set-password.mjs admin@nodd.app "YourNewPassword"
//
// Reads MONGODB_URI from .env.local. Prints nothing secret.
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node scripts/set-password.mjs <email> "<new password>"');
  process.exit(1);
}
if (password.length < 6) {
  console.error('Password must be at least 6 characters.');
  process.exit(1);
}

const env = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
const uri = env.match(/^MONGODB_URI="?([^"\r\n]+)/m)?.[1];
if (!uri) {
  console.error('MONGODB_URI not found in .env.local');
  process.exit(1);
}

await mongoose.connect(uri);
const users = mongoose.connection.db.collection('users');
const result = await users.updateOne(
  { email: email.trim().toLowerCase() },
  { $set: { passwordHash: await bcrypt.hash(password, 10) } },
);
console.log(result.matchedCount ? `Password updated for ${email}. Sign in on the Team login tab.` : `No account found for ${email}.`);
await mongoose.disconnect();

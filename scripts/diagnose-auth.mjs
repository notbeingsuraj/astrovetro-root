/* -------------------------------------------------------------------------
   Authentication Diagnostic Script
   -------------------------------------------------------------------------
   
   Run this in production to diagnose auth issues:
   
   node scripts/diagnose-auth.mjs
   
   Requires DATABASE_URL/MONGODB_URI environment variable.
   ------------------------------------------------------------------------- */

import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { connectDB, isConnected, getDbStatus } from '../src/db/connect.js';

async function diagnose() {
  console.log('=== ASTROVETRO AUTH DIAGNOSTIC ===\n');
  
  // 1. Check environment
  console.log('1. ENVIRONMENT CHECK');
  console.log('   NODE_ENV:', process.env.NODE_ENV || 'development');
  console.log('   DATABASE_URL configured:', !!process.env.DATABASE_URL);
  console.log('   MONGODB_URI configured:', !!process.env.MONGODB_URI);
  console.log('   JWT_SECRET configured:', !!process.env.JWT_SECRET);
  console.log('   JWT_SECRET length:', process.env.JWT_SECRET?.length || 0);
  console.log('');
  
  // 2. Database connection
  console.log('2. DATABASE CONNECTION');
  const dbUrl = process.env.DATABASE_URL || process.env.MONGODB_URI;
  if (!dbUrl) {
    console.log('   ERROR: No DATABASE_URL or MONGODB_URI configured');
    process.exit(1);
  }
  
  // Sanitize URL for logging
  let sanitizedHost = 'unknown';
  try {
    const url = new URL(dbUrl);
    sanitizedHost = url.hostname;
    console.log('   Database host:', sanitizedHost);
    console.log('   Database name:', url.pathname.slice(1) || 'default');
  } catch (_) {
    console.log('   Could not parse database URL');
  }
  
  console.log('   Connecting...');
  const connected = await connectDB();
  console.log('   Connected:', connected);
  console.log('   Mongoose readyState:', mongoose.connection.readyState);
  console.log('   Connection status:', getDbStatus());
  console.log('   Database name:', mongoose.connection.name);
  console.log('   Database host:', mongoose.connection.host);
  console.log('');
  
  if (!connected) {
    console.log('   ERROR: Database connection failed');
    process.exit(1);
  }
  
  // 3. Check User model
  console.log('3. USER MODEL CHECK');
  console.log('   Model name:', User.modelName);
  console.log('   Collection name:', User.collection.name);
  console.log('');
  
  // 4. Check admin account
  console.log('4. ADMIN ACCOUNT CHECK');
  const adminEmail = 'admin@astrovetro.com';
  const admin = await User.findOne({ email: adminEmail }).select('+passwordHash');
  
  if (!admin) {
    console.log(`   Admin account NOT FOUND: ${adminEmail}`);
    console.log('   RECOMMENDATION: Run node scripts/create-admin.mjs admin@astrovetro.com');
  } else {
    console.log(`   Admin account FOUND: ${admin.email}`);
    console.log('   User ID:', admin._id.toString());
    console.log('   Name:', admin.name);
    console.log('   Role:', admin.role);
    console.log('   Email verified:', admin.emailVerified);
    console.log('   Created at:', admin.createdAt);
    console.log('   Last login:', admin.lastLoginAt);
    console.log('   Token version:', admin.tokenVersion);
    console.log('   Password hash present:', !!admin.passwordHash);
    if (admin.passwordHash) {
      console.log('   Hash prefix:', admin.passwordHash.substring(0, 30) + '...');
      console.log('   Hash algorithm:', admin.passwordHash.startsWith('$2a$12$') || admin.passwordHash.startsWith('$2b$12$') ? 'bcrypt (12 rounds)' : 'UNKNOWN');
      console.log('   Hash length:', admin.passwordHash.length);
    }
  }
  console.log('');
  
  // 5. Check all users
  console.log('5. ALL USERS');
  const allUsers = await User.find({}).select('+passwordHash').lean();
  console.log(`   Total users: ${allUsers.length}`);
  for (const user of allUsers) {
    console.log(`   - ${user.email} (role: ${user.role}, hash: ${user.passwordHash ? 'yes' : 'NO'}, verified: ${user.emailVerified})`);
  }
  console.log('');
  
  // 6. Test password verification (if admin exists)
  if (admin && admin.passwordHash) {
    console.log('6. PASSWORD VERIFICATION TEST');
    console.log('   Testing with dummy password "wrongpassword"...');
    const result = await admin.verifyPassword('wrongpassword');
    console.log('   Result (should be false):', result);
    
    // Test constant-time comparison for unknown user
    console.log('   Testing constant-time comparison for unknown user...');
    const unknownResult = await User.verifyAgainstNothing('anypassword');
    console.log('   Result (should be false):', unknownResult);
  }
  console.log('');
  
  // 7. Database indexes
  console.log('7. DATABASE INDEXES');
  const indexes = await User.collection.indexes();
  console.log('   Indexes:');
  for (const idx of indexes) {
    console.log(`   - ${JSON.stringify(idx.key)} (unique: ${idx.unique}, name: ${idx.name})`);
  }
  console.log('');
  
  console.log('=== DIAGNOSTIC COMPLETE ===');
  
  await mongoose.disconnect();
  process.exit(0);
}

diagnose().catch((err) => {
  console.error('DIAGNOSTIC FAILED:', err);
  process.exit(1);
});
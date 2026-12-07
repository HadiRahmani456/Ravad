import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { checkPassword, hashPassword } from '../src/auth.js';
import { day, dayInTehran, id } from '../src/rules.js';

test('password hash fits SQL storage and verifies without storing the password',async()=>{
  const secret='test-only-password-235';
  const encoded=await hashPassword(secret);
  assert.equal(encoded.length,161);
  assert.ok(await checkPassword(secret,encoded));
  assert.equal(await checkPassword('wrong-password',encoded),false);
});
test('strict dates, valid IDs, and Tehran date rollover',()=>{
  assert.equal(day('2024-02-29'),'2024-02-29');
  assert.throws(()=>day('2025-02-29'));
  assert.throws(()=>id('3.5'));
  assert.equal(dayInTehran(new Date('2025-04-03T21:30:00Z')),'2025-04-04');
});
test('HTTP role gates, login and protected write requests',async()=>{
  const password='test-only-password-235';
  const users=Object.fromEntries(['admin','manager','employee'].map((role,i)=>[role,{id:i+1,name:role,username:role,role}]));
  const hash=await hashPassword(password), sessions=new Map();
  const db={async query(sql,args){
    if(sql.includes('WHERE username=@name')) return {recordset:users[args.name]?[{...users[args.name],passwordHash:hash}]:[]};
    if(sql.includes('INSERT dbo.WL_Sessions')) {sessions.set(args.token,Object.values(users).find(u=>u.id===args.id));return {};}
    if(sql.includes('JOIN dbo.WL_Users u ON u.id=s.userId')) {const user=sessions.get(args.token);return {recordset:user?[user]:[]};}
    if(sql.startsWith('DELETE dbo.WL_Sessions')) {sessions.delete(args.token);return {};}
    if(sql.includes('FROM dbo.WL_Users ORDER BY')) return {recordset:Object.values(users)};
    if(sql.includes('FROM dbo.WL_Work WHERE userId=@me')) return {recordset:[]};
    throw new Error(`Unexpected query: ${sql}`);
  }};
  const server=createApp(db).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  const get=(path,cookie)=>fetch(base+path,{headers:cookie?{cookie}:{}});
  const post=(path,body,cookie)=>fetch(base+path,{method:'POST',headers:{'X-Worklog':'1','Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});
  try {
    assert.equal((await get('/me')).status,401);
    assert.equal((await fetch(base+'/login',{method:'POST'})).status,403);
    assert.equal((await post('/login',{username:'admin',password:'bad'})).status,401);
    for(const role of Object.keys(users)) {
      const response=await post('/login',{username:role,password});
      assert.equal(response.status,200);
      assert.equal((await response.json()).role,role);
      const setCookie=response.headers.get('set-cookie');
      assert.match(setCookie,/HttpOnly/i);
      const cookie=setCookie.split(';')[0];
      assert.equal((await get('/admin/users',cookie)).status,role==='admin'?200:403);
      assert.equal((await get('/timer',cookie)).status,role==='employee'?200:403);
      assert.equal((await post('/tasks',{},cookie)).status,role==='employee'?403:400);
      assert.equal((await get('/reports?from=2025-02-30',cookie)).status,400);
      assert.equal((await post('/logout',{},cookie)).status,200);
      assert.equal((await get('/me',cookie)).status,401);
    }
  } finally {await new Promise(resolve=>server.close(resolve));}
});

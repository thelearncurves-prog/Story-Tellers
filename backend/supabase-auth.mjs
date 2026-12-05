import {accountJSON,boundedBytes} from './accounts.mjs';
import {digestHex,randomHex} from './mobile.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export async function supabaseMobileSession(req,env,fetchImpl){
 if(req.method!=='POST')return accountJSON({error:'Method not allowed.'},405);
 if(!env.DB||!env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')||
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL||'')){
  return accountJSON({error:'Email sign-in is unavailable.'},503);
 }
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))return accountJSON({error:'Invalid sign-in request.'},415);
 let access;
 try {const data=JSON.parse(new TextDecoder().decode(await boundedBytes(req,8500)));access=data?.access_token;}
 catch {return accountJSON({error:'Invalid sign-in request.'},400);}
 if(typeof access!=='string'||access.length>8000||!JWT.test(access))return accountJSON({error:'Sign in again to continue.'},401);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 let user;
 try{
  const opts={headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+access},redirect:'manual',signal:controller.signal};
  const url=env.SUPABASE_URL+'/auth/v1/user';
  const response=await (fetchImpl?fetchImpl(url,opts):globalThis.fetch(url,opts));
  if(!response.ok)return accountJSON({error:response.status>=500||response.status===429?'Email sign-in is temporarily unavailable.':'Sign in again to continue.'},response.status>=500||response.status===429?503:401);
  user=await response.json();
 }catch{return accountJSON({error:'Email sign-in is temporarily unavailable.'},503);}
 finally{clearTimeout(timer);}
 if(!UUID.test(user?.id||'')||user?.is_anonymous===true||!user?.email||!user?.email_confirmed_at||user?.role!=='authenticated'){
  return accountJSON({error:'Confirm your email before signing in.'},403);
 }
 const now=Date.now();
 // Claims are only consulted for the expiry after this project's Auth service authenticated the token.
 let supabaseExp;
 try {let payload=access.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');payload+= '='.repeat((4-payload.length%4)%4);supabaseExp=JSON.parse(atob(payload)).exp*1000;}
 catch {return accountJSON({error:'Sign in again to continue.'},401);}
 const expires=Math.min(now+45*60000,supabaseExp);
 if(!Number.isFinite(expires)||expires<=now+10000)return accountJSON({error:'Refresh your sign-in and try again.'},401);
 const account=await digestHex('supabase:'+env.SUPABASE_URL+':'+user.id.toLowerCase()),token=randomHex();
 try{
  await env.DB.batch([
   env.DB.prepare('DELETE FROM mobile_sessions WHERE expires<=?').bind(now),
   env.DB.prepare('INSERT INTO mobile_sessions(token_hash,account,expires) VALUES(?,?,?)').bind(await digestHex(token),account,expires)
  ]);
 }catch{return accountJSON({error:'Could not open your notebook right now.'},503);}
 return accountJSON({token,account,expires,storage:!!env.BUCKET});
}

export function emailConfirmed(){
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Return to Story Tellers</title><style>body{background:#f4e9da;color:#231717;font:18px/1.6 system-ui;padding:2rem;max-width:35rem;margin:8vh auto}h1{font-family:Georgia,serif}</style><h1>Story Tellers</h1><p>Return to the Android app and sign in with your email and password. If confirmation didn’t go through or the link expired, request a new one in the app.</p><script>history.replaceState(null,"",location.pathname)</script></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
}

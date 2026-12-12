import {recovery,passwordRecord} from '../../lib/recovery.js';
import {createSession} from './auth/totp/_utils.js';

export async function onRequestPost({request,env}) {
  const body=await request.json().catch(()=>null);
  const email=String(body?.email||'').trim().toLowerCase();
  const admins=(await env.DB.prepare("SELECT id,email FROM admin_users WHERE role='admin' LIMIT 2").all()).results;
  // With multiple admins the deployment must explicitly designate the recovery owner.
  const owner=String(env.RECOVERY_ADMIN_EMAIL|| (admins.length===1?admins[0].email:'info@masscom.co.in')).trim().toLowerCase();
  if(!email||email!==owner) return Response.json({error:'Check the recovery administrator email.'},{status:400});
  const admin=await env.DB.prepare("SELECT id FROM admin_users WHERE email=? AND role='admin'").bind(email).first();
  if(!admin) return Response.json({error:'Recovery unavailable'},{status:403});
  return recovery(request,env,env.DB,body,admin.id,()=>createSession(env,admin.id,'admin'),async password=>{
    const [result]=await env.DB.batch([
      env.DB.prepare("UPDATE admin_users SET password_hash=? WHERE id=? AND role='admin'").bind(await passwordRecord(password),admin.id),
      env.DB.prepare('DELETE FROM admin_sessions WHERE admin_id=?').bind(admin.id),
      env.DB.prepare('DELETE FROM login_attempts WHERE identifier=?').bind('email:'+email)
    ]);
    return result.meta.changes?Response.json({ok:true}):Response.json({error:'Reset failed'},{status:409});
  });
}

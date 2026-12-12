import {useState} from 'react';

export default function AdminRecovery({email,initialPurpose='login'}:{email:string;initialPurpose?:'login'|'reset'}) {
  const [purpose,setPurpose]=useState<'login'|'reset'>(initialPurpose);
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [code,setCode]=useState('');
  const [password,setPassword]=useState('');
  const [repeat,setRepeat]=useState('');
  function clear(){
    setCode('');setPassword('');setRepeat('');setSent(false);setNotice('');
  }
  async function run(action:'send'|'verify'){
    if(!email.trim())return setNotice('Enter your admin email above.');
    if(action==='verify'&&purpose==='reset'&&password!==repeat)return setNotice('Passwords do not match.');
    setBusy(true);
    try{
      const res=await fetch('/api/wa-recovery',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email,purpose,action,...(action==='verify'?{code,password}:{})})});
      const data=await res.json().catch(()=>null);
      if(!data || (res.ok && !(data.ok || data.success)))throw Error('Unexpected server response (HTTP '+res.status+'). Please try again.');
      if(!res.ok)throw Error(data.error||'Try again.');
      clear();
      if(action==='send'){
        setSent(true);setNotice('Check your registered WhatsApp number. Code valid for 5 minutes.');
      }else if(purpose==='reset')setNotice('Password changed. Sign in with the new password.');
      else window.location.assign('/');
    }catch(err){setNotice(err instanceof Error?err.message:'Try again.')}
    finally{setBusy(false)}
  }
  const field='block w-full rounded p-2 bg-white text-black';
  return <div className="mt-4 text-white space-y-3">
    <p className="text-sm text-gray-200">Receive a one-time sign-in code or reset your password using the code sent to the registered WhatsApp number.</p>
    <fieldset disabled={busy} className="mt-3 space-y-3">
      <select className={field} aria-label="Emergency access" value={purpose} onChange={e=>{clear();setPurpose(e.target.value)}}>
        <option value="login">Sign in with WhatsApp code</option><option value="reset">Forgot password</option>
      </select>
      <button type="button" className="underline" onClick={()=>run('send')}>Send WhatsApp code</button>
      <p role="status">{notice}</p>
      {sent&&<>
        <input className={field} aria-label="WhatsApp code" placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/>
        {purpose==='reset'&&<>
          <input className={field} type="password" autoComplete="new-password" placeholder="New password (8–20 characters)" maxLength={20} value={password} onChange={e=>setPassword(e.target.value)}/>
          <input className={field} type="password" autoComplete="new-password" placeholder="Repeat password" maxLength={20} value={repeat} onChange={e=>setRepeat(e.target.value)}/>
        </>}
        <button type="button" className="underline" onClick={()=>run('verify')}>Verify and continue</button>
      </>}
    </fieldset>
  </div>
}

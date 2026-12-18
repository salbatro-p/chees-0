import React,{useEffect,useRef,useState} from 'react';
import {Brand,Piece,useAppearance} from './appearance.tsx';
import {KEY} from './appearance-model.ts';
import {createBackup,parseBackup,describe,canonical,PORTABLE,MAX_BYTES} from './profile-codec.ts';
import type {Backup,Scope,Domain} from './profile-codec.ts';
import {capture,fingerprintRaw,rawSalvage,restoreBackup,deleteProfile,setSyncBase} from './profile-storage.ts';
import {parsePairing,pull,push,seal,unseal,plan,eraseRemote} from './sync-client.ts';
import type {Pairing,Remote,Plan} from './sync-client.ts';
import './data-center.css';
const labels:Record<Domain,string>={game:'المباراة الحالية',academy:'الأكاديمية',notebook:'دفتر الأخطاء',lab:'المختبر',study:'قياس التطور'};
const units:Record<Domain,string>={game:'نقلة',academy:'محاولة مكتملة',notebook:'بطاقة',lab:'محاولة مؤرشفة',study:'قياس مكتمل'};
const planText:Record<Plan,string>={empty_remote:'لا توجد نسخة على الخادم.',identical:'النسختان متطابقتان.',upload:'هذه النسخة المحلية أحدث من آخر نقطة مشتركة.',download:'النسخة على الخادم تغيرت منذ آخر نقطة مشتركة.',conflict:'النسختان مختلفتان ولا يمكن اختيار واحدة تلقائياً.'};
type Counts=Awaited<ReturnType<typeof describe>>;
type Preview={backup:Backup;expected:string;counts:Counts;currentValid:boolean};
type Comparison={pair:Pairing;local:Backup;remote:Remote;cloud:Backup|null;plan:Plan;localCounts:Counts;remoteCounts:Counts|null};
type Confirm='restore'|'delete'|'upload'|'download'|'erase';
const fileSave=(name:string,v:unknown)=>{const blob=new Blob([JSON.stringify(v)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)};
const prettyError=(e:unknown)=>{const v=String(e instanceof Error?e.message:e);return v==='profile_reload_required'?'تغيرت البيانات في تبويب آخر أو اكتمل استرجاع. أعد تحميل الصفحة قبل المتابعة.':v==='profile_snapshot_changed'||v==='sync_remote_conflict'?'تغيرت إحدى النسختين بعد المعاينة. أعد المقارنة؛ لم نسمح بالكتابة فوق التغيير.':v==='sync_unauthorized'?'رمز المشاركة غير صالح أو أُلغي.':v==='sync_decryption_failed'?'تعذر فك تشفير النسخة. تحقق من رمز المشاركة الكامل.':v.startsWith('sync_server_')?'خادم المزامنة غير متاح أو لم يُجهز بعد. بياناتك المحلية باقية.':'تعذرت العملية: '+v};
function List({counts}:{counts:Counts}){return <div className="dc-counts">{counts.map(c=><div key={c.domain}><span>{labels[c.domain]}</span><b>{c.count===null?'لا سجل':c.count+' '+units[c.domain]}{c.detail&&<small className="dc-detail" dir="ltr">{c.detail}</small>}</b></div>)}</div>}
export function DataCenter({onBack}:{onBack:()=>void}){
 const confirmRef=useRef<HTMLDialogElement>(null);
 const {prefs}=useAppearance(),[counts,setCounts]=useState<Counts|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[full,setFull]=useState(false),[preview,setPreview]=useState<Preview|null>(null);
 const [online,setOnline]=useState(navigator.onLine),[persistent,setPersistent]=useState<boolean|null>(null),[code,setCode]=useState(''),[comparison,setComparison]=useState<Comparison|null>(null),[confirmation,setConfirmation]=useState<Confirm|null>(null),[ack,setAck]=useState(false),[deleteDigest,setDeleteDigest]=useState(''),[previewSaved,setPreviewSaved]=useState(false),[syncLocalSaved,setSyncLocalSaved]=useState(false),[syncRemoteSaved,setSyncRemoteSaved]=useState(false),[deleteSaved,setDeleteSaved]=useState(false);
 const working=useRef(false),live=useRef(true);
 async function perform(fn:()=>Promise<void>){if(working.current)return;working.current=true;setBusy(true);setError('');setMessage('');try{await fn()}catch(e){if(live.current)setError(prettyError(e))}finally{working.current=false;if(live.current)setBusy(false)}}
 async function refresh(){const d=await capture('portable');setCounts(await describe(d.data));setPersistent(await navigator.storage?.persisted?.()??null)}
 useEffect(()=>{live.current=true;void perform(refresh);
  const change=()=>setOnline(navigator.onLine);window.addEventListener('online',change);window.addEventListener('offline',change);return()=>{live.current=false;window.removeEventListener('online',change);window.removeEventListener('offline',change)}
 },[]);
 function request(action:Confirm){setConfirmation(action);setAck(false)}
 async function save(scope:Scope){const x=await capture(scope),b=await createBackup(x.data,scope);fileSave('atelier-'+scope+'.atelier-backup.json',b);setMessage('تم إنشاء ملف النسخة؛ تحقق من حفظه في جهازك.')}
 async function importFile(f:File){if(f.size>MAX_BYTES+1024)throw Error('backup_size');const b=await parseBackup(await f.text());let currentValid=true;const expected=await fingerprintRaw(b.scope);try{await capture(b.scope)}catch{currentValid=false}setPreview({backup:b,expected,counts:await describe(b.data),currentValid});setPreviewSaved(false);setMessage('تم التحقق من سلامة الملف. لم تُستبدل أي بيانات.')}
 async function compare(){
  const pair=parsePairing(code),l=await capture('portable'),local=await createBackup(l.data,'portable'),remote=await pull(pair),cloud=remote.box?await unseal(pair,remote.box):null;
  const decision=plan(local.digest,cloud?.digest??null,l.base?.account===pair.account?l.base.digest:null);
  const result:Comparison={pair,local,remote,cloud,plan:decision,localCounts:await describe(local.data),remoteCounts:cloud?await describe(cloud.data):null};
  setComparison(result);setSyncLocalSaved(false);setSyncRemoteSaved(false);
  if(decision==='identical'){await setSyncBase({account:pair.account,digest:local.digest,revision:remote.revision});setMessage('النسختان متطابقتان؛ لا حاجة إلى رفع أو استبدال.')}
 }
 const reload=()=>location.reload();
 async function execute(){
  if(!ack||!confirmation)return;
  if(confirmation==='restore'&&preview){await restoreBackup(preview.backup,preview.expected);reload();return}
  if(confirmation==='delete'){await deleteProfile(deleteDigest);try{localStorage.removeItem(KEY)}catch{}reload();return}
  const c=comparison;if(!c)throw Error('sync_no_preview');
  if(confirmation==='upload'){
   const now=await capture('portable');if(now.digest!==c.local.digest)throw Error('profile_snapshot_changed');
   const revision=await push(c.pair,c.remote.revision,await seal(c.pair,c.local.data));
   await setSyncBase({account:c.pair.account,digest:c.local.digest,revision});
   setComparison(null);const after=await capture('portable');setMessage(after.digest===c.local.digest?'تم رفع النسخة المشفرة والتحقق من مراجعتها.':'تم رفع النسخة التي عاينتها؛ توجد تغييرات محلية جديدة. أعد المقارنة.');
  }else if(confirmation==='download'&&c.cloud){
   const remote=await pull(c.pair);if(remote.revision!==c.remote.revision)throw Error('sync_remote_conflict');
   await restoreBackup(c.cloud,c.local.digest,{account:c.pair.account,digest:c.cloud.digest,revision:c.remote.revision});reload();return;
  }else if(confirmation==='erase'){
   await eraseRemote(c.pair,c.remote.revision);setComparison(null);setCode('');setMessage('حُذف الحساب والنسخة من قاعدة الخادم وأُلغي الرمز. بيانات هذا الجهاز لم تُحذف.');
  }
  setConfirmation(null);setAck(false)
 }
 useEffect(()=>{const d=confirmRef.current;if(confirmation&&d&&!d.open)d.showModal()},[confirmation]);
 const localTitle=preview?.currentValid?'احفظ نسختك الحالية أولاً':'الحفظ المحلي غير قابل للتحقق؛ يمكنك حفظ ملف إنقاذ خام';
 const ready=confirmation==='restore'?previewSaved:confirmation==='delete'?deleteSaved:confirmation==='upload'?comparison?.plan!=='conflict'||syncRemoteSaved:confirmation==='download'?syncLocalSaved:confirmation==='erase'?syncRemoteSaved||comparison?.remote.box===null:true;
 const confirmText:Record<Confirm,string>={restore:'استبدال السجلات المحددة في هذه النسخة فقط ثم إعادة تحميل التطبيق.',delete:'حذف بيانات المباراة والأكاديمية والدفتر والمختبر وقياس التطور وتفضيلات هذا الجهاز. لا يؤثر على الخادم أو الملفات التي صدّرتها.',upload:'استبدال نسخة الخادم بالنسخة المحلية التي عاينتها؛ لا يدمج التاريخين.',download:'استبدال السجلات الأربعة المحلية بنسخة الخادم. قياس P07 وتفضيلات الجهاز لا يتغيران.',erase:'حذف حساب المزامنة ونسخته من قاعدة الخادم وإبطال رمز المشاركة. لا يمحو ملفات التصدير أو النسخ التشغيلية الخارجية.'};
 return <div className="app dc" data-theme={prefs.theme}><header className="top"><Brand subtitle="الحفظ والبيانات"/><div className="header-actions"><button disabled={busy} onClick={onBack}>العودة للعب</button></div></header>
 <main className="dc-main"><section className="dc-hero"><div><span className="eyebrow">مركز البيانات</span><h1>حفظ تقدمك. بيدك.</h1><p>اللعب والتعلم محلياً أولاً، مع نسخ احتياطية موثوقة ومزامنة مشفرة اختيارية.</p></div><div className="dc-hero-art" aria-hidden="true"><Piece color="w" kind="r"/><Piece color="b" kind="k"/></div></section>
 <div className="dc-status"><div><span className={'dc-dot '+(online?'on':'')}/><div><b>{online?'الشبكة متاحة حسب المتصفح':'دون اتصال'}</b><small>الاتصال ليس دليلاً على توفر خادم المزامنة</small></div></div><div><span className={'dc-dot '+(counts?'on':'')}/><div><b>{counts?'تم التحقق من السجلات':'لم يتم التحقق بعد'}</b><small>الحفظ على هذا الجهاز</small></div></div><div><div><b>{persistent===true?'تخزين دائم ممنوح':persistent===false?'تخزين قابل للإخلاء':'حالة التخزين غير معروفة'}</b><small>حسب سياسة المتصفح</small></div><button disabled={busy||persistent===true} onClick={()=>void perform(async()=>{const result=await navigator.storage?.persist?.();setPersistent(result??null);setMessage(result?'وافق المتصفح على التخزين الدائم.':'لم يمنح المتصفح التخزين الدائم؛ احتفظ بنسخة خارجية.')})}>طلب حماية التخزين</button></div></div>
 {error&&!confirmation&&<section className="dc-alert" role="alert"><b>{error}</b><div className="dc-actions"><button onClick={reload}>إعادة تحميل الصفحة</button><button disabled={busy} onClick={()=>void perform(refresh)}>إعادة التحقق</button></div></section>}{message&&<p className="dc-message" role="status">{message}</p>}
 <div className="dc-grid"><section className="dc-card"><h2>النسخة المحلية</h2><p>السجلات المحفوظة التي تبقى على الجهاز.</p>{counts?<List counts={counts}/>:<p className="muted">لا توجد قراءة مؤكدة بعد.</p>}
 <label className="dc-check"><input type="checkbox" checked={full} onChange={e=>setFull(e.target.checked)} disabled={busy}/> تضمين قياس P07 الخاص في نسخة محلية كاملة</label><p className="small muted">الملف المحلي قابل للقراءة؛ احفظه في مكان خاص. إعدادات المظهر خاصة بالجهاز.</p>
 <div className="dc-actions"><button className="primary" disabled={busy||!counts} onClick={()=>void perform(()=>save(full?'full':'portable'))}>تصدير نسخة احتياطية</button><label className={'dc-file '+(busy?'disabled':'')}>اختيار نسخة للاسترجاع<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void perform(()=>importFile(f))}}/></label></div>
 {preview&&<div className="dc-preview" data-testid="backup-preview"><h3>نسخة صالحة للاسترجاع</h3><p>{preview.backup.scope==='full'?'نسخة كاملة تشمل P07':'نسخة قابلة للنقل؛ لا تشمل P07'}</p><List counts={preview.counts}/><p>{localTitle}</p><button disabled={busy||previewSaved} onClick={()=>void perform(async()=>{if(preview.currentValid)await save(preview.backup.scope);else fileSave('atelier-salvage-not-importable.json',await rawSalvage());setPreviewSaved(true)})}>{previewSaved?'أُنشئ ملف النسخة الحالية':'احفظ النسخة الحالية'}</button><div className="dc-actions"><button className="primary" disabled={busy||!previewSaved} onClick={()=>request('restore')}>استرجاع النسخة</button><button onClick={()=>{setPreview(null);setPreviewSaved(false)}}>إلغاء المعاينة</button></div></div>}
 </section>
 <section className="dc-card"><h2>مزامنة الأجهزة</h2><p>استخدم الرمز نفسه على أجهزتك عند توفر خادم Atelier الخاص.</p><label className="dc-field">رمز المشاركة<input type="password" aria-label="رمز المشاركة" autoComplete="off" spellCheck={false} dir="ltr" placeholder="ca1.…" value={code} disabled={busy} onChange={e=>{setCode(e.target.value);setComparison(null)}}/></label>
 <p className="small muted">لا يُحفظ الرمز في الجهاز. تشفير AES-GCM؛ أربعة سجلات فقط، ولا تُرسل نتائج دراسة P07 أو تفضيلات الجهاز. لا يوجد رفع تلقائي.</p>
 <div className="dc-actions"><button className="primary" disabled={busy||!code.trim()||!online} onClick={()=>void perform(compare)}>قارن النسختين</button><button disabled={busy||!code} onClick={()=>{setCode('');setComparison(null)}}>إخفاء وإلغاء الرمز</button></div>
 {comparison&&<div className={'dc-preview '+(comparison.plan==='conflict'?'dc-conflict':'')} data-testid="sync-preview"><h3>{planText[comparison.plan]}</h3>{comparison.cloud&&comparison.plan!=='identical'&&<p className="dc-differences" data-testid="sync-differences">السجلات المختلفة: {PORTABLE.filter(k=>canonical(comparison.local.data[k])!==canonical(comparison.cloud!.data[k])).map(k=>labels[k]).join('، ')}</p>}<div className="dc-compare"><div><b>هذا الجهاز</b><List counts={comparison.localCounts}/></div><div><b>الخادم · مراجعة {comparison.remote.revision}</b>{comparison.remoteCounts?<List counts={comparison.remoteCounts}/>:<p>لا توجد نسخة</p>}</div></div>
 <div className="dc-actions"><button disabled={busy} onClick={()=>{fileSave('atelier-local.undeleted.atelier-backup.json',comparison.local);setSyncLocalSaved(true)}}>احفظ النسخة المحلية</button>{comparison.cloud&&<button disabled={busy} onClick={()=>{fileSave('atelier-remote.undeleted.atelier-backup.json',comparison.cloud);setSyncRemoteSaved(true)}}>احفظ نسخة الخادم</button>}</div>
 {comparison.plan==='conflict'&&<p className="small">احتفظ بالنسخة التي ستُستبدل أولاً. لا ندمج مباريات أو محاولات متعارضة تلقائياً.</p>}
 <div className="dc-actions">{['empty_remote','upload','conflict'].includes(comparison.plan)&&<button className="primary" disabled={busy||comparison.plan==='conflict'&&!syncRemoteSaved} onClick={()=>request('upload')}>{comparison.plan==='conflict'?'اعتماد نسخة هذا الجهاز':'رفع النسخة المشفرة'}</button>}{['download','conflict'].includes(comparison.plan)&&<button className="primary" disabled={busy||!syncLocalSaved} onClick={()=>request('download')}>{comparison.plan==='conflict'?'اعتماد نسخة الخادم':'استرجاع نسخة الخادم'}</button>}</div>
 <button className="dc-danger-link" disabled={busy||comparison.remote.box!==null&&!syncRemoteSaved} onClick={()=>request('erase')}>حذف حساب المزامنة من الخادم</button></div>}
 </section></div>
 <section className="dc-card dc-privacy"><h2>الخصوصية والاسترجاع</h2><p>احفظ نسخة خارجية قبل حذف بيانات الجهاز. تستطيع أيضاً إنقاذ سجلات خام عند تعذر فك الحفظ؛ الملف الخام قد يحتوي بيانات قياس P07 الخاصة، وليس نسخة قابلة للاسترجاع تلقائياً.</p><div className="dc-actions"><button disabled={busy} onClick={()=>void perform(async()=>{fileSave('atelier-salvage-not-importable.json',await rawSalvage());setMessage('ملف إنقاذ خام: قد يحتوي بيانات P07 الخاصة.')})}>تصدير ملف إنقاذ خام</button><button className="dc-danger" disabled={busy} onClick={()=>void perform(async()=>{setDeleteDigest(await fingerprintRaw('full'));setDeleteSaved(false);request('delete')})}>حذف بيانات الجهاز</button></div></section>
 {confirmation&&<dialog ref={confirmRef} className="dc-modal" aria-labelledby="dc-confirm-title" onCancel={e=>{e.preventDefault();if(!busy){setConfirmation(null);setAck(false);setError('')}}}><div className="dc-card"><h2 id="dc-confirm-title">تأكيد العملية</h2><p>{confirmText[confirmation]}</p>{error&&<p className="dc-alert" role="alert">{error}</p>}{confirmation==='delete'&&!deleteSaved&&<button disabled={busy} onClick={()=>void perform(async()=>{try{await save('full')}catch{fileSave('atelier-salvage-not-importable.json',await rawSalvage())}setDeleteSaved(true)})}>حفظ ملف قبل الحذف</button>}<label className="dc-check"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)} disabled={busy}/> فهمت الأثر وأوافق على المتابعة.</label><div className="dc-actions"><button className="primary" disabled={busy||!ack||!ready} onClick={()=>void perform(execute)}>تنفيذ العملية</button><button disabled={busy} onClick={()=>{setConfirmation(null);setAck(false);setError('')}}>إلغاء</button></div></div></dialog>}
 </main></div>
}

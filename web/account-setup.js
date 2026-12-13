import './password-visibility.js';
const visibilityStyle=document.createElement('link');visibilityStyle.rel='stylesheet';visibilityStyle.href='/app-features.css';document.head.append(visibilityStyle);
const params=new URLSearchParams(location.hash.slice(1));
const owner=params.get('owner'),reset=params.get('reset'),username=params.get('user');
history.replaceState(null,'',location.pathname);
const form=document.querySelector('#setup-form'),status=document.querySelector('#setup-status');
document.querySelector('#setup-account').textContent=owner?'تفعيل حساب MasterOgway999':username||'';
if(!owner&&!reset){form.hidden=true;status.textContent='خاصك رابط التفعيل الخاص.';}
form.addEventListener('submit',async event=>{
  event.preventDefault();const data=new FormData(form);status.textContent='';
  if(data.get('password')!==data.get('confirm')){status.textContent='كلمات السر ما متطابقينش';return;}
  const button=form.querySelector('button.primary');button.disabled=true;
  try{const response=await fetch(owner?'/api/owner-setup':'/api/password-reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:owner||reset,username,password:data.get('password')})});const result=await response.json();if(!response.ok)throw Error(result.error||'ما تسجلاتش');form.reset();form.hidden=true;status.textContent='تسجلات كلمة السر. رجع للتطبيق، اختار «عندك حساب؟ دخل من هنا» ودخل بكلمة السر الجديدة.';}catch(e){status.textContent=e.message;}finally{button.disabled=false;}
});

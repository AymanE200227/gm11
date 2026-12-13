function enhance(root=document) {
  for(const input of root.querySelectorAll('input[type="password"]')) {
    if(input.closest('.password-field'))continue;
    const field=document.createElement('span');field.className='password-field';
    input.before(field);field.append(input);
    const button=document.createElement('button');button.type='button';button.className='password-toggle';
    button.textContent='نبين';button.setAttribute('aria-label','نبين كلمة السر');button.setAttribute('aria-pressed','false');
    button.addEventListener('click',e=>{
      e.stopPropagation();const visible=input.type==='password';input.type=visible?'text':'password';
      button.textContent=visible?'نخبي':'نبين';button.setAttribute('aria-label',visible?'نخبي كلمة السر':'نبين كلمة السر');button.setAttribute('aria-pressed',String(visible));input.focus();
    });field.append(button);
  }
}
enhance();
new MutationObserver(()=>enhance()).observe(document.body,{childList:true,subtree:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const button of document.querySelectorAll('.password-toggle[aria-pressed="true"]'))button.click();});

export class Groups {
  constructor(lounge) {this.lounge=lounge;}
  async act(button) {
    const l=this.lounge;
    if(button.dataset.newGroup!==undefined) {
      const data=await l.api('/friends');
      const friends=data.profiles.filter(p=>p.relationship==='friend');
      l.dialog.querySelector('.lounge-content').innerHTML=`<form class="group-create"><label>اسم المجموعة<input name="name" minlength="2" maxlength="40" required></label><div class="group-people">${friends.map(p=>`<label><input type="checkbox" name="members" value="${l.esc(p.id)}"><bdi>${l.esc(p.name)}</bdi></label>`).join('') || '<p>زيد صحاب وقبلو الطلب باش تديرو مجموعة.</p>'}</div><button class="primary" ${friends.length?'':'disabled'}>${l.icon('UsersRound')} نفتح المجموعة</button></form>`;
      return true;
    }
    if(button.dataset.groupInfo) {await this.info(button.dataset.groupInfo);return true;}
    if(button.dataset.groupRemove || button.dataset.groupLeave) {
      const id=button.dataset.groupId;
      const label=button.dataset.groupLeave?'نخرج من المجموعة؟':'نحيد هاد اللاعب من المجموعة؟';
      if(!window.confirm(label))return true;
      await l.api(`/groups/${id}`,{action:button.dataset.groupLeave?'leave':'remove',user:button.dataset.groupRemove});
      if(button.dataset.groupLeave)await l.open('groups');else await this.info(id);
      return true;
    }
    return false;
  }
  async info(id) {
    const l=this.lounge;await l.open('groups');const data=await l.api(`/groups/${id}`);
    l.dialog.querySelector('.lounge-content').innerHTML=`<h3>${l.esc(data.name)}</h3><div>${data.members.map(p=>`<div class="group-member"><bdi>${l.esc(p.name)}</bdi>${data.owner===l.getUser().id && p.id!==data.owner?`<button class="icon-button" data-group-remove="${p.id}" data-group-id="${id}" aria-label="نحيد اللاعب">${l.icon('UserMinus')}</button>`:''}</div>`).join('')}</div><button class="primary" data-scope="${id}">${l.icon('MessagesSquare')} نفتح الدردشة</button><button class="text-button" data-group-leave="true" data-group-id="${id}">نخرج من المجموعة</button>`;
  }
  render(data,content) {
    const l=this.lounge;
    const {esc, icon} = l;
    content.innerHTML = `<div class="royal-page-heading"><div><h3>مجموعاتي</h3><p>هضر مع الصحاب مجموعين</p></div>
      <button class="primary" data-new-group>${icon('Plus')} نفتح مجموعة</button></div>
      <div class="group-list">${data.groups.map(group => `
        <article class="group-summary royal-panel">
          <button class="icon-button" data-group-info="${esc(group.id)}" aria-label="شكون فالمجموعة؟">${icon('UsersRound')}</button>
          <button class="group-chat-link" data-scope="${esc(group.id)}"><strong><bdi>${esc(group.name)}</bdi></strong>
            <small><bdi>${l.number(group.count)}</bdi> لعابة · ${esc(group.preview)}</small></button>
          ${group.unread ? `<span class="status">${l.number(group.unread)}</span>` : ''}
        </article>`).join('') || `<div class="social-empty">${icon('UsersRound')}<p>ما عندك حتى مجموعة دابا</p></div>`}</div>`;
  }
}

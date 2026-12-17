export const APP_VERSION = "6.4.9";
let checking=false;
export async function automaticUpdate(endpoint,onAvailable) {
  if(checking || document.hidden || localStorage.getItem('game11-auto-update')==='off')return;
  const key=`game11-update-check:${endpoint}`;
  if(Date.now()-Number(localStorage.getItem(key) || 0)<21600000)return;
  checking=true;
  try {
    const response=await fetch(`${endpoint}/version.json?t=${Date.now()}`,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok)return;
    const release=await response.json();
    if(!/^\d+\.\d+(\.\d+)?$/.test(release.version)||!Number.isInteger(release.versionCode)||release.apkPath!=='/downloads/game11.apk')return;
    localStorage.setItem(key,String(Date.now()));
    const installed=navigator.userAgent.match(/Game11\/([\d.]+)\/(\d+)/);
    const newer=installed?release.versionCode>Number(installed[2]):release.version.localeCompare(APP_VERSION,undefined,{numeric:true})>0;
    if(newer)onAvailable(release);
  }catch {}finally {checking=false;}
}
export async function showUpdate(endpoint, openDialog, icon, esc) {
  openDialog('<h2>تحديث التطبيق</h2><p role="status">كنقلبو على آخر نسخة…</p>');
  const response = await fetch(`${endpoint}/version.json?t=${Date.now()}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("ما قدرناش نلقاو التحديث. عاود جرّب.");
  const release = await response.json();
  if (
    !/^\d+\.\d+(\.\d+)?$/.test(release.version) ||
    !Number.isInteger(release.versionCode) ||
    release.apkPath !== "/downloads/game11.apk"
  )
    throw Error("معلومات التحديث ما صالحةش");
  const native = location.hostname === "app.game11.local";
  const installed = navigator.userAgent.match(/Game11\/([\d.]+)\/(\d+)/);
  const newer = native
    ? release.versionCode > Number(installed?.[2] || 0)
    : release.version !== APP_VERSION;
  const apk = new URL(release.apkPath, endpoint);
  if (
    apk.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(apk.hostname)
  )
    throw Error("تحميل التحديث خاصو HTTPS");
  openDialog(
    `<h2>${newer ? "كاين تحديث جديد" : "عندك آخر نسخة"}</h2><p>لمة مغربية · ${esc(release.version)}</p><div class="update-actions">${native && !newer ? "" : `<a class="primary apk-download" href="${esc(apk.href)}">${icon("Download")} ${native ? "نحمل التحديث" : "تحميل Android"}</a>`}${!native ? `<button class="secondary" data-do="reload-app">${icon("RefreshCw")} نحدث الصفحة</button>` : ""}<button class="text-button" data-do="close">نسد</button></div>${native && newer ? '<p class="muted">من بعد التحميل، فتح الملف باش تثبت التحديث.</p>' : ""}`,
  );
}

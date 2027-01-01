(()=>{const $=id=>document.getElementById(id),L=ESO_LOGIC,I=ESO_I18N,tr=I.tr;let data=ESO_CATALOG,pg=0;const size=30;
function setup(preserve=false){I.setGame(data.language);const sel=$("character");const chosen=preserve?sel.selectedOptions[0]?.textContent:null;sel.replaceChildren();data.characters.forEach((c,j)=>{const o=document.createElement("option");o.value=j;o.textContent=c.name;sel.append(o)});let main=0;const prev=data.characters.findIndex(c=>c.name===chosen);sel.value=prev>=0?prev:main>=0?main:0;const date=new Date(data.timestamp*1000);$("fresh").textContent=data.timestamp?data.server+" · "+tr("Данные сохранены ")+date.toLocaleString(I.lang()):tr("Подключи своё игровое сохранение");pg=0;render()}
function opts(){return {char:Number($("character").value),category:$("category").value,quality:$("quality").value,state:$("state").value,query:$("query").value}}
function render(){const o=opts(),matches=L.select(data,o),pages=Math.max(1,Math.ceil(matches.length/size));pg=Math.min(pg,pages-1);$("count").textContent=tr("Найдено: ")+matches.length.toLocaleString(I.lang());$("page").textContent=(pg+1)+" / "+pages;$("prev").disabled=pg===0;$("next").disabled=pg>=pages-1;const rows=$("rows");rows.replaceChildren();for(const i of matches.slice(pg*size,pg*size+size)){let row=document.createElement("article");row.className="row q"+i.quality;let label=document.createElement("div");label.className="label";label.textContent=i.name;let sub=document.createElement("small");let state=i.category==="style"?i.knowledge:i.knowledge[o.char];sub.textContent=tr(L.cats[i.category])+" · "+tr({K:"Изучено",U:"Не изучено","?":"Нет данных"}[state]||"Нет данных");label.append(sub);let a=document.createElement("a");a.href=L.url(data,i);a.target="_blank";a.rel="noopener noreferrer";a.textContent=tr("Поиск TTC");a.addEventListener("click",e=>{if(globalThis.chrome?.tabs?.query){e.preventDefault();chrome.tabs.query({active:true,currentWindow:true},tabs=>{if(tabs[0]?.id!=null)chrome.tabs.update(tabs[0].id,{url:a.href});else chrome.tabs.create({url:a.href})})}});row.append(label,a);rows.append(row)}if(!matches.length)rows.textContent=tr("Нет предметов по выбранным фильтрам.")}
for(const id of ["character","category","quality","state","query"])$(id).addEventListener(id==="query"?"input":"change",()=>{pg=0;render()});$("prev").onclick=()=>{pg--;render()};$("next").onclick=()=>{pg++;render()};
let handle=null,lastKey="",running=false;
async function loadFile(file){
 if(file.size>20e6)throw Error("Слишком большой файл");
 const txt=await file.text();
 const next=file.name.endsWith(".lua")?L.fromSaved(txt):L.importData(JSON.parse(txt));
 if(next.server===data.server&&next.timestamp<data.timestamp)throw Error("Этот снимок старее уже загруженного");
 data=next;setup(true);
 $("importStatus").textContent=tr("Данные обновлены.");
}
async function check(){
 if(!handle||running||document.hidden)return;
 running=true;
 try{
   if(await handle.queryPermission({mode:"read"})!=="granted"){ $("importStatus").textContent=tr("Нажми «Подключить файл игры» для разрешения чтения.");return }
   const file=await handle.getFile(),key=file.lastModified+":"+file.size;
   if(key!==lastKey){await loadFile(file);lastKey=key;}
 }catch(e){$("importStatus").textContent=tr("Чтение файла: ")+tr(e.message);}finally{running=false}
}
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open("eso-trade-local",1);r.onupgradeneeded=()=>r.result.createObjectStore("files");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function remember(v){try{const d=await db();await new Promise((res,rej)=>{const t=d.transaction("files","readwrite");t.objectStore("files").put(v,"game");t.oncomplete=res;t.onerror=rej});d.close()}catch(e){}}
async function restore(){try{const d=await db(),h=await new Promise((res,rej)=>{const r=d.transaction("files").objectStore("files").get("game");r.onsuccess=()=>res(r.result);r.onerror=rej});d.close();if(h){handle=h;await check();}}catch(e){}}
$("connect").onclick=async()=>{
  try{
    if(handle&&await handle.queryPermission({mode:"read"})!=="granted"){
      if(await handle.requestPermission({mode:"read"})==="granted"){await check();return}
    }
    if(!window.showOpenFilePicker){$("import").click();return}
    const [h]=await window.showOpenFilePicker({id:"eso-trade-knowledge-save",startIn:"documents",multiple:false,types:[{description:"Сохранение ESO",accept:{"text/plain":[".lua"]}}]});
    const file=await h.getFile();
    if(file.name!=="ESOTradeKnowledge.lua")throw Error("Выбери ESOTradeKnowledge.lua");
    await loadFile(file);handle=h;lastKey=file.lastModified+":"+file.size;await remember(h);
    $("importStatus").textContent=tr("Файл подключён. Каталог проверяет локальные изменения автоматически.");
  }catch(e){ if(e.name!=="AbortError"){$("importStatus").textContent=tr(e.message)+tr("; можно использовать импорт вручную.")} }
};
$("import").addEventListener("change",async e=>{try{const file=e.target.files[0];if(file)await loadFile(file)}catch(err){$("importStatus").textContent=tr(err.message)}finally{e.target.value=""}});
window.addEventListener("focus",check);document.addEventListener("visibilitychange",check);
$("uiLanguage").value=I.getPreference();$("uiLanguage").onchange=()=>{I.setPreference($("uiLanguage").value);setup(true)};I.apply();setInterval(check,4000);setup();restore();})();

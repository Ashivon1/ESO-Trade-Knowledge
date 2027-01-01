(function(g){
const cats={recipe:"Рецепт",plan:"Чертёж мебели",motif:"Ремесленный мотив",style:"Страница стиля · аккаунт"};
const norm=s=>String(s).normalize("NFKC").toLocaleLowerCase("ru-RU").replace(/ё/g,"е").trim();
function select(d,opt){return d.items.filter(i=>{
 const state=i.category==="style"?i.knowledge:i.knowledge[opt.char];
 return (opt.category==="all"||i.category===opt.category)&&(opt.quality==="all"||i.quality===Number(opt.quality))&&(opt.state==="all"||state===opt.state)&&norm(opt.query).split(/\s+/).filter(Boolean).every(word=>norm(i.name).includes(word));
}).sort((a,b)=>a.name.localeCompare(b.name,"ru"))}
function url(d,i){if(!["EU","NA"].includes(d.server)||!Number.isInteger(i.ttcId)||i.ttcId<=0)throw Error("Invalid region or ID");return "https://"+(d.server==="EU"?"eu":"us")+".tamrieltradecentre.com/pc/Trade/SearchResult?ItemID="+i.ttcId+"&SortBy=Price&Order=asc"}
function importData(d){
 if(![1,2].includes(d.schema)||!["EU","NA"].includes(d.server)||!Array.isArray(d.characters)||!d.characters.length||!Array.isArray(d.items)||!Array.isArray(d.styles))throw Error("Неверный формат каталога");
 const items=[...d.items,...d.styles].filter(i=>i.marketState==="candidate"&&Array.isArray(i.ttcCandidates)&&i.ttcCandidates.length===1).map(i=>({gameId:i.id,category:i.category,name:i.name,quality:i.category==="style"?0:i.quality,knowledge:i.knowledge,ttcId:i.ttcCandidates[0].itemId}));
 if(!items.length||items.some(i=>!Object.hasOwn(cats,i.category)||typeof i.name!=="string"||!Number.isInteger(i.ttcId)||i.ttcId<=0||typeof i.knowledge!=="string"||(i.category==="style"?!/^[KU?]$/.test(i.knowledge):i.knowledge.length!==d.characters.length||!/^[KU?]+$/.test(i.knowledge))))throw Error("Повреждённые строки каталога");
 return {schema:d.schema,server:d.server,timestamp:d.timestamp,characters:d.characters,items};
}

function fromSaved(text){
 // Read only the literal tables written by ESO; never evaluate Lua as code.
 if(!/^\s*ESOTradeKnowledgeData\s*=\s*\{/.test(text))throw Error("Выбран не файл сохранения ESOTradeKnowledge.lua");
 const sec=name=>{const m=text.match(new RegExp('^    \\["'+name+'"\\]\\s*=\\s*\\{([\\s\\S]*?)^    \\},','m'));if(!m)throw Error("Нет раздела "+name);return m[1]};
 const scalar=name=>{const m=text.match(new RegExp('^    \\["'+name+'"\\]\\s*=\\s*("(?:\\\\.|[^"\\\\])*"|\\d+),','m'));if(!m)throw Error("Нет параметра "+name);return JSON.parse(m[1])};
 const table=name=>Array.from(sec(name).matchAll(/^        \[(\d+)\]\s*=\s*\{([\s\S]*?)^        \},/gm),m=>[Number(m[1]),Object.fromEntries(Array.from(m[2].matchAll(/\["([^"]+)"\]\s*=\s*("(?:\\.|[^"\\])*"|-?\d+|true|false),/g),v=>[v[1],JSON.parse(v[2])]))]).sort((a,b)=>a[0]-b[0]).map((a,i)=>{if(a[0]!==i+1)throw Error("Неполный список "+name);return a[1]});
 if(scalar("schema")!==3||!["EU","NA"].includes(scalar("server")))throw Error("Нужна выгрузка ESO Trade Knowledge 0.3.0 с EU или NA");
 const timestamp=scalar("timestamp"),server=scalar("server");
 const characters=table("characters"),items=table("items"),outfits=table("outfits"),legacy=table("styles");
 if(!characters.length||!items.length||!outfits.length||characters.some(c=>typeof c.name!=="string"||typeof c.id!=="string"))throw Error("Неполный файл");
 if(items.some(i=>typeof i.knowledge!=="string"||i.knowledge.length!==characters.length||!/^[KU?]+$/.test(i.knowledge))||outfits.some(i=>!/^[KU?]$/.test(i.knowledge)))throw Error("Некорректное состояние");
 const im=new Map(items.map(i=>[i.id,i])),om=new Map(outfits.map(i=>[i.id,i]));
 if(im.size!==items.length||om.size!==outfits.length)throw Error("Повторяющиеся ID");
 const market=[],seen=new Map();
 function add(i){
   if(!Number.isInteger(i.ttcId)||i.ttcId<=0||typeof i.name!=="string")return;
   const old=seen.get(i.ttcId);
   if(old===undefined){seen.set(i.ttcId,i);}
   else if(old&&(old.gameId!==i.gameId||old.category!==i.category))seen.set(i.ttcId,false);
 }
 for(const i of items)if(["recipe","plan","motif"].includes(i.category))add({gameId:i.id,category:i.category,name:i.name,quality:i.quality,knowledge:i.knowledge,ttcId:i.ttcId});
 for(const i of outfits)add({gameId:i.id,category:"style",name:i.name,quality:0,knowledge:i.knowledge,ttcId:i.ttcId});
 for(const i of legacy){const o=om.get(i.collectible);if(o)add({gameId:o.id,category:"style",name:o.name,quality:0,knowledge:o.knowledge,ttcId:i.ttcId});}
 for(const i of seen.values())if(i)market.push(i);
 if(!market.length)throw Error("Локальный справочник TTC не готов или нет соответствий");
 return {schema:3,server,timestamp,language:(()=>{try{return scalar("language")}catch{return ""}})(),characters,items:market};
}
g.ESO_LOGIC={cats,select,url,importData,fromSaved};
})(globalThis);
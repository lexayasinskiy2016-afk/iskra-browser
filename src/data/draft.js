(()=>{
// Есть ли на странице то, что пропадёт при выгрузке: набранный текст, выбранный файл или окно входа.
if(window.opener)return true;
const look=d=>{for(const e of d.querySelectorAll('input,textarea')){if(/^(hidden|checkbox|radio|submit|button|reset|search|range|color|image)$/.test(e.type)||/^(q|p|query|text|search|search_query)$/i.test(e.name)||e.disabled||e.readOnly)continue;if(e.value.trim())return true}
for(const e of d.querySelectorAll('[contenteditable]'))if(e.isContentEditable&&e.innerText.trim())return true;
for(const f of d.querySelectorAll('iframe')){let k=null;try{k=f.contentDocument}catch{}if(k&&look(k))return true}return false};
return look(document)})()

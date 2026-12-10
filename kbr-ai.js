/* 空白日 · 共享 AI 设置（文字 / 生图 / 语音），所有小软件共用 */
(function(){
var KEY='kbr_cfg';
var DEF={chat:{url:'',key:'',model:''},img:{url:'',key:'',model:'',size:'1024x1024',same:true,style:'',neg:''},tts:{mode:'sys',url:'',key:'',model:'tts-1',voice:'alloy',voiceF:'nova',voiceM:'onyx',same:true,rate:1},
 apps:{xhs:{ai:true,n:4,img:false,cm:true},drama:{ai:true,n:2,img:false,tts:false},gacha:{ai:true,img:false},wx:{ai:true,n:2,mom:true,img:false}}};
function merge(d,s){var o={};for(var k in d){if(d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k]))o[k]=merge(d[k],(s&&s[k])||{});else o[k]=(s&&s[k]!==undefined)?s[k]:d[k]}return o}
function load(){var c;try{c=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!c){try{var old=JSON.parse(localStorage.getItem('kbr_xhs_api'));if(old&&old.url){c={chat:{url:old.url,key:old.key,model:old.model},apps:{xhs:{n:old.n||4}}}}}catch(e){}}
 return merge(DEF,c||{})}
var K={};
K.cfg=function(){return load()};
K.save=function(c){localStorage.setItem(KEY,JSON.stringify(c))};
function base(u){return String(u||'').trim().replace(/\/+$/,'').replace(/\/(chat\/completions|images\/generations|audio\/speech)$/,'')}
function cred(c,part){var p=c[part];if(part!=='chat'&&p.same)return{url:c.chat.url,key:c.chat.key};return{url:p.url,key:p.key}}
K.hasChat=function(c){c=c||load();return !!(c.chat.url&&c.chat.key&&c.chat.model)};
K.hasImg=function(c){c=c||load();var r=cred(c,'img');return !!(r.url&&r.key&&c.img.model)};
K.hasTts=function(c){c=c||load();if(c.tts.mode==='text')return false;if(c.tts.mode==='sys')return 'speechSynthesis' in window;var r=cred(c,'tts');return !!(r.url&&r.key&&c.tts.model)};
K.app=function(name){return load().apps[name]||{}};
function req(url,key,body,ms,type){
 var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},ms||60000);
 return fetch(base(url)+type,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify(body)})
 .then(function(r){clearTimeout(tm);if(!r.ok)return r.text().then(function(t){throw new Error('HTTP '+r.status+' '+t.slice(0,90))});return r})
 .catch(function(e){clearTimeout(tm);if(e.name==='AbortError')throw new Error('超时');if(/Failed to fetch|Load failed|NetworkError/.test(e.message))throw new Error('连不上（地址不对，或这个接口不允许网页直接调用）');throw e});
}
K.chat=function(msgs,max,c){c=c||load();if(!K.hasChat(c))return Promise.reject(new Error('还没在设置里填文字 API'));
 return req(c.chat.url,c.chat.key,{model:c.chat.model,messages:msgs,max_tokens:max||1500,temperature:1},90000,'/chat/completions').then(function(r){return r.json()})
 .then(function(j){var t=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;if(!t)throw new Error('接口没返回内容');return String(t).replace(/<think>[\s\S]*?<\/think>/g,'').trim()})};
K.json=function(msgs,max){return K.chat(msgs,max).then(function(t){t=t.replace(/```json|```/g,'');var m=t.match(/[\[{][\s\S]*[\]}]/);if(!m)throw new Error('AI 返回格式不对');return JSON.parse(m[0])})};
function shrink(src,max,cb,err){var im=new Image();im.crossOrigin='anonymous';im.onload=function(){try{var s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',.8))}catch(e){err(e)}};im.onerror=err;im.src=src}
K.image=function(prompt,c){c=c||load();if(!K.hasImg(c))return Promise.reject(new Error('还没在设置里填生图 API'));var r=cred(c,'img');
 var st=String(c.img.style||'').trim();var body={model:c.img.model,prompt:(st?st+'，':'')+prompt,n:1};if(c.img.neg)body.negative_prompt=c.img.neg;if(c.img.size)body.size=c.img.size;
 return req(r.url,r.key,body,150000,'/images/generations').then(function(x){return x.json()}).then(function(j){
  var d=(j.data&&j.data[0])||(j.images&&j.images[0])||{};var src=d.b64_json?'data:image/png;base64,'+d.b64_json:(d.url||(typeof d==='string'?d:''));
  if(!src)throw new Error('接口没返回图片');
  return new Promise(function(ok){shrink(src,720,ok,function(){ok(src)})});
 })};
var cur=null;
K.stop=function(){try{speechSynthesis.cancel()}catch(e){}if(cur){try{cur.pause()}catch(e){}cur=null}};
K.speak=function(text,opt,c){opt=opt||{};c=c||load();K.stop();
 return new Promise(function(ok,no){
  if(c.tts.mode==='text')return ok();
  if(c.tts.mode==='sys'){if(!('speechSynthesis' in window))return no(new Error('这台设备不支持系统朗读'));var u=new SpeechSynthesisUtterance(text);u.lang='zh-CN';u.rate=c.tts.rate||1;u.pitch=opt.male?0.8:opt.female?1.25:1;u.onend=ok;u.onerror=function(){ok()};speechSynthesis.speak(u);return}
  var r=cred(c,'tts');if(!(r.url&&r.key&&c.tts.model))return no(new Error('还没在设置里填语音 API'));
  var v=opt.male&&c.tts.voiceM?c.tts.voiceM:opt.female&&c.tts.voiceF?c.tts.voiceF:c.tts.voice;
  req(r.url,r.key,{model:c.tts.model,input:text,voice:v,speed:c.tts.rate||1},60000,'/audio/speech').then(function(x){return x.blob()}).then(function(b){
   var a=new Audio(URL.createObjectURL(b));cur=a;a.onended=function(){cur=null;ok()};a.onerror=function(){ok()};a.play().catch(no);
  }).catch(no);
 })};
K.open=function(page){if(window.top!==window)parent.postMessage('openApp:'+page,'*');else location.href=page};
window.KBR=K;
})();

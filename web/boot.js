// Runs before first paint (not deferred). After an in-app restart, the startup loader covers only the
// content area so the sidebar stays in place; a fresh visit keeps the full branded loader.
try{if(sessionStorage.getItem('ds-soft-reload')){document.documentElement.classList.add('soft-reload');sessionStorage.removeItem('ds-soft-reload');}}catch(error){}
// One motion switch for the whole app, decided before first paint. "calm" keeps every busy indicator alive but
// drops large slides, blurs and glows. It is on when the person asks for it, when the system has animations off
// (usual in Windows remote sessions), or when the browser draws without a graphics card and would stutter.
// "Always animate" in Docs & FAQ overrides the last two.
(()=>{
 const system=matchMedia('(prefers-reduced-motion: reduce)'),root=document.documentElement;
 const saved=()=>{try{return localStorage.getItem('compare-motion')||'system';}catch(error){return 'system';}};
 let software=null;
 const drawsInSoftware=()=>{
  if(software!==null)return software;
  try{
   const gl=document.createElement('canvas').getContext('webgl',{failIfMajorPerformanceCaveat:true});
   if(!gl)return software=true;
   const info=gl.getExtension('WEBGL_debug_renderer_info'),name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
   gl.getExtension('WEBGL_lose_context')?.loseContext();
   return software=/swiftshader|llvmpipe|softpipe|basic render|software|virtualbox|vmware svga/i.test(name);
  }catch(error){return software=false;}
 };
 // "Always animate" also has to switch off the style rules that answer the system setting.
 const answerSystem=on=>{
  for(const sheet of document.styleSheets){let rules;try{rules=sheet.cssRules;}catch(error){continue;}
   for(const rule of rules)if(rule instanceof CSSMediaRule){
    if(/prefers-reduced-motion/.test(rule.media.mediaText))rule.systemMotion=rule.media.mediaText;
    if(rule.systemMotion)rule.media.mediaText=on?rule.systemMotion:'not all';
   }}
 };
 window.applyMotion=()=>{
  const choice=saved(),calm=choice==='reduced'||choice!=='full'&&(system.matches||drawsInSoftware());
  root.classList.toggle('calm-motion',calm);document.body?.classList.toggle('reduce-motion',calm);
  if(system.matches)answerSystem(choice!=='full');
  return calm;
 };
 window.calmMotion=()=>root.classList.contains('calm-motion');
 window.applyMotion();system.addEventListener?.('change',window.applyMotion);
})();

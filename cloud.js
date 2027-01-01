// Optional automatic sync for the website, off until you set it up. Your iPhone Shortcut saves readings to YOUR OWN PRIVATE GitHub repository,
// and this file collects them when the app opens, then wipes the repository. Nothing goes to anyone else.
// The access key is kept only in this browser. It is never put in backups, in this code or in the public app repository.
(function(root){
"use strict";
const LS="h12-cloud",API="https://api.github.com/repos/",FILE=/^h12-.*\.txt$/i;
const load=()=>{try{const x=JSON.parse(localStorage.getItem(LS)||"null");return x&&x.repo&&x.key?x:null}catch(e){return null}};
const fail=code=>{throw {code}};
async function api(c,path,{method="GET",body,raw}={}){let r;
  const stop=new AbortController(),t=setTimeout(()=>stop.abort(),30000);
  try{r=await fetch(API+c.repo+path,{method,cache:"no-store",signal:stop.signal,headers:{Accept:raw?"application/vnd.github.raw+json":"application/vnd.github+json",Authorization:"Bearer "+c.key},body:body?JSON.stringify(body):undefined});
    if(r.status===401)fail("ckey");if(r.status===403||r.status===429)fail(r.headers.get("x-ratelimit-remaining")==="0"?"cbusy":"cperm");if(r.status===404)fail("crepo");if(r.status===409)fail("cempty");if(!r.ok)fail("cfail");
    return raw?await r.text():await r.json()}
  catch(e){throw e&&e.code&&typeof e.code==="string"?e:{code:"coff"}}finally{clearTimeout(t)}}
// refuses a public repository, so health data can't be published by mistake
async function inspect(c){const r=await api(c,"");if(r.private!==true)fail("cpublic");return r.default_branch||"main"}
// this repository gets cleared, so it must be a dedicated one: a README and this app's uploads only
const onlyOurs=tree=>{if(tree.some(x=>!(x.type==="blob"&&(FILE.test(x.path)||/^README(\.md)?$/i.test(x.path)))))fail("cused")};
const Cloud={
  on:()=>!!load(),repo:()=>(load()||{}).repo||"",key:()=>(load()||{}).key||"", // only for "Copy my key", so it can be pasted into your own shortcut
  async connect(repo,key){
    repo=String(repo).trim().replace(/^https?:\/\/github\.com\//i,"").replace(/(\.git)?\/*$/,"");key=String(key).trim();
    if(!/^[\w-]+\/[\w.-]+$/.test(repo))fail("cname");if(!/^github_pat_\w{20,}$/.test(key))fail("ckind"); // only keys that can be limited to one repository
    const c={repo,key};c.branch=await inspect(c);const h=(await api(c,"/git/ref/heads/"+c.branch)).object.sha;onlyOurs((await api(c,"/git/trees/"+h)).tree||[]);localStorage.setItem(LS,JSON.stringify(c))},
  off(){try{localStorage.removeItem(LS)}catch(e){}},
  // oldest first, so newer readings win
  async pull(){const c=load();if(!c)fail("crepo");c.branch=await inspect(c);const head=(await api(c,"/git/ref/heads/"+c.branch)).object.sha,tree=(await api(c,"/git/trees/"+head)).tree||[];onlyOurs(tree);
    const l=tree.filter(x=>x.type==="blob"&&FILE.test(x.path)).sort((a,b)=>a.path<b.path?-1:1).slice(-40),files=[];for(const x of l)files.push({name:x.path,text:await api(c,"/git/blobs/"+x.sha,{raw:true})});
    return {c,head,files}},
  // replaces the repository's contents and history with one empty start, unless something new arrived meanwhile
  async wipe({c,head}){if((await api(c,"/git/ref/heads/"+c.branch)).object.sha!==head)return false;
    const t=await api(c,"/git/trees",{method:"POST",body:{tree:[{path:"README.md",mode:"100644",type:"blob",content:"Private drop box for Hypertrophy 12. Readings are cleared from here after the app collects them.\n"}]}});
    const m=await api(c,"/git/commits",{method:"POST",body:{message:"Cleared after sync",tree:t.sha,parents:[]}});
    await api(c,"/git/refs/heads/"+c.branch,{method:"PATCH",body:{sha:m.sha,force:true}});return true}
};
root.H12Cloud=Cloud;
})(window);

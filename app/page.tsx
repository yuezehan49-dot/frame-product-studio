'use client';
import { useEffect, useRef, useState } from 'react';
import { Aperture, Plus, Images, MessageSquare, ChevronDown, Upload, X, Sparkles, Download, Check, LoaderCircle, AlertCircle, ImagePlus, SlidersHorizontal, Maximize2, PanelLeftClose, CheckCheck, RotateCcw, Minus, Flower2 } from 'lucide-react';
import { compressImage } from '@/lib/compress';

type ResultImage = {id:number;width?:number;height?:number;url:string;downloadUrl:string;bytes:number};
type Job = {id:string;createdAt:number;status:'running'|'done'|'error';ratio:string;scene:string;count:number;prompt:string;steps:{id:string;title:string;status:string}[];images:ResultImage[];error?:string;warning?:string;recoverable?:boolean;elapsed:number;originalUrl:string;answer?:string};
const ratios=['1:1','3:4','4:3','2:3','3:2','16:9','9:16'];
const scenes=['两种都要','纯商品展示场景','人机交互场景'];
const suggestions=['自然光，干净的高级感','杂志封面，光影有张力','生活场景，真实又松弛'];
const bytes=(n:number)=>n>=1_000_000?`${(n/1_000_000).toFixed(2)} MB`:`${Math.round(n/1000)} KB`;
function Brand({small=false}:{small?:boolean}) {return <span className={`brand-icon ${small?'small':''}`}><span/><i/></span>;}
function Duration({job}:{job:Job}) {
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{if(job.status!=='running')return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[job.status]);
  const seconds=job.status==='running'?Math.max(0,Math.floor((now-job.createdAt)/1000)):job.elapsed;
  return <span>{Math.floor(seconds/60).toString().padStart(2,'0')}:{(seconds%60).toString().padStart(2,'0')}</span>;
}
export default function Studio() {
  const [jobs,setJobs]=useState<Job[]>([]);
  const [file,setFile]=useState<File|null>(null);
  const [preview,setPreview]=useState('');
  const [originalSize,setOriginalSize]=useState(0);
  const [prompt,setPrompt]=useState('');
  const [ratio,setRatio]=useState('1:1');
  const [scene,setScene]=useState('两种都要');
  const [count,setCount]=useState(2);
  const [processing,setProcessing]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState('');
  const [dragging,setDragging]=useState(false);
  const [mode,setMode]=useState<'create'|'gallery'>('create');
  const [selection,setSelection]=useState<string|null>(null);
  const [freshAfter,setFreshAfter]=useState(0);
  const [lightbox,setLightbox]=useState<ResultImage|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const textarea=useRef<HTMLTextAreaElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const streams=useRef(new Map<string,EventSource>());
  const uploadVersion=useRef(0);
  const busy=processing||submitting||jobs.some(j=>j.status==='running');
  const visible=selection?jobs.filter(j=>j.id===selection):jobs.filter(j=>j.createdAt>=freshAfter);
  const total=jobs.reduce((sum,j)=>sum+j.images.length,0);

  function upsert(job:Job) {setJobs(old=>old.some(j=>j.id===job.id)?old.map(j=>j.id===job.id?job:j):[...old,job]);}
  function watch(job:Job) {
    if(job.status!=='running'||streams.current.has(job.id))return;
    const stream=new EventSource(`/api/jobs/${job.id}/events`);streams.current.set(job.id,stream);
    stream.onmessage=(event)=>{
      const next=JSON.parse(event.data) as Job;upsert(next);
      if(next.status!=='running'){stream.close();streams.current.delete(job.id);}
    };
    stream.onerror=()=>{
      // EventSource reconnects to the same job; it never submits another generation.
      if(stream.readyState===EventSource.CLOSED) streams.current.delete(job.id);
    };
  }
  useEffect(()=>{
    fetch('/api/jobs').then(r=>{if(!r.ok)throw new Error();return r.json();}).then(data=>{const result=data as {jobs:Job[]};setJobs(result.jobs);result.jobs.forEach(watch);}).catch(()=>setError('本地服务未连接，请确认已运行 npm run dev。'));
    return()=>{streams.current.forEach(s=>s.close());streams.current.clear();};
  },[]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  useEffect(()=>{if(lightbox)dialog.current?.showModal();else dialog.current?.close();},[lightbox]);

  async function chooseFile(next?:File) {
    if(!next||busy)return;
    const version=++uploadVersion.current;setProcessing(true);setError('');
    try {
      const compressed=await compressImage(next);
      if(version!==uploadVersion.current)return;
      setFile(compressed);setOriginalSize(next.size);setPreview(URL.createObjectURL(compressed));
    } catch(e){setError(e instanceof Error?e.message:'图片处理失败，请重试。');}
    finally {if(version===uploadVersion.current)setProcessing(false);if(input.current)input.current.value='';}
  }
  async function useSample() {
    try{const r=await fetch('/assets/product-reference.jpg');if(!r.ok)throw new Error();await chooseFile(new File([await r.blob()],'口红_副本.jpg',{type:'image/jpeg'}));}
    catch{setError('示例商品图读取失败，请手动上传。');}
  }
  function newCreation() {
    if(busy)return;
    setMode('create');setSelection(null);setFreshAfter(Date.now());setFile(null);setPreview('');setPrompt('');setError('');textarea.current?.focus();
  }
  async function submit(event:React.FormEvent) {
    event.preventDefault();if(busy)return;if(!file){setError('先上传一张商品图，就可以开始创作。');input.current?.click();return;}
    setSubmitting(true);setError('');setSelection(null);setMode('create');
    try {
      const form=new FormData();form.append('image',file);form.append('ratio',ratio);form.append('scene',scene);form.append('count',String(count));form.append('prompt',prompt);
      const r=await fetch('/api/jobs',{method:'POST',body:form});
      const data=await r.json() as Job & {error?:string};if(!r.ok)throw new Error(data.error||'提交失败，请重试。');
      upsert(data);watch(data);setPrompt('');
      setTimeout(()=>document.getElementById(`job-${data.id}`)?.scrollIntoView({behavior:'smooth',block:'start'}),100);
    } catch(e){setError(e instanceof Error?e.message:'网络连接失败，请检查本地服务后重试。');}
    finally {setSubmitting(false);}
  }
  async function recover(job:Job) {
    if(busy)return;setSubmitting(true);setError('');
    try {
      const response=await fetch('/api/jobs/'+job.id+'/recover',{method:'POST'});
      const data=await response.json() as Job & {error?:string};
      if(!response.ok)throw new Error(data.error||'恢复失败，请稍后重试。');
      upsert(data);watch(data);
    }catch(e){setError(e instanceof Error?e.message:'恢复失败。');}
    finally{setSubmitting(false);}
  }
  async function reuse(job:Job) {
    if(busy)return;setRatio(job.ratio);setScene(job.scene);setCount(job.count);setPrompt(job.prompt);setMode('create');
    try {const r=await fetch(job.originalUrl);if(!r.ok)throw new Error();await chooseFile(new File([await r.blob()],'product.jpg',{type:'image/jpeg'}));textarea.current?.focus();}
    catch{setError('无法读取原图，请重新上传。');}
  }
  function ImageWall({job}:{job:Job}) {
    return <div className={`image-wall count-${job.images.length}`}>{job.images.map((img,index)=><figure key={img.id} className="result-image">
      <button className="image-open" onClick={()=>setLightbox(img)} aria-label={`放大查看图片 ${index+1}`} style={{aspectRatio:job.ratio.replace(':','/')}}><img src={img.url} alt={`生成的商品场景图 ${index+1}`} loading="lazy"/><span className="expand-icon"><Maximize2 size={17}/></span></button>
      <figcaption><span>场景 {String(index+1).padStart(2,'0')}<small>{img.width&&img.height?`${img.width} × ${img.height}`:job.ratio} · {bytes(img.bytes)}</small></span><a className="download" href={img.downloadUrl} download aria-label={`下载图片 ${index+1}`}><Download size={17}/><span>下载</span></a></figcaption>
    </figure>)}</div>;
  }
  return <div className="studio-shell">
    <aside className="sidebar">
      <a className="logo" href="/" aria-label="Frame 首页"><Brand/><span>frame<span className="logo-period">.</span></span></a>
      <button className="new-button" onClick={newCreation} disabled={busy}><Plus size={18}/>新建创作</button>
      <div className="nav-label">工作空间</div>
      <nav aria-label="主导航">
        <button className={`nav-item ${mode==='create'?'active':''}`} onClick={()=>setMode('create')}><Sparkles size={18}/>商品图 Agent<span className="nav-new">AI</span></button>
        <button className={`nav-item ${mode==='gallery'?'active':''}`} onClick={()=>setMode('gallery')}><Images size={18}/>我的作品<span className="nav-count">{total}</span></button>
      </nav>
      <div className="history-heading"><span className="nav-label">最近创作</span><MessageSquare size={14}/></div>
      <div className="history-list">{jobs.length?[...jobs].reverse().slice(0,8).map(job=><button key={job.id} className={`history-item ${selection===job.id?'selected':''}`} onClick={()=>{setMode('create');setSelection(job.id);}}><img src={job.originalUrl} alt=""/><span>{job.prompt||'商品场景创作'}<small>{job.status==='running'?'正在生成':job.status==='error'?'生成未完成':`${job.images.length} 张图片 · ${job.ratio}`}</small></span>{job.status==='running'&&<LoaderCircle size={13} className="spin"/>}</button>):<p className="history-empty">下一个好创意，从这里开始。</p>}</div>
      <div className="sidebar-bottom"><div className="workspace-avatar">F</div><div><strong>我的创作空间</strong><span>LOCAL WORKSPACE</span></div><span className="workspace-status" title="本地工作空间"/></div>
    </aside>

    <div className="main-shell">
      <header className="topbar"><div><span className="mobile-logo"><Brand small/></span><span className="breadcrumb">工作空间</span><span className="breadcrumb-separator">/</span><strong>{mode==='create'?'商品图 Agent':'我的作品'}</strong><span className="beta-tag">BETA</span></div><span className="topbar-note"><span/>专注创作，剩下的交给 AI</span></header>
      <main className={`main-content ${visible.length?'has-chat':''}`}>
        {mode==='gallery'?<section className="gallery-page"><div className="section-eyebrow">YOUR CREATIVE COLLECTION</div><h1>让好作品，被看见<span>。</span></h1><p className="gallery-subtitle">{total?`这里收藏了你在本次工作空间生成的 ${total} 张商品图。`:'你的商品场景图，会在这里慢慢成集。'}</p>{total?jobs.filter(j=>j.images.length).slice().reverse().map(job=><section className="gallery-group" key={job.id}><div className="gallery-group-heading"><h2>{job.prompt||'商品场景创作'}</h2><span>{new Date(job.createdAt).toLocaleDateString('zh-CN')} · {job.scene}</span></div><ImageWall job={job}/></section>):<div className="empty-gallery"><Images size={40}/><h2>每件商品，都值得一张好照片</h2><button className="primary-button" onClick={()=>setMode('create')}>开始第一组创作</button></div>}</section>:<>
          {!visible.length&&<section className="welcome">
            <div className="welcome-copy"><div className="section-eyebrow"><span/>PRODUCT IMAGE STUDIO</div><h1>一张商品图，<br/>无限种<span className="serif-accent">可能。</span></h1><p>把你的商品交给 Frame。<br/>从纯粹的产品展示，到有温度的使用场景。</p><div className="welcome-signature"><span className="mini-star">✳</span><span>你的随身 AI 摄影工作室</span></div></div>
            <div className="welcome-art" aria-label="商品参考图展示"><div className="art-grid"/><div className="back-photo"/><div className="sample-photo"><img src="/assets/product-reference.jpg" alt="玫瑰金红色口红商品参考图"/><span className="photo-tag"><span/>商品参考图</span><div className="photo-bottom"><span>THE EVERYDAY<br/><b>EXTRAORDINARY.</b></span><Aperture size={24}/></div></div><span className="art-sticker"><Sparkles size={16}/>好场景，让商品发光</span><span className="art-spark">✳</span></div>
          </section>}
          {visible.length>0&&<section className="chat-stream" aria-label="创作对话">{visible.map(job=><article className="chat-turn" id={`job-${job.id}`} key={job.id}>
            <div className="user-message"><img src={job.originalUrl} alt="上传的商品参考图"/><div><p>{job.prompt||'帮我为这件商品，创作一组新的场景图。'}</p><div className="request-tags"><span>{job.ratio}</span><span>{job.scene}</span><span>{job.count} 张</span></div></div></div>
            <div className="agent-message"><div className="agent-heading"><Brand small/><strong>Frame</strong><span className="agent-label">商品图 Agent</span><span className="job-duration"><Duration job={job}/></span></div>
              <div className="agent-body"><h2>{job.status==='running'?'正在为你的商品，创造新场景。':job.status==='error'?'这次创作遇到了一点问题。':'你的商品，新的一面。'}</h2>
                {job.status==='running'&&<p className="progress-description">好图片需要一点耐心，通常需要 1–2 分钟。你可以留在这里看它慢慢发生。</p>}
                {job.status==='running'&&<div className="progress-card" aria-live="polite"><div className="progress-current"><div className="progress-orbit"><Aperture size={23} className="slow-spin"/></div><div><strong>{job.steps.findLast(s=>s.status==='running')?.title||'正在准备创作'}</strong><span>已完成 {job.steps.filter(s=>s.status==='done').length} 个步骤 · 生成中</span></div><span className="live-pill">进行中</span></div><div className="indeterminate"><span/></div><details className="step-details"><summary>查看实时步骤<ChevronDown size={14}/></summary><ol>{job.steps.map(s=><li key={s.id} className={s.status}>{s.status==='done'?<Check size={14}/>:s.status==='error'?<AlertCircle size={14}/>:<LoaderCircle size={14} className="spin"/>}<span>{s.title}</span></li>)}</ol></details></div>}
                {job.status==='error'&&<div className="error-card" role="alert"><AlertCircle size={19}/><div><p>{job.error}</p>{job.recoverable&&<button onClick={()=>recover(job)} disabled={busy}><Download size={14}/>重新获取图片（不重复生成）</button>}<button onClick={()=>reuse(job)} disabled={busy}><RotateCcw size={14}/>重新使用这些参数</button></div></div>}
                {job.images.length>0&&<ImageWall job={job}/>}
                {job.warning&&<p className="result-warning"><AlertCircle size={15}/>{job.warning}</p>}
                {job.status==='done'&&<div className="result-footer"><span><CheckCheck size={16}/>已生成 {job.images.length} 张 · 点击图片查看大图</span><button onClick={()=>reuse(job)} disabled={busy}><SlidersHorizontal size={15}/>沿用参数，再创作</button></div>}
              </div>
            </div>
          </article>)}</section>}
          <section className="composer-section">
            {!visible.length&&<div className="composer-heading"><span>从你的商品开始</span><span>一个灵感，就够了</span></div>}
            <form className={`composer ${dragging?'dragging':''}`} onSubmit={submit} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDragging(false);}} onDrop={e=>{e.preventDefault();setDragging(false);chooseFile(e.dataTransfer.files[0]);}}>
              <div className="composer-main">
                <input ref={input} type="file" id="product-upload" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" hidden onChange={e=>chooseFile(e.target.files?.[0])}/>
                {preview?<div className="upload-preview"><button type="button" onClick={()=>input.current?.click()} disabled={busy} aria-label="更换商品图"><img src={preview} alt="待生成的商品图"/></button><button type="button" className="remove-file" aria-label="移除商品图" disabled={busy} onClick={()=>{setFile(null);setPreview('');}}><X size={12}/></button><span className="upload-check"><Check size={11}/></span></div>:<button className="upload-button" type="button" onClick={()=>input.current?.click()} disabled={busy}>{processing?<LoaderCircle size={24} className="spin"/>:<ImagePlus size={25}/>}<span>{processing?'处理图片中':'上传商品图'}</span></button>}
                <div className="prompt-area"><label className="sr-only" htmlFor="creative-prompt">描述你想要的商品场景（可选）</label><textarea id="creative-prompt" ref={textarea} value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={1500} disabled={busy} placeholder="想把商品放进什么场景？说说你的灵感…" rows={2}/><div className="prompt-hint">{processing?<><LoaderCircle size={12} className="spin"/>正在本地压缩图片，稍等一下</>:file?<><Check size={13}/>{file.name} · {bytes(originalSize)} → {bytes(file.size)}</>:<>支持拖拽上传 · 手机照片自动压缩至 3 MB 内</>}</div></div>
              </div>
              <div className="composer-divider"/>
              <div className="composer-toolbar"><div className="parameters"><div className="select-control"><span className="ratio-icon"/><select value={ratio} onChange={e=>setRatio(e.target.value)} disabled={busy} aria-label="图片尺寸">{ratios.map(r=><option key={r}>{r}</option>)}</select><ChevronDown size={13}/></div><div className="select-control scene-select"><Flower2 size={16}/><select value={scene} onChange={e=>setScene(e.target.value)} disabled={busy} aria-label="场景类型">{scenes.map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={13}/></div><div className="count-control" role="group" aria-label="生成数量"><button type="button" onClick={()=>setCount(c=>c-1)} disabled={busy||count<=1} aria-label="减少数量"><Minus size={12}/></button><span>{count} 张</span><button type="button" onClick={()=>setCount(c=>c+1)} disabled={busy||count>=4} aria-label="增加数量"><Plus size={12}/></button></div></div><button className="generate-button" type="submit" disabled={busy}>{busy?<LoaderCircle size={17} className="spin"/>:<Sparkles size={17}/>}<span>{processing?'处理图片':submitting?'正在提交':jobs.some(j=>j.status==='running')?'生成中':'生成'}</span></button></div>
            </form>
            {error&&<div className="form-error" role="alert"><AlertCircle size={15}/>{error}<button onClick={()=>setError('')} aria-label="关闭提示"><X size={14}/></button></div>}
            {!visible.length&&<><div className="suggestions"><span>试试这些灵感</span>{suggestions.map((s,i)=><button key={s} disabled={busy} onClick={()=>{setPrompt(s);textarea.current?.focus();}}>{i===0?'☀':i===1?'◈':'✳'}<span>{s}</span></button>)}</div><button className="sample-link" onClick={useSample} disabled={busy}>还没准备好图片？<span>用这支口红试试看</span></button></>}
            <div className="composer-footnote"><span><Check size={13}/>保留商品特征</span><span><Images size={13}/>多场景创作</span><span><Download size={13}/>单张高清下载</span></div>
          </section>
        </>}
        <footer className="page-footer"><span>MADE FOR YOUR NEXT GREAT SHOT.</span><span>Frame Studio · 商品图 Agent</span></footer>
      </main>
    </div>
    <dialog ref={dialog} className="lightbox" onCancel={()=>setLightbox(null)} onClick={e=>{if(e.target===e.currentTarget)setLightbox(null);}}>{lightbox&&<><button className="lightbox-close" aria-label="关闭大图" onClick={()=>setLightbox(null)}><X size={22}/></button><img src={lightbox.url} alt="生成商品场景大图"/><a className="lightbox-download" href={lightbox.downloadUrl} download><Download size={17}/>下载原图</a></>}</dialog>
  </div>;
}

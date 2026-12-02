import http from 'node:http';
import { normalizeImage } from './image-output.mjs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const BASE = 'https://api.dify.ai/v1';
const RATIOS = ['1:1','3:4','4:3','2:3','3:2','16:9','9:16'];
const SCENES = ['两种都要','纯商品展示场景','人机交互场景'];
const MAX_FILE = 3_000_000;
const dataDir = path.resolve('.local-data');
const sessions = new Map();
const jobs = new Map();
async function persist(job) {
  const {clients, ...saved} = job;
  await writeFile(path.join(dataDir, job.id, 'job.json'), JSON.stringify(saved, null, 2));
}

function json(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
function safeError(error, key) {
  return String(error?.message || '服务暂时不可用，请稍后重试。').replaceAll(key, '[redacted]').replace(/Bearer\s+\S+/gi,'Bearer [redacted]').slice(0, 600);
}
function publicJob(job) {
  return {id:job.id, createdAt:job.createdAt, status:job.status, ratio:job.ratio, scene:job.scene, count:job.count, prompt:job.prompt, steps:job.steps, images:job.images.map(({sha256,...image})=>image), recoverable:!!job.workflowId&&(/下载/.test(job.error||'')||!!job.outputReady), error:job.error, warning:job.warning, elapsed:Math.floor(((job.finishedAt || Date.now())-job.createdAt)/1000), originalUrl:`/api/jobs/${job.id}/original`};
}
function broadcast(job) {
  const data = `data: ${JSON.stringify(publicJob(job))}\n\n`;
  for (const client of job.clients) client.write(data);
}
function step(job, id, title, status = 'running') {
  const existing = job.steps.find(s=>s.id===id);
  if(existing) Object.assign(existing,{title,status});
  else job.steps.push({id,title,status});
  broadcast(job);
}
async function body(req, limit) {
  let size=0; const chunks=[];
  for await(const chunk of req) {size+=chunk.length;if(size>limit) throw new Error('图片超过 3 MB，请重新选择图片。');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
function getImageMime(bytes) {
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff) return 'image/jpeg';
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP') return 'image/webp';
  return null;
}
async function difyFetch(key, endpoint, options={}) {
  const response=await fetch(BASE+endpoint,{...options,headers:{...options.headers,Authorization:`Bearer ${key}`}});
  if(!response.ok) {
    const error=await response.json().catch(()=>({}));
    const message=response.status===401?'Dify API Key 无效，请在服务端重新配置。':response.status===429?'Dify 请求过于频繁或额度不足，请稍后重试。':error.message||`Dify 服务返回 ${response.status}`;
    throw new Error(message);
  }
  return response;
}
async function* events(stream) {
  const reader=stream.getReader(); const decoder=new TextDecoder(); let pending='';
  try {
    while(true) {
      const {done,value}=await reader.read();
      pending+=done?decoder.decode():decoder.decode(value,{stream:true});
      pending=pending.replace(/\r\n/g,'\n');
      let boundary;
      while((boundary=pending.indexOf('\n\n'))!==-1) {
        const frame=pending.slice(0,boundary);pending=pending.slice(boundary+2);
        const raw=frame.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
        if(raw&&raw!=='[DONE]') {try{yield JSON.parse(raw);}catch{}}
      }
      if(done) break;
    }
    if(pending.startsWith('data:')) {try{yield JSON.parse(pending.slice(5));}catch{}}
  } finally {reader.releaseLock();}
}
function collectUrls(value, set, depth=0) {
  if(depth>12||value==null) return;
  if(typeof value==='string') {
    const decoded=value.replace(/&amp;/g,'&').replace(/\\\//g,'/');
    for(const match of decoded.matchAll(/https?:\/\/[^\s<>"'`\\]+/g)) {
      const url=match[0].replace(/[)\]},;。]+$/g,'');
      if(url.length<8000) set.add(url);
    }
  } else if(Array.isArray(value)) value.forEach(v=>collectUrls(v,set,depth+1));
  else if(typeof value==='object') for(const [k,v] of Object.entries(value)) {
    if(!['inputs','prompt','reasoning_content','usage','metadata'].includes(k)) collectUrls(v,set,depth+1);
  }
}
function isPrivateIP(ip) {
  if(ip.includes(':')) return !/^2[0-9a-f]{3}:/i.test(ip) && !/^3[0-9a-f]{3}:/i.test(ip);
  const [a,b]=ip.split('.').map(Number);
  return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19));
}
export async function safeImageFetch(raw, signal, redirects=0) {
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443') throw new Error('不支持的图片地址');
  const host=url.hostname.replace(/^\[|\]$/g,'');
  const addresses=isIP(host)?[{address:host}]:await lookup(host,{all:true});
  // Dify's fixed official upload host may resolve to a local proxy's synthetic IP.
  // TLS still verifies the official hostname; arbitrary result hosts remain restricted.
  if(!addresses.length||(host!=='upload.dify.ai'&&addresses.some(a=>isPrivateIP(a.address)))) throw new Error('不允许访问内部图片地址');
  const response=await fetch(url,{signal,redirect:'manual'});
  if(response.status>=300&&response.status<400) {
    if(redirects>=3) throw new Error('图片地址重定向过多');
    return safeImageFetch(new URL(response.headers.get('location'),url).href,signal,redirects+1);
  }
  if(!response.ok) throw new Error(`图片下载失败 (${response.status})`);
  if(!response.headers.get('content-type')?.startsWith('image/')) throw new Error('返回内容不是图片');
  const reader=response.body.getReader();let size=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>25_000_000){await reader.cancel();throw new Error('生成图片文件过大');}chunks.push(value);}
  const bytes=Buffer.concat(chunks); const mime=getImageMime(bytes);
  if(!mime) throw new Error('返回的图片格式不支持');
  return {bytes,mime};
}
async function saveGeneratedImages(job,key,urls,signal) {
  step(job,'save','正在保存生成图片');
    let saveErrors=0;
    for(const url of [...urls].slice(0,16)) {
      if(job.images.length>=job.count) break;
      try {
        const upstream=await safeImageFetch(url,signal);
        const result=await normalizeImage(upstream.bytes,upstream.mime,job.ratio);
        const sha256=createHash('sha256').update(result.bytes).digest('hex');
        if(job.images.some(image=>image.sha256===sha256)) continue;
        const index=job.images.length;const ext=result.mime==='image/png'?'png':result.mime==='image/webp'?'webp':'jpg';
        const filename=`${index+1}.${ext}`;
        if(result.cropped) await writeFile(path.join(dataDir,job.id,`upstream-${index+1}`),upstream.bytes);
        await writeFile(path.join(dataDir,job.id,filename),result.bytes);
        job.images.push({sha256,width:result.width,height:result.height,cropped:result.cropped,id:index,filename,mime:result.mime,url:`/api/jobs/${job.id}/images/${index}`,downloadUrl:`/api/jobs/${job.id}/images/${index}?download=1`,bytes:result.bytes.length});
        broadcast(job);
      } catch(error) {saveErrors++;job.downloadError=safeError(error,key);}
    }
    if(!job.images.length) throw new Error('生成结果中的图片暂时无法下载，请检查 Dify 输出地址后重试。');
    if(job.images.length<job.count) job.warning=`本次成功获取 ${job.images.length} 张，少于请求的 ${job.count} 张。${saveErrors?'部分图片未能下载。':''}可重新生成。`;
    step(job,'save',`已保存 ${job.images.length} 张图片`,'done');

}
async function recoverImages(job,key) {
  try {
    job.answerText='';
    step(job,'recover','正在取回已有生成结果');
    const response=await difyFetch(key,'/workflows/run/'+job.workflowId,{signal:AbortSignal.timeout(30000)});
    const run=await response.json();
    if(run.status!=='succeeded') throw new Error('Dify 运行尚未成功完成，无法恢复图片。');
    const urls=new Set();collectUrls(run.outputs?.files,urls);collectUrls(run.outputs?.answer,urls);
    job.sourceUrls=[...urls];job.outputReady=true;
    step(job,'recover','已取回生成结果','done');
    await saveGeneratedImages(job,key,urls,AbortSignal.timeout(120000));
    job.status='done';job.error=undefined;
  } catch(error) {job.status='error';job.error=safeError(error,key);}
  finally {job.finishedAt=Date.now();broadcast(job);await persist(job);for(const client of job.clients) client.end();job.clients.clear();}
}
function friendlyNode(title,type) {
  if(type==='start') return '读取商品与创作参数';
  if(type==='answer') return '整理生成结果';
  return String(title||'执行生成步骤').slice(0,100);
}
async function generate(job,key,file) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),10*60*1000);
  try {
    step(job,'upload','上传商品参考图');
    const form=new FormData();form.append('file',new Blob([file],{type:job.mime}),'product.jpg');form.append('user',job.user);
    const upload=await (await difyFetch(key,'/files/upload',{method:'POST',body:form,signal:controller.signal})).json();
    step(job,'upload','商品参考图已上传','done');
    step(job,'connect','正在启动创作流程');
    const reference={type:'image',transfer_method:'local_file',upload_file_id:upload.id};
    const request={inputs:{product_image:reference,ratio:job.ratio,scene:job.scene,count:job.count},query:`请根据上传的商品参考图生成商品场景图。图片比例：${job.ratio}；场景类型：${job.scene}；生成数量：${job.count} 张。请保持商品外观、颜色和包装特征一致。${job.prompt?'补充要求：'+job.prompt:''}`,response_mode:'streaming',user:job.user,auto_generate_name:false};
    const response=await difyFetch(key,'/chat-messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:controller.signal});
    let answer='',hasWorkflow=false,terminal=false;const urls=new Set();
    for await(const event of events(response.body)) {
      const d=event.data||{};
      if(event.event==='workflow_started') {hasWorkflow=true;job.workflowId=event.workflow_run_id;step(job,'connect','创作流程已启动','done');}
      if(event.event==='node_started') step(job,d.id||d.node_id,friendlyNode(d.title,d.node_type));
      if(event.event==='node_finished') {
        step(job,d.id||d.node_id,friendlyNode(d.title,d.node_type),d.status==='failed'?'error':'done');
        if(d.status==='failed') throw new Error(d.error||'生成步骤执行失败，请重试。');
      }
      if(event.event==='message'||event.event==='agent_message') answer+=event.answer||'';
      if(event.event==='message_replace') answer=event.answer||'';
      if(event.event==='message_file'&&event.belongs_to!=='user'&&event.type==='image') collectUrls(event.url,urls);
      if(event.event==='message_end'&&!hasWorkflow) terminal=true;
      if(event.event==='workflow_finished') {
        if(d.status!=='succeeded') throw new Error(d.error||'生成流程未成功完成。');
        collectUrls(d.outputs,urls);terminal=true;
      }
      if(event.event==='error') throw new Error(event.message||'Dify 生成失败');
      if(event.event==='workflow_paused'||event.event==='human_input_required') throw new Error('Dify 流程需要人工确认，请在 Dify 中完成配置后重试。');
    }
    if(!terminal) throw new Error('生成连接意外中断，未收到完成确认。请稍后重试。');
    collectUrls(answer,urls);
    // Keep only final image outputs; do not expose upstream internal reasoning.
    job.answerText='';
    if(!urls.size) throw new Error('Dify 已完成回复，但没有返回可下载的图片。请检查应用的图片生成节点和最终输出。');
    job.outputReady=true;job.sourceUrls=[...urls];
    await saveGeneratedImages(job,key,urls,controller.signal);
    job.status='done';
  } catch(error) {
    job.status='error';job.error=controller.signal.aborted?'生成超过 10 分钟，已停止等待。请检查 Dify 运行记录后重试。':safeError(error,key);
    for(const s of job.steps) if(s.status==='running') s.status='error';
  } finally {
    clearTimeout(timeout);job.finishedAt=Date.now();broadcast(job);
    await persist(job).catch(()=>{});
    await writeFile(path.join(dataDir,job.id,'result.json'),JSON.stringify(publicJob(job),null,2)).catch(()=>{});
    for(const client of job.clients) client.end();job.clients.clear();
  }
}
export async function startStudioServer(key,port=8788) {
  if(!key) throw new Error('缺少服务端 DIFY_API_KEY');
  await mkdir(dataDir,{recursive:true});
  for (const name of await readdir(dataDir)) {
    if (!/^[a-f0-9-]{36}$/.test(name)) continue;
    try {
      const saved=JSON.parse(await readFile(path.join(dataDir,name,'job.json'),'utf8'));
      if(saved.status==='running') {saved.status='error';saved.error='本地服务在生成期间重启，请检查 Dify 记录后重新生成。';saved.finishedAt=Date.now();}
      jobs.set(saved.id,{...saved,clients:new Set()});
    } catch {}
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    try {
      const url=new URL(req.url,'http://localhost');
      if(req.headers.origin&&!['http://localhost:5173','http://127.0.0.1:5173','http://localhost:8788','http://127.0.0.1:8788'].includes(req.headers.origin)) return json(res,403,{error:'请求来源不允许。'});
      let token=String(req.headers.cookie||'').match(/(?:^|;\s*)studio_session=([a-f0-9]{48})(?:;|$)/)?.[1];
      if(!token) {
        token=randomBytes(24).toString('hex');
        res.setHeader('Set-Cookie',`studio_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`);
      }
      if(!sessions.has(token)) sessions.set(token,{user:'studio-'+createHash('sha256').update(token).digest('hex'),lastStart:0});
      const session=sessions.get(token);
      if(url.pathname==='/api/health') return json(res,200,{ok:true,configured:true});
      if(url.pathname==='/api/jobs'&&req.method==='GET') return json(res,200,{jobs:[...jobs.values()].filter(j=>j.user===session.user).sort((a,b)=>a.createdAt-b.createdAt).map(publicJob)});
      if(url.pathname==='/api/jobs'&&req.method==='POST') {
        if([...jobs.values()].some(j=>j.user===session.user&&j.status==='running')) return json(res,409,{error:'上一组图片仍在生成，请稍候。'});
        if(Date.now()-session.lastStart<3000) return json(res,429,{error:'操作过快，请稍后重试。'});
        if([...jobs.values()].filter(j=>j.status==='running').length>=3) return json(res,429,{error:'当前生成任务较多，请稍后重试。'});
        if(Number(req.headers['content-length'])>MAX_FILE+50000) return json(res,413,{error:'图片超过 3 MB，请重新选择。'});
        const raw=await body(req,MAX_FILE+50000);
        const form=await new Request('http://localhost',{method:'POST',body:raw,headers:{'Content-Type':req.headers['content-type']||''}}).formData();
        const file=form.get('image');const ratio=String(form.get('ratio'));const scene=String(form.get('scene'));const count=Number(form.get('count'));const prompt=String(form.get('prompt')||'').trim();
        if(!(file instanceof File)||!file.size||file.size>MAX_FILE) return json(res,400,{error:'请上传一张不超过 3 MB 的商品图。'});
        if(!RATIOS.includes(ratio)||!SCENES.includes(scene)||!Number.isInteger(count)||count<1||count>4||prompt.length>1500) return json(res,400,{error:'生成参数无效，请检查尺寸、场景和数量。'});
        const bytes=Buffer.from(await file.arrayBuffer());const mime=getImageMime(bytes);
        if(!mime) return json(res,415,{error:'请上传 JPG、PNG 或 WebP 图片。'});
        const job={id:randomUUID(),user:session.user,createdAt:Date.now(),status:'running',ratio,scene,count,prompt,mime,steps:[],images:[],clients:new Set()};
        await mkdir(path.join(dataDir,job.id),{recursive:true});await writeFile(path.join(dataDir,job.id,'original'),bytes);
        jobs.set(job.id,job);await persist(job);session.lastStart=Date.now();json(res,202,publicJob(job));void generate(job,key,bytes);return;
      }
      const match=url.pathname.match(/^\/api\/jobs\/([a-f0-9-]{36})(?:\/(events|original|images|recover)(?:\/(\d+))?)?$/);
      if(match) {
        const job=jobs.get(match[1]);
        if(!job||job.user!==session.user) return json(res,404,{error:'找不到这次生成记录。'});
        if(match[2]==='recover'&&req.method==='POST') {
          if(!job.workflowId||job.status!=='error') return json(res,400,{error:'当前任务不需要恢复。'});
          if([...jobs.values()].some(j=>j.user===session.user&&j.status==='running')) return json(res,409,{error:'请等待当前任务完成。'});
          job.status='running';job.error=undefined;job.finishedAt=undefined;
          for(const s of job.steps) if(s.id==='save')s.status='running';
          json(res,202,publicJob(job));void recoverImages(job,key);return;
        }
        if(match[2]==='events') {
          res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
          res.write(`data: ${JSON.stringify(publicJob(job))}\n\n`);
          if(job.status!=='running') return res.end();
          job.clients.add(res);const timer=setInterval(()=>res.write(': ping\n\n'),10000);
          res.on('close',()=>{clearInterval(timer);job.clients.delete(res);});return;
        }
        if(match[2]==='original'||match[2]==='images') {
          const img=job.images[Number(match[3])];
          if(match[2]==='images'&&!img) return json(res,404,{error:'图片不存在。'});
          const original=match[2]==='original';const bytes=await readFile(path.join(dataDir,job.id,original?'original':img.filename));
          res.setHeader('Content-Type',original?job.mime:img.mime);res.setHeader('Cache-Control','private, max-age=3600');
          if(url.searchParams.has('download')) res.setHeader('Content-Disposition',`attachment; filename="product-${job.ratio.replace(':','x')}-${img.filename}"`);
          return res.end(bytes);
        }
        return json(res,200,publicJob(job));
      }
      json(res,404,{error:'接口不存在。'});
    } catch(error){if(!res.headersSent)json(res,400,{error:safeError(error,key)});else res.end();}
  });
  server.requestTimeout=60_000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  console.log(`Studio API ready on http://127.0.0.1:${port}`);
  return server;
}

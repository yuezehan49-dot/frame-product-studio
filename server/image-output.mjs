import sharp from 'sharp';

// Keep as many original pixels as possible while making the requested ratio exact.
// Dify image models can return nearby native sizes (e.g. 768x1344 for 9:16).
export async function normalizeImage(bytes, mime, ratio) {
  const [a,b]=ratio.split(':').map(Number);
  const image=sharp(bytes,{limitInputPixels:60_000_000});
  const meta=await image.metadata();
  const width=meta.width,height=meta.height;
  if(!width||!height)throw new Error('无法读取生成图片尺寸');
  if(width*b===height*a)return {bytes,mime,width,height,cropped:false};
  const unit=Math.floor(Math.min(width/a,height/b));
  if(unit<1)throw new Error('生成图片尺寸无效');
  const targetWidth=unit*a,targetHeight=unit*b;
  const result=await image.extract({left:Math.floor((width-targetWidth)/2),top:Math.floor((height-targetHeight)/2),width:targetWidth,height:targetHeight}).png().toBuffer();
  return {bytes:result,mime:'image/png',width:targetWidth,height:targetHeight,cropped:true};
}

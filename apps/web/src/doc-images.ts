export const DOC_IMAGE_ID=/^[a-zA-Z0-9_-]{1,128}$/;

/** Small raster images only; never store base64 in the shared application state. */
export async function compactDocImage(file:File):Promise<File>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Selecione uma imagem JPG, PNG ou WebP.');
 if(file.size>4*1024*1024)throw new Error('A imagem deve ter até 4 MB antes da redução.');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file)}catch{throw new Error('Não foi possível ler a imagem. Escolha outro arquivo JPG, PNG ou WebP.')}
 try{
  const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');if(!context)throw new Error('Não foi possível reduzir a imagem.');
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Não foi possível preparar a imagem.')),'image/webp',0.82));
  if(blob.size>512*1024)throw new Error('Escolha uma imagem mais simples, com até 512 KB após a redução.');
  return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.webp',{type:'image/webp'});
 }finally{bitmap.close()}
}

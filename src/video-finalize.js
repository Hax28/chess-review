// Rebuild recording container indexes and duration from encoded packets, not timeline estimates.
export async function finalizeRecording(blob,expectedSeconds,signal){
 const {Input,Output,BlobSource,BufferTarget,ALL_FORMATS,Conversion,Mp4OutputFormat,WebMOutputFormat}=await import('mediabunny');
 if(signal?.aborted)throw Error('Video cancelled');
 const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});
 let conversion,verified;
 const abort=()=>{conversion?.cancel().catch(()=>{});};
 signal?.addEventListener('abort',abort,{once:true});
 try{
  const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack();
  if(!video||!audio)throw Error('Recording is missing its video or audio track.');
  const [videoEnd,audioEnd]=await Promise.all([video.computeDuration(),audio.computeDuration()]);
  const tolerance=Math.max(1,expectedSeconds*.025);
  if(!Number.isFinite(videoEnd)||!Number.isFinite(audioEnd)||Math.abs(videoEnd-expectedSeconds)>tolerance||Math.abs(audioEnd-expectedSeconds)>tolerance||Math.abs(videoEnd-audioEnd)>1)throw Error('Recording timestamps do not match the full video timeline. Keep this tab visible and render again.');
  const mp4=blob.type.includes('mp4'),mime=mp4?'video/mp4':'video/webm';
  const target=new BufferTarget(),output=new Output({format:mp4?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat(),target});
  conversion=await Conversion.init({input,output,video:{forceTranscode:false},audio:{forceTranscode:false}});
  if(signal?.aborted)throw Error('Video cancelled');
  if(!conversion.isValid||conversion.discardedTracks.length)throw Error('Could not finalize all recording tracks. Try a different video format.');
  await conversion.execute();
  if(signal?.aborted)throw Error('Video cancelled');
  if(!target.buffer?.byteLength)throw Error('Video finalization returned an empty file.');
  const result=new Blob([target.buffer],{type:mime});
  verified=new Input({source:new BlobSource(result),formats:ALL_FORMATS});
  const [v,a,metadata]=await Promise.all([verified.getPrimaryVideoTrack(),verified.getPrimaryAudioTrack(),verified.getDurationFromMetadata()]);
  if(!v||!a||!Number.isFinite(metadata)||metadata<=0)throw Error('Video metadata is incomplete. Please render again.');
  const actual=await verified.computeDuration();
  if(Math.abs(actual-metadata)>.35||Math.abs(actual-expectedSeconds)>tolerance)throw Error('Video duration metadata did not pass validation.');
  return result;
 }finally{signal?.removeEventListener('abort',abort);verified?.dispose();input.dispose();}
}

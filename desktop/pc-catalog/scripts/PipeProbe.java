import java.io.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.schabi.newpipe.extractor.*;
import org.schabi.newpipe.extractor.downloader.*;
import org.schabi.newpipe.extractor.stream.AudioStream;
import okhttp3.OkHttpClient;
import okhttp3.RequestBody;

public class PipeProbe {
 static String clean(String s){return s==null?"":s.replaceAll("[\\r\\n\\t]"," ");}
 static int score(AudioStream s){
  String fmt=String.valueOf(s.getFormat()).toUpperCase(Locale.ROOT);
  return Math.abs(s.getAverageBitrate()-160)+(fmt.contains("WEBM")||fmt.contains("OPUS")?0:fmt.contains("M4A")?15:1000);
 }
 public static void main(String[] args)throws Exception{
  var output=new PrintStream(System.out,true,java.nio.charset.StandardCharsets.UTF_8);
  System.setOut(System.err);
  var http=new OkHttpClient.Builder().callTimeout(25,TimeUnit.SECONDS).build();
  NewPipe.init(new Downloader(){
   public Response execute(Request r)throws IOException{
    long started=System.nanoTime();
    var q=new okhttp3.Request.Builder().url(r.url());
    r.headers().forEach((k,vs)->vs.forEach(v->q.addHeader(k,v)));
    if(q.build().header("User-Agent")==null)q.header("User-Agent","Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36");
    byte[] data=r.dataToSend();
    q.method(r.httpMethod(),data==null&&!r.httpMethod().equals("POST")?null:RequestBody.create(data==null?new byte[0]:data,(okhttp3.MediaType)null));
    try(var s=http.newCall(q.build()).execute()){
     if(Boolean.getBoolean("timings"))System.err.println(s.request().url().host()+" "+s.request().url().pathSegments().get(0)+" "+s.code()+" "+(System.nanoTime()-started)/1000000);
     return new Response(s.code(),s.message(),s.headers().toMultimap(),s.body()==null?"":s.body().string(),s.request().url().toString());
    }
   }
  });
  var in=new BufferedReader(new InputStreamReader(System.in));
  ServiceList.YouTube.getServiceId();
  output.println("READY");
  // Warm the provider metadata and TLS pool, without selecting a track.
  try{org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper.getClientVersion();}catch(Exception ignored){}
  for(String id;(id=in.readLine())!=null;){
   if(!id.matches("[a-zA-Z0-9_-]{11}"))break;
   try{
    var e=ServiceList.YouTube.getStreamExtractor("https://www.youtube.com/watch?v="+id);
    e.fetchPage();
    var a=e.getAudioStreams().stream().filter(s->s.isUrl()&&s.getContent().startsWith("https://")).min(Comparator.comparingInt(PipeProbe::score)).orElseThrow();
    if(e.getLength()<=0)throw new IOException();
    output.println(a.getContent()+"\t"+e.getLength()+"\t"+a.getAverageBitrate()+"\t"+clean(e.getName())+"\t"+clean(e.getUploaderName()));
   }catch(Throwable ex){output.println("ERR "+ex.getClass().getSimpleName());}
  }
  http.dispatcher().executorService().shutdownNow();http.connectionPool().evictAll();
 }
}

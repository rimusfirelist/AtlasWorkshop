package io.github.rimusfirelist.atlasworkshop;

import android.app.*;
import android.content.*;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.Locale;
import org.json.JSONObject;

/** An offline WebView with an allowlisted asset origin and system document pickers. */
public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final int OPEN=11, SAVE=12;
    private WebView view;
    private ValueCallback<Uri[]> choosing;
    private boolean multiple;
    private volatile boolean dirty;
    private boolean closingBackup;
    private final Files files=new Files();

    private static boolean local(Uri uri) {
        String path=uri.getPath();
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority()) &&
            path!=null && path.matches("/(guide/)?[a-zA-Z0-9_.-]+") && !path.contains("..");
    }
    private WebResourceResponse asset(Uri uri) {
        if(local(uri)){
            String path=uri.getPath().substring(1);
            String ext=path.substring(path.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
            String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if("js".equals(ext))mime="application/javascript";
            if("css".equals(ext))mime="text/css";
            if("svg".equals(ext))mime="image/svg+xml";
            if("webmanifest".equals(ext))mime="application/manifest+json";
            if(mime!=null)try{
                return new WebResourceResponse(mime,mime.startsWith("image/")?null:"UTF-8",getAssets().open("web/"+path));
            }catch(IOException ignored){}
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,new ByteArrayInputStream(new byte[0]));
    }

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xff171a20);
        view=new WebView(this);
        frame.addView(view,new FrameLayout.LayoutParams(-1,-1));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                Insets a=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(a.left,a.top,a.right,a.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                return asset(r.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                return !local(r.getUrl())||r.isForMainFrame();
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(choosing!=null)choosing.onReceiveValue(null);
                choosing=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                multiple=p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE;
                if(multiple)i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
                try{startActivityForResult(i,OPEN);}
                catch(ActivityNotFoundException ex){choosing=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        view.addJavascriptInterface(files,"AtlasFiles");
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
        view.loadUrl("https://"+HOST+"/index.html");
    }
    @Override public void onBackPressed(){back();}
    private void back(){
        view.evaluateJavascript("!!window.atlasTouch?.back()",handled->{
            if("true".equals(handled))return;
            if(closingBackup||files.busy())return;
            if(!dirty){finish();return;}
            new AlertDialog.Builder(this).setTitle("离开绘图室？")
                .setMessage("将未保存的修改备份到「恢复的」后退出？已保存作品不受影响。")
                .setNegativeButton("继续编辑",null).setPositiveButton("备份并退出",(d,w)->{
                    closingBackup=true;
                    view.evaluateJavascript("window.atlasBackupOnExit().then(ok=>AtlasFiles.backupDone(ok))",null);
                }).show();
        });
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK && data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(code==OPEN && choosing!=null){
            ValueCallback<Uri[]> cb=choosing;choosing=null;
            ClipData clip=multiple&&result==RESULT_OK&&data!=null?data.getClipData():null;
            if(clip==null)cb.onReceiveValue(uri==null?null:new Uri[]{uri});
            else{
                java.util.ArrayList<Uri> uris=new java.util.ArrayList<>();
                for(int n=0;n<clip.getItemCount();n++){
                    Uri item=clip.getItemAt(n).getUri();
                    if(item!=null&&"content".equals(item.getScheme()))uris.add(item);
                }
                cb.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));
            }
        }else if(code==SAVE)files.writeTo(uri);
    }
    @Override protected void onDestroy(){
        if(choosing!=null)choosing.onReceiveValue(null);
        files.abort();
        view.removeJavascriptInterface("AtlasFiles");
        view.destroy();
        super.onDestroy();
    }

    /** Only write to a URI returned by ACTION_CREATE_DOCUMENT. No path API. */
    public final class Files {
        private File tmp;
        private OutputStream sink;
        private long left;
        private String filename;
        private boolean picking;
        synchronized boolean busy(){return tmp!=null;}
        @JavascriptInterface public void setDirty(boolean value){dirty=value;}
        @JavascriptInterface public void backupDone(boolean ok){
            runOnUiThread(()->{
                if(!closingBackup||isDestroyed())return;
                closingBackup=false;
                if(ok&&!busy())finish();
                else android.widget.Toast.makeText(MainActivity.this,"备份未完成，请先另存工程。",android.widget.Toast.LENGTH_LONG).show();
            });
        }
        @JavascriptInterface public synchronized boolean begin(String name,long length){
            if(tmp!=null || length<1 || length>512L*1024*1024 || name==null ||
                !name.matches("(?i)[^/\\\\\\p{Cntrl}]{1,240}\\.(atlas|png|svg|asc|json|geojson|csv)"))return false;
            try{
                tmp=File.createTempFile("atlas-export-",".tmp",getCacheDir());
                sink=new BufferedOutputStream(new FileOutputStream(tmp));
                filename=name;left=length;return true;
            }catch(IOException ex){abort();return false;}
        }
        @JavascriptInterface public synchronized boolean part(String encoded){
            if(sink==null||encoded==null||encoded.length()>262144)return false;
            try{
                byte[] part=Base64.decode(encoded,Base64.NO_WRAP);
                if(part.length>left)return false;
                sink.write(part);left-=part.length;return true;
            }catch(IOException|IllegalArgumentException ex){return false;}
        }
        @JavascriptInterface public synchronized boolean finish(){
            if(sink==null||left!=0)return false;
            try{sink.close();sink=null;}catch(IOException ex){return false;}
            picking=true;
            String type=filename.endsWith(".png")?"image/png":filename.endsWith(".svg")?"image/svg+xml":
                filename.endsWith(".csv")?"text/csv":filename.endsWith(".json")?"application/json":"application/octet-stream";
            Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type).putExtra(Intent.EXTRA_TITLE,filename);
            runOnUiThread(()->{
                try{startActivityForResult(intent,SAVE);}
                catch(ActivityNotFoundException ex){complete(false,"找不到文件保存工具");}
            });
            return true;
        }
        @JavascriptInterface public synchronized void abort(){
            if(sink!=null)try{sink.close();}catch(IOException ignored){}
            if(tmp!=null)tmp.delete();
            tmp=null;sink=null;picking=false;
        }
        synchronized void writeTo(Uri destination){
            if(!picking || tmp==null)return;
            if(destination==null){complete(false,"已取消保存");return;}
            final File source=tmp;
            new Thread(()->{
                try(InputStream input=new FileInputStream(source);
                    OutputStream out=getContentResolver().openOutputStream(destination,"wt")){
                    if(out==null)throw new IOException();
                    byte[] buffer=new byte[65536];int n;
                    while((n=input.read(buffer))!=-1)out.write(buffer,0,n);
                }catch(IOException|SecurityException ex){complete(false,"无法写入，请换个位置重试");return;}
                complete(true,"已保存 · "+filename);
            },"Atlas-export").start();
        }
        private void complete(boolean ok,String message){
            abort();
            runOnUiThread(()->{if(!isDestroyed())view.evaluateJavascript(
                "window.atlasWriteResult("+ok+","+JSONObject.quote(message)+")",null);});
        }
    }
}

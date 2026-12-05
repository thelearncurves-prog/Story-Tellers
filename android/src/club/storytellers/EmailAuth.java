package club.storytellers;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

final class EmailAuth {
 static final String URL="https://YOUR_PROJECT_REF.supabase.co";
 static final String PUBLISHABLE="SUPABASE_PUBLISHABLE_KEY";
 static final String CONFIRM="https://first-telling.doubledonweezy.chatgpt.site/mobile/email-confirmed";
 static class Failure extends IOException {
  final int status; final String code;
  Failure(int status,String code,String msg){super(msg);this.status=status;this.code=code;}
 }
 static JSONObject send(String path,JSONObject data,String access) throws Exception {
  HttpURLConnection c=(HttpURLConnection)new URL(URL+"/auth/v1/"+path).openConnection();
  c.setInstanceFollowRedirects(false);c.setRequestMethod("POST");c.setConnectTimeout(12000);c.setReadTimeout(18000);
  c.setRequestProperty("apikey",PUBLISHABLE);c.setRequestProperty("Content-Type","application/json");
  if(access!=null)c.setRequestProperty("Authorization","Bearer "+access);
  c.setDoOutput(true);byte[] body=data.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(body.length);
  try {
   try(OutputStream out=c.getOutputStream()){out.write(body);}
   int status=c.getResponseCode();boolean ok=status>=200&&status<300;
   InputStream input=ok?c.getInputStream():c.getErrorStream();
   byte[] bytes=new byte[0];if(input!=null){try(InputStream in=input){bytes=in.readNBytes(128000);}}
   JSONObject json=new JSONObject();if(bytes.length>0)try{json=new JSONObject(new String(bytes,StandardCharsets.UTF_8));}catch(Exception ignored){}
   if(ok)return json;
   String code=json.optString("error_code");
   String message;
   switch(code){
    case "email_not_confirmed":message="Confirm your email, then sign in again.";break;
    case "invalid_credentials":message="The email or password doesn’t match.";break;
    case "weak_password":message="Try a longer, stronger password.";break;
    case "email_address_invalid":message="Enter a valid email address.";break;
    case "email_address_not_authorized":message="This email isn’t enabled for the beta. Ask the owner to enable public confirmation emails.";break;
    case "over_email_send_rate_limit":case "over_request_rate_limit":message="Too many attempts. Wait a minute and try again.";break;
    case "user_already_exists":case "email_exists":message="This email already has an account. Try signing in.";break;
    case "signup_disabled":message="New email accounts aren’t available right now.";break;
    default:message=status>=500?"Email sign-in is temporarily unavailable.":"Email sign-in didn’t finish. Try again.";
   }
   throw new Failure(status,code,message);
  } finally {c.disconnect();}
 }
 static JSONObject signIn(String email,String password)throws Exception{
  return send("token?grant_type=password",new JSONObject().put("email",email).put("password",password),null);
 }
 static JSONObject signUp(String email,String password)throws Exception{
  return send("signup?redirect_to="+java.net.URLEncoder.encode(CONFIRM,"UTF-8"),new JSONObject().put("email",email).put("password",password),null);
 }
 static void resend(String email)throws Exception{
  send("resend?redirect_to="+java.net.URLEncoder.encode(CONFIRM,"UTF-8"),new JSONObject().put("email",email).put("type","signup"),null);
 }
 static JSONObject refresh(String refresh)throws Exception{
  return send("token?grant_type=refresh_token",new JSONObject().put("refresh_token",refresh),null);
 }
 static void signOut(String access)throws Exception {if(access!=null&&!access.isEmpty())send("logout?scope=local",new JSONObject(),access);}
}

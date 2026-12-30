/* Starts the page. Phones with an old Android System WebView get the same Heer, rewritten for them (see bundle.sh). */
(function () {
  var m = /Chrome\/(\d+)/.exec(navigator.userAgent), v = m ? +m[1] : 999, d = document;
  function js(src, mod) { var s = d.createElement('script'); s.src = src; if (mod) s.type = 'module'; d.body.appendChild(s); }
  if (v >= 92) return js('app.js', true);
  if (v >= 66) { var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'old/style.css'; d.head.appendChild(l); return js('old/app.js'); }
  var x = d.createElement('div'); x.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99;background:#07050f;color:#f3eeff;padding:80px 28px;font-size:18px;line-height:1.6';
  x.innerHTML = '<p><b>Heer needs one update first</b></p><p>Open the Play Store, search for <b>Android System WebView</b> and <b>Chrome</b>, and update both. Then open Heer again.</p><p>Play Store-এ গিয়ে <b>Android System WebView</b> আর <b>Chrome</b> আপডেট করো, তারপর Heer আবার খোলো।</p><p><a style="color:#b794f4" href="https://play.google.com/store/apps/details?id=com.google.android.webview">Open the Play Store</a></p>';
  d.body.appendChild(x);
})();

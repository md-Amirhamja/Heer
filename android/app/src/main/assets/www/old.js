/* Very old phones: the part of Android that shows this page must be up to date. Written so that even an old one understands it. */
(function () {
  var m = /Chrome\/(\d+)/.exec(navigator.userAgent); if (!m || +m[1] >= 92) return;
  var d = document.createElement('div'); d.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99;background:#07050f;color:#f3eeff;padding:80px 28px;font-size:18px;line-height:1.6';
  d.innerHTML = '<p><b>Heer needs one update first</b></p><p>Open the Play Store, search for <b>Android System WebView</b> and <b>Chrome</b>, and update both. Then open Heer again.</p><p>Play Store-এ গিয়ে <b>Android System WebView</b> আর <b>Chrome</b> আপডেট করো, তারপর Heer আবার খোলো।</p><p><a style="color:#b794f4" href="https://play.google.com/store/apps/details?id=com.google.android.webview">Open the Play Store</a></p>';
  document.body.appendChild(d);
})();

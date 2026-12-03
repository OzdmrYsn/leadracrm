/*
 * Site sohbet düğmesi. Bu dosya çalışma alanının kendi web sitesine şu satırla eklenir:
 *   <script async src="https://<uygulama adresi>/widget.js" data-chat-widget="<pencere kimliği>"></script>
 *
 * Yaptığı tek şey sayfanın sağ altına bir çerçeve (iframe) koymaktır. Düğme de pencere de o çerçevenin içinde,
 * uygulamanın kendi sayfasında (/widget/<kimlik>) çizilir; böylece sitenin stilleri pencereyi, pencerenin stilleri
 * siteyi etkilemez ve bu betik sitenin içeriğini okumaz. Çerçeve boyutunu ve açık / kapalı durumunu mesajla bildirir;
 * betik yalnız kendi çerçevesinden ve uygulamanın adresinden gelen mesajı dinler.
 *
 * Buradaki renk ve ölçüler uygulamanın stil dosyasından gelemez (betik başka bir sitede çalışır); bilerek sabittir.
 */
(function () {
  "use strict";

  var script = document.currentScript || document.querySelector("script[data-chat-widget]");
  if (!script) return;
  var id = script.getAttribute("data-chat-widget");
  if (!id || !/^[A-Za-z0-9_-]{22}$/.test(id)) return;
  var origin;
  try {
    origin = new URL(script.src, window.location.href).origin;
  } catch {
    return;
  }

  var EDGE = 20;
  var NARROW = 480;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function start() {
    // Aynı pencere sayfaya iki kez eklenmişse ikincisi bir şey yapmaz.
    if (document.querySelector('iframe[data-chat-widget="' + id + '"]')) return;

    var frame = document.createElement("iframe");
    var last = null;
    frame.src = origin + "/widget/" + id;
    frame.setAttribute("data-chat-widget", id);
    // Çerçeve ilk mesajı gönderene kadar görünmez: kapatılmış ya da kaldırılmış pencere sitede hiç belirmez.
    frame.style.cssText =
      "position:fixed;right:" + EDGE + "px;bottom:" + EDGE + "px;width:240px;height:56px;border:0;margin:0;padding:0;" +
      "max-width:none;max-height:none;z-index:2147483000;visibility:hidden;color-scheme:light;" +
      "box-shadow:0 8px 28px rgba(20,24,31,.24);";

    function apply() {
      if (!last || last.state === "hidden") {
        frame.style.visibility = "hidden";
        return;
      }
      var style = frame.style;
      style.visibility = "visible";
      if (last.state === "open") {
        if (window.innerWidth < NARROW) {
          // Telefonda pencere ekranı kaplar.
          style.left = "0";
          style.top = "0";
          style.right = "0";
          style.bottom = "0";
          style.width = "100%";
          style.height = "100%";
          style.borderRadius = "0";
        } else {
          style.left = "auto";
          style.top = "auto";
          style.right = EDGE + "px";
          style.bottom = EDGE + "px";
          style.width = "380px";
          style.height = clamp(window.innerHeight - EDGE * 2, 320, 620) + "px";
          style.borderRadius = "14px";
        }
        return;
      }
      // Kapalı: çerçeve tam düğme kadardır. Ölçüyü çerçeve bildirir; sayfayı kaplayamasın diye sınırlanır.
      style.left = "auto";
      style.top = "auto";
      style.right = EDGE + "px";
      style.bottom = EDGE + "px";
      style.width = clamp(Number(last.width) || 0, 56, 320) + "px";
      style.height = clamp(Number(last.height) || 0, 44, 72) + "px";
      style.borderRadius = "999px";
    }

    function stop() {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("resize", onResize);
    }

    function onMessage(event) {
      // Çerçeve sayfadan kaldırıldıysa dinlemeyi bırak.
      if (!frame.isConnected) return stop();
      if (event.source !== frame.contentWindow || event.origin !== origin) return;
      var data = event.data;
      if (!data || data.source !== "chat-widget" || data.widget !== id) return;
      last = { state: data.state, width: data.width, height: data.height };
      if (typeof data.title === "string") frame.title = data.title.slice(0, 80);
      apply();
    }

    function onResize() {
      if (!frame.isConnected) return stop();
      apply();
    }

    window.addEventListener("message", onMessage);
    window.addEventListener("resize", onResize);
    document.body.appendChild(frame);
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();

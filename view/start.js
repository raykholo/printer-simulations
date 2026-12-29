// Runs before the viewer, in old browsers too (so: no modern syntax here). If the viewer can't start, say why in place of "Loading the printer".
(function () {
  var D = document, done = false, K = "sim-again";
  window.simStart = function () { done = true; try { sessionStorage.removeItem(K) } catch (e) {} };      // the viewer calls it once the printer is on screen
  // The first time something breaks, get everything fresh and start again: a browser may have paired an old file with a new one.
  function again() {
    try { if (sessionStorage.getItem(K)) return false; sessionStorage.setItem(K, "1") } catch (e) { return false }
    done = true; var urls = [location.href], L = D.querySelectorAll("script[src],link[rel=stylesheet]"), i, left;
    for (i = 0; i < L.length; i++) urls.push(L[i].src || L[i].href);
    left = urls.length; function go() { if (--left === 0) location.reload() }
    for (i = 0; i < urls.length; i++) fetch(urls[i], {cache: "reload"}).then(go, go);
    return true;
  }
  function show(what, detail) {
    var box = D.getElementById("load"), t = D.getElementById("what"), small, bar;
    if (done || !box || !t) return;
    done = true; box.hidden = false; t.textContent = what;
    bar = box.querySelector("div"); if (bar) bar.style.display = "none";
    small = D.createElement("small"); small.className = "why"; small.textContent = detail || ""; t.parentNode.appendChild(small);
  }
  function loading() { var b = D.getElementById("load"); return b && !b.hidden; }
  function webgl2() { try { var g = D.createElement("canvas").getContext("webgl2"); if (!g) return false; var x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return true } catch (e) { return false } }
  var S = window.HTMLScriptElement, old = !(S && S.supports && S.supports("importmap")) || !window.DecompressionStream;
  if (old) show("This browser is too old for the 3D view.", "It needs Chrome or Edge 89, Firefox 113, Safari 16.4 (iOS 16.4) or newer. Please update it, or open this page in another browser.");
  else if (!webgl2()) show("3D graphics are switched off in this browser.", "Turn on \u201chardware acceleration\u201d (or \u201cgraphics acceleration\u201d) in the browser\u2019s settings and start it again, or open this page in another browser.");
  // The viewer's own messages (a missing file, an unknown name) replace the text themselves; "why" is only for what it could not foresee.
  function broken(what, detail) {
    setTimeout(function () { if (done || !loading() || !/oading the printer/.test(D.getElementById("what").textContent)) return; if (!again()) show(what, detail) }, 0);
  }
  addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "SCRIPT") broken("A part of this page could not be loaded.", "An ad blocker or a company network may be blocking " + String(t.src).split("/").pop().split("?")[0] + ". Try another browser or network.");
    else if (e.message && !/^ResizeObserver/.test(e.message)) broken("The 3D view could not start.", e.message);
  }, true);
  addEventListener("unhandledrejection", function (e) { broken("The 3D view could not start.", String(e.reason && e.reason.message || e.reason)) });
  setTimeout(function () { var t = D.getElementById("what"); if (!done && loading() && t.textContent === "Loading the printer") t.textContent = "Still loading the printer. It is about 5 MB." }, 15000);
})();

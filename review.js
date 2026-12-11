/* Client edit-request overlay (shared by every client site).
   Add to a page:  <script src="review.js" data-site="casa-de-clipss" data-inbox="https://kevin-client-reviews.netlify.app/" data-accent="#d9a93a" defer></script>
   Client highlights text -> "Comment" -> note is POSTed to the shared Netlify inbox (form "review"), tagged with data-site.
   First visit shows a how-it-works pop-up; the "?" on the review pill reopens it. Pull comments: _tools/review/pull-reviews.sh <site> */
(function () {
  "use strict";
  var me = document.currentScript || document.querySelector("script[data-site][src*='review.js']");
  var SITE = (me && me.getAttribute("data-site")) || location.hostname;
  var INBOX = (me && me.getAttribute("data-inbox")) || "/";
  var ACCENT = (me && me.getAttribute("data-accent")) || "#c9a35a";
  var NAME_KEY = "rv-name", SEEN_KEY = "rv-intro-" + SITE;
  var sel = null;
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  var css = document.createElement("style");
  css.textContent = [
    ".rv *{box-sizing:border-box}",
    ".rv-pill{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;background:#141414;color:#f2f2f2;border:1px solid " + ACCENT + ";border-radius:40px;padding:6px 6px 6px 14px;font:600 13px/1 -apple-system,system-ui,sans-serif;box-shadow:0 10px 30px -10px rgba(0,0,0,.6)}",
    ".rv-pill .rv-dot{width:8px;height:8px;border-radius:50%;background:" + ACCENT + ";box-shadow:0 0 0 3px rgba(255,255,255,.08)}",
    ".rv-pill button{font:inherit;border:0;cursor:pointer;border-radius:30px;padding:7px 11px;background:rgba(255,255,255,.08);color:#f2f2f2}",
    ".rv-pill button.rv-help{width:28px;height:28px;padding:0;display:grid;place-items:center;background:" + ACCENT + ";color:#111;font-weight:800}",
    "@media(max-width:760px){.rv-pill{bottom:86px;left:12px}}",
    ".rv-btn{position:absolute;z-index:2147483001;background:" + ACCENT + ";color:#111;border:0;border-radius:6px;padding:9px 12px;font:700 13px/1 -apple-system,system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 20px -8px rgba(0,0,0,.6)}",
    ".rv-modal{position:fixed;inset:0;z-index:2147483002;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:16px}",
    ".rv-card{background:#fff;color:#1a1a1a;width:min(520px,100%);max-height:92vh;overflow:auto;border-radius:14px;padding:24px;font:15px/1.5 -apple-system,system-ui,sans-serif;box-shadow:0 30px 60px -20px rgba(0,0,0,.7);border-top:4px solid " + ACCENT + "}",
    ".rv-card h3{font:700 20px/1.25 -apple-system,system-ui,sans-serif;margin:0 0 6px;color:#111}",
    ".rv-card .rv-sub{color:#555;font-size:13px;margin:0 0 12px}",
    ".rv-quote{border-left:3px solid " + ACCENT + ";background:#f4f4f2;padding:8px 12px;margin:0 0 12px;font-size:14px;max-height:120px;overflow:auto;white-space:pre-wrap}",
    ".rv-card label{display:block;font-weight:600;font-size:13px;margin:10px 0 4px}",
    ".rv-card input,.rv-card textarea{width:100%;font:inherit;border:1px solid #ccc;border-radius:8px;padding:10px;background:#fff;color:#1a1a1a}",
    ".rv-row{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}",
    ".rv-row button{font:600 14px -apple-system,system-ui,sans-serif;border-radius:8px;padding:10px 16px;cursor:pointer;border:1px solid #ccc;background:#fff;color:#1a1a1a}",
    ".rv-row .rv-go{background:#111;color:#fff;border-color:#111}",
    ".rv-steps{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:12px}",
    ".rv-steps li{display:grid;grid-template-columns:30px 1fr;gap:10px;align-items:start}",
    ".rv-steps b.n{width:30px;height:30px;border-radius:50%;background:" + ACCENT + ";color:#111;display:grid;place-items:center;font-size:14px}",
    ".rv-steps span{color:#333}",
    ".rv-note{margin:14px 0 0;font-size:13px;color:#666;background:#f6f6f4;border-radius:8px;padding:10px 12px}",
    ".rv-mark{background:" + ACCENT + "55;border-bottom:2px solid " + ACCENT + "}",
    ".rv-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483003;background:#111;color:#fff;padding:11px 18px;border-radius:10px;font:600 14px -apple-system,system-ui,sans-serif;box-shadow:0 10px 30px -10px rgba(0,0,0,.6)}"
  ].join("");
  document.head.appendChild(css);

  function cssPath(el) {
    var parts = [];
    while (el && el.nodeType === 1 && el !== document.body && parts.length < 6) {
      var s = el.tagName.toLowerCase();
      if (el.id) { parts.unshift(s + "#" + el.id); break; }
      if (el.classList.length) s += "." + [].slice.call(el.classList, 0, 2).join(".");
      var i = 1, sib = el; while ((sib = sib.previousElementSibling)) if (sib.tagName === el.tagName) i++;
      parts.unshift(s + ":nth-of-type(" + i + ")");
      el = el.parentElement;
    }
    return parts.join(" > ");
  }
  function nearestHeading(el) {
    var sec = el.closest("section,article,aside,header,footer,main") || document.body;
    var h = sec.querySelector("h1,h2,h3");
    return h ? h.textContent.trim().slice(0, 120) : document.title;
  }
  function modal(html, label) {
    var m = document.createElement("div");
    m.className = "rv rv-modal";
    m.innerHTML = '<div class="rv-card" role="dialog" aria-modal="true" aria-label="' + label + '">' + html + "</div>";
    document.body.appendChild(m);
    m.addEventListener("click", function (e) { if (e.target === m) m.remove(); });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { m.remove(); document.removeEventListener("keydown", esc); } });
    return m;
  }
  function toast(t) { var d = document.createElement("div"); d.className = "rv rv-toast"; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2800); }

  // ---- how-it-works pop-up (first visit, and from the "?" button) ----
  function intro() {
    var m = modal(
      "<h3>Request edits right on the page</h3>" +
      '<p class="rv-sub">This is a preview of your new website. You can leave notes for changes directly on it.</p>' +
      '<ol class="rv-steps">' +
      '<li><b class="n">1</b><span><strong>Highlight</strong> any text you want changed (click and drag, or press and hold on a phone).</span></li>' +
      '<li><b class="n">2</b><span>Tap the <strong>Comment</strong> button that appears.</span></li>' +
      '<li><b class="n">3</b><span>Write <strong>what should change</strong> and press Send. It comes straight to me.</span></li>' +
      "</ol>" +
      '<p class="rv-note">For a photo, layout, or anything that isn\'t text, use <strong>General note</strong> in the bar at the bottom-left. Tap <strong>?</strong> there anytime to see this again.</p>' +
      '<div class="rv-row"><button type="button" class="rv-go">Got it, let\'s go</button></div>', "How edit requests work");
    m.querySelector(".rv-go").addEventListener("click", function () { m.remove(); });
    m.querySelector(".rv-go").focus();
    store.set(SEEN_KEY, "1");
  }

  // ---- comment form ----
  function open(s) {
    var m = modal(
      "<h3>Request an edit</h3><p class=\"rv-sub\">" + (s.text ? "On: <strong></strong>" : "General note for this page") + "</p>" +
      (s.text ? '<div class="rv-quote"></div>' : "") +
      '<label for="rv-c">What should change?</label><textarea id="rv-c" rows="4" placeholder="e.g. Change this to... / Remove this / Use a different photo here"></textarea>' +
      '<label for="rv-n">Your name</label><input id="rv-n" type="text" autocomplete="name">' +
      '<div class="rv-row"><button type="button" class="rv-cancel">Cancel</button><button type="button" class="rv-go">Send</button></div>', "Request an edit");
    if (s.text) { m.querySelector(".rv-sub strong").textContent = s.context; m.querySelector(".rv-quote").textContent = s.text; }
    m.querySelector("#rv-n").value = store.get(NAME_KEY) || "";
    m.querySelector("#rv-c").focus();
    m.querySelector(".rv-cancel").addEventListener("click", function () { m.remove(); });
    m.querySelector(".rv-go").addEventListener("click", function () {
      var comment = m.querySelector("#rv-c").value.trim(), who = m.querySelector("#rv-n").value.trim();
      if (!comment) { m.querySelector("#rv-c").focus(); return; }
      store.set(NAME_KEY, who);
      var data = new URLSearchParams({
        "form-name": "review", site: SITE, page: location.pathname + location.hash, selected_text: s.text || "", section: s.context || "",
        selector: s.selector || "", comment: comment, reviewer: who, viewport: innerWidth + "x" + innerHeight, submitted_at: new Date().toISOString()
      });
      var go = m.querySelector(".rv-go"); go.disabled = true; go.textContent = "Sending...";
      var sameOrigin = INBOX === "/";
      fetch(INBOX, sameOrigin
        ? { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() }
        : { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() })
        .then(function (r) { if (sameOrigin && !r.ok) throw new Error(r.status); })
        .then(function () {
          m.remove();
          if (s.range) { try { var mk = document.createElement("mark"); mk.className = "rv-mark"; s.range.surroundContents(mk); } catch (e) {} }
          toast("Sent. Thank you!");
        })
        .catch(function () { go.disabled = false; go.textContent = "Send"; toast("Couldn't send. Please try again."); });
    });
  }

  // ---- review bar ----
  var pill = document.createElement("div");
  pill.className = "rv rv-pill";
  pill.innerHTML = '<span class="rv-dot" aria-hidden="true"></span><span>Edit mode</span><button type="button" class="rv-general">General note</button><button type="button" class="rv-help" aria-label="How edit requests work">?</button>';
  document.body.appendChild(pill);
  pill.querySelector(".rv-general").addEventListener("click", function () { open({ text: "", context: "General page feedback", selector: "" }); });
  pill.querySelector(".rv-help").addEventListener("click", intro);

  // ---- highlight -> Comment button (mouse and touch) ----
  var btn = document.createElement("button");
  btn.className = "rv rv-btn"; btn.type = "button"; btn.textContent = "Comment"; btn.hidden = true;
  document.body.appendChild(btn);
  var timer;
  function check() {
    var s = window.getSelection(), t = s ? s.toString().trim() : "";
    if (!t || !s.rangeCount) { btn.hidden = true; return; }
    var r = s.getRangeAt(0), node = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    if (node.closest && node.closest(".rv")) return;
    var rect = r.getBoundingClientRect();
    sel = { text: t.slice(0, 1200), context: nearestHeading(node), selector: cssPath(node), range: r.cloneRange() };
    btn.style.top = (scrollY + rect.bottom + 10) + "px";
    btn.style.left = Math.max(8, Math.min(scrollX + rect.left, scrollX + document.documentElement.clientWidth - 110)) + "px";
    btn.hidden = false;
  }
  document.addEventListener("selectionchange", function () { clearTimeout(timer); timer = setTimeout(check, 350); });
  btn.addEventListener("mousedown", function (e) { e.preventDefault(); }); // keep the selection when clicking
  btn.addEventListener("click", function () { btn.hidden = true; if (sel) open(sel); });

  if (!store.get(SEEN_KEY)) setTimeout(intro, 900);
})();

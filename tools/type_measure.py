#!/usr/bin/env python3
"""Typography measurement harness (Typography Unification, Phase 1 + gate reuse).

CDP headless Chrome, seeded learner (tools/seed_learner.js), controlled
viewports. For every screen x width x theme it dumps every text-bearing
element's computed type (family/size/weight/leading/tracking/transform/
numeric-variant/features/color), clipping flags (scrollWidth > clientWidth),
heading structure, loaded fonts, and a canvas slashed-zero probe.
Theme switches use VS.app.applySettings() + dataset poll (Round 3 lesson:
never location.reload() races).

Usage:
  python3 tools/type_measure.py [--out DIR] [--widths 390,1280]
                                [--themes light,night] [--screens home,wallet]
                                [--check]   # gate mode: assert invariants, exit 1 on fail
Default out: /tmp/opencode/type
"""
import argparse, functools, http.server, json, re, shutil, subprocess, sys, threading, time, urllib.request
from pathlib import Path
from websockets.sync.client import connect

ROOT = Path(__file__).resolve().parent.parent
PORT, DBG = 8971, 9371
WIDTHS = [(360, 740), (390, 844), (768, 1024), (1024, 800), (1280, 900), (1600, 900)]

SCREENS = {
    "home": "#/", "today": "#/today", "practice": "#/practice",
    "cards": "#/all/cards", "quiz": "#/all/quiz", "spell": "#/all/spell",
    "match": "#/all/match", "library": "#/library", "wallet": "#/pocket",
    "pairs": "#/pairs", "notes": "#/notes", "articles": "#/articles",
    "votube": "#/votube", "settings": "#/settings", "start": "#/start",
    "word": "#/word?id=borrow", "lookup": "#/lookup?word=borrow",
    "add": "#/add", "more": "#/more", "progress": "#/progress",
    "data": "#/data", "paths": "#/paths", "week": "#/week",
    "print": "#/print/all", "backup": "#/backup",
}
STATICS = {"about": "about.html", "guide-ar": "ar/index.html", "guide-en": "en/index.html",
           "landing": "index-legacy.html"}

MEASURE_JS = r"""
(() => {
  const ownText = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
  const visible = el => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
  };
  const describe = el => {
    let parts = [], node = el;
    while (node && node.nodeType === 1 && parts.length < 4) {
      let s = node.tagName.toLowerCase();
      if (node.id) s += '#' + node.id;
      if (node.className && typeof node.className === 'string') s += '.' + node.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
      parts.unshift(s); node = node.parentElement;
    }
    return parts.join(' > ');
  };
  const mctx = document.createElement('canvas').getContext('2d');
  const textW = (el, cs, s) => {
    if (!s) return 0;
    mctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    try { mctx.fontFeatureSettings = cs.fontFeatureSettings; } catch (e) {}
    return +mctx.measureText(s).width.toFixed(1);
  };
  const rows = [];
  for (const el of document.querySelectorAll('body *')) {
    const text = (el.getAttribute('placeholder') || '') + '' + ownText(el);
    const isControl = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA';
    if (!ownText(el) && !isControl) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    let tw = 0, clip = false, clipWhy = null;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      tw = textW(el, cs, el.getAttribute('placeholder') || '');
      clip = tw > el.clientWidth - pad - 2; clipWhy = clip ? 'placeholder wider than box' : null;
    } else if (el.tagName === 'SELECT') {
      const opt = el.options && el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : ownText(el);
      tw = textW(el, cs, opt);
      const arrow = cs.appearance === 'none' ? 14 : 30;
      clip = tw > el.clientWidth - pad - arrow; clipWhy = clip ? 'selected option wider than select' : null;
    } else {
      clip = el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 2;
      clipWhy = clip ? 'scrollWidth>clientWidth' : null;
    }
    rows.push({
      sel: describe(el), tag: el.tagName.toLowerCase(),
      text: ownText(el).slice(0, 60), placeholder: el.getAttribute('placeholder') || null,
      family: cs.fontFamily.split(',')[0].replace(/"/g, ''),
      size: +fs.toFixed(2), weight: cs.fontWeight,
      lhPx: +parseFloat(cs.lineHeight).toFixed(2), lh: +(parseFloat(cs.lineHeight) / fs).toFixed(3),
      ls: cs.letterSpacing, tt: cs.textTransform, fvn: cs.fontVariantNumeric,
      ffs: cs.fontFeatureSettings, color: cs.color, dir: cs.direction,
      sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, tw, clip, clipWhy,
      ovf: cs.overflow + '/' + cs.overflowX + '/' + cs.textOverflow, ws: cs.whiteSpace,
    });
  }
  const heads = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map(el => {
    const cs = getComputedStyle(el);
    return { tag: el.tagName.toLowerCase(), text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 70),
             size: +parseFloat(cs.fontSize).toFixed(2), weight: cs.fontWeight, sel: describe(el) };
  });
  const fonts = [];
  try { for (const f of document.fonts) fonts.push({ fam: f.family, weight: f.weight, status: f.status }); } catch (e) {}
  const res = performance.getEntriesByType('resource').filter(r => /\.(woff2|woff|ttf)(\?|$)/.test(r.name))
    .map(r => r.name.split('/').slice(-1)[0]);
  let zero = null;
  try {
    const c = document.createElement('canvas').getContext('2d');
    c.font = '400 40px "Atkinson Hyperlegible Next"';
    const wDefault = c.measureText('0').width;
    c.fontFeatureSettings = '"zero" 0';
    const wOff = c.measureText('0').width;
    c.fontFeatureSettings = '"zero" 1';
    const wOn = c.measureText('0').width;
    c.fontFeatureSettings = 'normal';
    zero = { wDefault: +wDefault.toFixed(2), wZeroOff: +wOff.toFixed(2), wZeroOn: +wOn.toFixed(2),
             sameOff: Math.abs(wDefault - wOff) < 0.05, sameOn: Math.abs(wDefault - wOn) < 0.05 };
  } catch (e) { zero = { error: String(e).slice(0, 120) }; }
  return JSON.stringify({
    title: document.title, theme: document.documentElement.dataset.theme || null,
    lang: document.documentElement.lang, dir: document.documentElement.dir || getComputedStyle(document.body).direction,
    h1count: document.querySelectorAll('h1').length,
    rows, heads, fontsLoaded: [...new Set(fonts.map(f => f.fam + ' ' + f.weight + ' ' + f.status))],
    fontResources: [...new Set(res)], zero,
  });
})()
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="/tmp/opencode/type")
    ap.add_argument("--widths", default="390,768,1280,1600")
    ap.add_argument("--themes", default="light,night")
    ap.add_argument("--screens", default="")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    widths = [w for w in WIDTHS if str(w[0]) in args.widths.split(",")]
    themes = args.themes.split(",")
    screens = {k: v for k, v in SCREENS.items() if not args.screens or k in args.screens.split(",")}
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    site = ROOT / "_site"
    if not (site / "index.html").exists():
        print("NO _site — run python3 tools/build.py first", flush=True); sys.exit(2)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=str(site)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{PORT}"
    prof = Path("/tmp/opencode/type-prof")
    if prof.exists() and not args.check:
        shutil.rmtree(prof)
    chrome = subprocess.Popen(["google-chrome", "--headless=new", "--disable-gpu", "--hide-scrollbars",
                               f"--user-data-dir={prof}", f"--remote-debugging-port={DBG}",
                               "--remote-debugging-address=127.0.0.1", "--window-size=1280,900",
                               base + "/index.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    failures = []
    try:
        ws_url = None
        for _ in range(60):
            try:
                ts = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{DBG}/json/list", timeout=2).read())
                ws_url = ts[0]["webSocketDebuggerUrl"]; break
            except Exception:
                time.sleep(0.5)
        assert ws_url, "no CDP"
        tid = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{DBG}/json/list").read())[0]["id"]
        with connect(ws_url, max_size=128 * 1024 * 1024) as wsc:
            counter = [0]
            def call(method, params=None, session=None, timeout=60):
                counter[0] += 1; mid = counter[0]
                m = {"id": mid, "method": method, "params": params or {}}
                if session: m["sessionId"] = session
                wsc.send(json.dumps(m))
                while True:
                    r = json.loads(wsc.recv(timeout=timeout))
                    if r.get("id") == mid: return r
            sess = call("Target.attachToTarget", {"targetId": tid, "flatten": True})["result"]["sessionId"]
            call("Page.enable", {}, sess); call("Runtime.enable", {}, sess)
            def ev(expr, timeout=60):
                r = call("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True}, sess, timeout)
                res = r.get("result", {}).get("result", {})
                if "exceptionDetails" in r.get("result", {}):
                    raise RuntimeError(str(r.get("result", {}).get("exceptionDetails"))[:250])
                return res.get("value")
            def ready(timeout_s=45):
                t0 = time.time(); last = None
                while time.time() - t0 < timeout_s:
                    try:
                        last = ev("VS.store.ready.then(()=>JSON.stringify({boot:document.querySelector('.boot')?document.querySelector('.boot').hidden:'x',theme:document.documentElement.dataset.theme||null,n:VS.allWords().length}))", 20)
                        if last and ('"boot":true' in last or '"boot":"x"' in last): return last
                    except Exception:
                        pass
                    time.sleep(0.7)
                return last
            print("boot:", ready(40), flush=True)
            seed_file = ROOT / "tools/seed_learner.js"
            try:
                ev(seed_file.read_text(), 180)
            except Exception as e:
                print("seed raised (may be ok):", repr(e)[:120], flush=True)
            print("seeded:", ready(60), flush=True)
            ev("VS.store.setSetting('level','A2'); VS.store.setSetting('dialect','ae'); VS.store.flush()", 30)
            # Populate the wallet so its list + Show/Sort tools render (seed_learner leaves it empty).
            try:
                ev("(async()=>{for(const w of ['frugal','vivid','reluctant','utter','miserable','deny']) VS.store.walletAdd(w,'Met in a text.','Seed','', '',''); await VS.store.flush(); return 'wallet seeded'})()", 60)
                print("wallet seeded", flush=True)
            except Exception as e:
                print("wallet seed raised:", repr(e)[:150], flush=True)
            def set_theme(theme):
                ev(f"VS.store.setSetting('theme','{theme}'); VS.app.applySettings()", 30)
                for _ in range(30):
                    v = ev("document.documentElement.dataset.theme||null", 10)
                    if (v or "light") == theme: return
                    time.sleep(0.3)
                print("WARN theme not applied:", theme, flush=True)
            def set_viewport(w, h):
                call("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": w < 600}, sess)
            for theme in themes:
                set_theme(theme)
                for (w, h) in widths:
                    set_viewport(w, h)
                    for name, route in screens.items():
                        ev(f"location.hash={json.dumps(route)}", 20)
                        time.sleep(1.0)
                        try:
                            data = ev(MEASURE_JS, 60)
                        except Exception as e:
                            print(f"FAIL {name}@{w}/{theme}: {e}", flush=True); continue
                        (out / f"{name}-{w}-{theme}.json").write_text(data or "{}")
                    for name, rel in STATICS.items():
                        if not (site / rel).exists(): continue
                        call("Page.navigate", {"url": f"{base}/{rel}"}, sess); time.sleep(1.4)
                        try:
                            data = ev(MEASURE_JS, 60)
                        except Exception as e:
                            print(f"FAIL static {name}@{w}/{theme}: {e}", flush=True); continue
                        (out / f"{name}-{w}-{theme}.json").write_text(data or "{}")
                        call("Page.navigate", {"url": base + "/index.html"}, sess); time.sleep(0.8); ready(40)
                    print(f"done {theme} w={w}", flush=True)
            if args.check:
                failures = check_invariants(out, widths, themes, screens)
                for f in failures: print("TYPE-CHECK FAIL:", f, flush=True)
                print(f"TYPE-CHECK: {len(failures)} failure(s)", flush=True)
            else:
                print("MEASURE DONE ->", out, flush=True)
    finally:
        chrome.terminate()
        try: chrome.wait(timeout=10)
        except Exception: chrome.kill()
        srv.shutdown()
    sys.exit(1 if failures else 0)


COMPACT_SCREENS = {"cards", "quiz", "spell", "match"}          # title-compact h1 = 20px
DISPLAY_SCREENS = {"home", "word", "lookup", "start", "about", "guide-ar", "guide-en"}  # clamp h1 >= 30
CLIP_ALLOW = (".lib-ex", "me-chip-text")                       # intentional ellipsis truncation


def _near(v, targets, tol=0.6):
    return any(abs(v - t) <= tol for t in targets)


def check_invariants(out: Path, widths, themes, screens):
    """Typography browser gate (D-014..D-019): heading structure, role
    sizes, floors, mobile controls, clipping — over type_measure dumps."""
    fails = []
    for (w, _h) in widths:
        for theme in themes:
            for name in screens:
                p = out / f"{name}-{w}-{theme}.json"
                if not p.exists():
                    continue
                d = json.loads(p.read_text())
                tag = f"{name}@{w}/{theme}"
                heads = d.get("heads", [])
                h1s = [h for h in heads if h["tag"] == "h1"]
                if len(h1s) != 1:
                    fails.append(f"{tag}: {len(h1s)} visible h1 elements (want 1)")
                levels = [int(x["tag"][1]) for x in heads]
                for a, b in zip(levels, levels[1:]):
                    if b > a + 1:
                        fails.append(f"{tag}: heading skip h{a}->h{b}")
                h2sizes, h3sizes = [], []
                for h in heads:
                    sr = "sr-only" in h["sel"]
                    if h["tag"] == "h1":
                        if name in COMPACT_SCREENS:
                            if not _near(h["size"], [20]):
                                fails.append(f"{tag}: compact h1 {h['size']}px != 20px")
                        elif name in DISPLAY_SCREENS:
                            if h["size"] < 29.4:
                                fails.append(f"{tag}: display h1 {h['size']}px < 30px floor")
                        elif not _near(h["size"], [30]):
                            fails.append(f"{tag}: page-title h1 {h['size']}px != 30px ({h['text'][:30]})")
                    elif h["tag"] == "h2" and not sr:
                        h2sizes.append(h["size"])
                        if not _near(h["size"], [24, 20, 26.88, 22.4]):
                            fails.append(f"{tag}: h2 {h['size']}px not a role size ({h['text'][:34]})")
                    elif h["tag"] == "h3" and not sr:
                        h3sizes.append(h["size"])
                        if not _near(h["size"], [20, 22.4]):
                            fails.append(f"{tag}: h3 {h['size']}px != card role 20px ({h['text'][:34]})")
                    if not sr and h["size"] < 19.4:
                        fails.append(f"{tag}: heading below role floor: {h['tag']} {h['size']}px '{h['text'][:30]}'")
                if h2sizes and h3sizes and max(h3sizes) > min(h2sizes) + 0.6:
                    fails.append(f"{tag}: h3 ({max(h3sizes)}px) larger than h2 ({min(h2sizes)}px) — hierarchy inversion")
                for r in d.get("rows", []):
                    # Leaked i18n plural keys: a "key:category" catalogue key
                    # rendered verbatim (VS.t is identity in English, so a
                    # keyed-only form like "them:many" must never reach the
                    # page outside the Arabic branch that resolves it).
                    _txt = r["text"] or ""
                    if re.search(r"[A-Za-z][\w-]*:(one|two|few|many|other)\b", _txt):
                        fails.append(f"{tag}: leaked i18n key in visible text: '{_txt[:60]}' [{r['sel'][-50:]}]")
                    if r["size"] < 11.9 and (r["text"] or r.get("placeholder")):
                        if name == "about" and "mini-" in r["sel"]:
                            continue  # documented miniature specimen
                        fails.append(f"{tag}: {r['size']}px <12px: {r['sel'][-50:]} '{(r['text'] or r.get('placeholder') or '')[:26]}'")
                    if w <= 390 and r["tag"] in ("input", "select", "textarea") and r["size"] < 15.9:
                        fails.append(f"{tag}: mobile control {r['size']}px <16px: {r['sel'][-50:]}")
                    if r.get("clip") and r["tag"] != "textarea":
                        if any(a in r["sel"] for a in CLIP_ALLOW):
                            continue
                        fails.append(f"{tag}: clipped {r['tag']} tw={r['tw']} cw={r['cw']} '{(r['text'] or r.get('placeholder') or '')[:30]}' [{r['sel'][-50:]}] ({r.get('clipWhy')})")
                if name == "home":
                    for r in d.get("rows", []):
                        if "home-hello" in r["sel"] and not _near(r["size"], [30]):
                            fails.append(f"{tag}: greeting probe {r['size']}px != 30px page-title treatment")
                if name == "wallet":
                    for r in d.get("rows", []):
                        if "wallet-word" in r["sel"] and r["tag"] == "h3" and not _near(r["size"], [20, 22.4]):
                            fails.append(f"{tag}: wallet word probe {r['size']}px != card role 20px")
    return fails


if __name__ == "__main__":
    main()

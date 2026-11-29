import json
import os
import random
import sys
import urllib.parse
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = BASE_DIR / "public"
DATA_DIR = BASE_DIR / "data"
STATE_FILE = DATA_DIR / "state.json"

DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_state():
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return None


def save_state(payload):
    STATE_FILE.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def call_gemini_brainstorm(api_key, topic, pillar, account_handle):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    prompt = f"""
Kamu adalah tim 4 AI Agent konten TikTok finansial & wealth building Indonesia untuk akun {account_handle}:
1. Raka (Finance Strategist & Lead Copywriter)
2. Nadia (Social Media Specialist - TikTok Growth)
3. Bima (Product Designer - Carousel Visual)
4. Sinta (Project Manager & Scheduler)

Buat 1 ide konten TikTok Carousel (Photo Mode 5 slide) bertema: "{topic}" (Pilar: {pillar}).
Gaya bahasa: tajam, relatable untuk anak muda & pekerja Indonesia, mudah disimpan (saveable) & dibagikan (shareable), fokus membangun kebiasaan finansial yang sehat dan wealth mindset.

Balas HANYA dalam format JSON valid tanpa markdown fence dengan struktur:
{{
  "title": "Judul singkat post",
  "pillar": "{pillar}",
  "hook": "Kalimat hook stop-scroll 1 kalimat",
  "format": "TikTok Carousel (5 Slides)",
  "viralScore": 92,
  "estViews": "180K - 420K",
  "bestTime": "19:30 WIB",
  "theme": "midnight-gold",
  "slides": [
    {{"tag": "HOOK", "headline": "Judul slide 1 max 9 kata", "body": "Subteks pendek max 18 kata"}},
    {{"tag": "REALITA", "headline": "...", "body": "..."}},
    {{"tag": "INSIGHT", "headline": "...", "body": "..."}},
    {{"tag": "AKSI", "headline": "...", "body": "..."}},
    {{"tag": "SIMPAN INI", "headline": "...", "body": "..."}}
  ],
  "caption": "Caption TikTok engaging 2-3 kalimat + CTA save/follow",
  "hashtags": ["#keuangan", "#financialfreedom", "#bangunwealth", "#literasikeuangan", "#tiktokedukasi"],
  "audioVibe": "Minimalist Dark Lo-Fi / Cinematic Piano 92 BPM",
  "researchNote": "Alasan singkat kenapa topik ini berpotensi FYP tinggi",
  "dialogue": [
    {{"agent": "nadia", "text": "Insight riset tren TikTok singkat"}},
    {{"agent": "raka", "text": "Angle copywriting & hook yang dipilih"}},
    {{"agent": "bima", "text": "Arahan desain visual & tipografi"}},
    {{"agent": "sinta", "text": "Keputusan jadwal tayang & target KPI"}}
  ]
}}
"""
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json"}
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)


def fetch_live_tiktok_finance_trends():
    queries = [
        "keuangan pribadi OR dana darurat OR gaji UMR Indonesia",
        "investasi pemula OR harga emas OR reksadana Indonesia",
        "paylater OR utang konsumtif OR hemat uang generasi muda",
        "sandwich generation OR beli rumah OR financial freedom Indonesia",
    ]
    q = random.choice(queries)
    url = f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl=id&gl=ID&ceid=ID:id"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 WealthMindHQ/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        xml_bytes = resp.read()

    root = ET.fromstring(xml_bytes)
    items = root.findall(".//item")
    random.shuffle(items)

    pillars = ["Wealth Mindset", "Money Management", "Financial Habits", "Investasi Pemula", "Build Wealth"]
    formats = ["TikTok Video 9:16 (16s Motion)", "TikTok Carousel (5 Slides)"]
    results = []

    for idx, item in enumerate(items[:8]):
        raw_title = (item.findtext("title") or "").strip()
        if not raw_title:
            continue
        clean_title = raw_title.split(" - ")[0].strip()
        source = raw_title.split(" - ")[-1].strip() if " - " in raw_title else "Live Radar ID"
        lower = clean_title.lower()

        if any(k in lower for k in ["emas", "saham", "reksadana", "investasi", "obligasi"]):
            pillar = "Investasi Pemula"
            hook = f"Ramai dibahas soal '{clean_title[:58]}'—ini cara cerdas melindungi & menumbuhkan uangmu sekarang."
        elif any(k in lower for k in ["paylater", "utang", "pinjol", "cicilan", "kredit"]):
            pillar = "Money Management"
            hook = f"Jangan sampai terjebak! Pelajaran finansial penting dari tren '{clean_title[:55]}'."
        elif any(k in lower for k in ["gaji", "umr", "phk", "kerja", "biaya hidup"]):
            pillar = "Financial Habits"
            hook = f"Realita ekonomi hari ini: '{clean_title[:56]}'—ini 3 langkah bertahan & tetap bisa nabung."
        else:
            pillar = pillars[idx % len(pillars)]
            hook = f"Banyak yang belum sadar dampak '{clean_title[:56]}' ke dompet kita bulan ini."

        results.append({
            "id": f"live-{int(datetime.now().timestamp())}-{idx}",
            "topic": clean_title[:72],
            "pillar": pillar,
            "growth": f"+{random.randint(240, 520)}%",
            "viralScore": random.randint(91, 98),
            "competition": random.choice(["Rendah", "Sangat Rendah", "Sedang"]),
            "hookIdea": hook,
            "bestFormat": formats[idx % len(formats)],
            "estViews": f"{random.randint(180, 380)}K - {random.randint(480, 950)}K",
            "source": f"LIVE • {source}",
            "isLive": True,
        })
    return results


class WealthMindHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def _send_json(self, data, status=200):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def do_GET(self):
        if self.path == "/api/health":
            self._send_json({"ok": True, "time": datetime.now().isoformat()})
            return
        if self.path == "/api/state":
            state = load_state()
            self._send_json({"exists": state is not None, "state": state})
            return
        if self.path == "/api/research/live":
            try:
                trends = fetch_live_tiktok_finance_trends()
                self._send_json({"ok": True, "source": "live_rss", "trends": trends})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e), "trends": []})
            return
        super().do_GET()

    def do_POST(self):
        if self.path == "/api/state":
            try:
                payload = self._read_json()
                save_state(payload)
                self._send_json({"ok": True})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, status=400)
            return

        if self.path == "/api/ai/brainstorm":
            try:
                payload = self._read_json()
                api_key = (payload.get("geminiApiKey") or os.environ.get("GEMINI_API_KEY") or "").strip()
                if not api_key:
                    self._send_json({"mode": "local", "reason": "No Gemini API key configured"})
                    return
                result = call_gemini_brainstorm(
                    api_key=api_key,
                    topic=payload.get("topic", "Kebiasaan finansial membangun wealth dari nol"),
                    pillar=payload.get("pillar", "Wealth Mindset"),
                    account_handle=payload.get("accountHandle", "@bangunfinansial.id"),
                )
                self._send_json({"mode": "gemini", "post": result})
            except Exception as e:
                self._send_json({"mode": "local", "error": str(e)})
            return

        if self.path == "/api/webhook/test":
            try:
                payload = self._read_json()
                webhook_url = (payload.get("webhookUrl") or "").strip()
                if not webhook_url.startswith(("http://", "https://")):
                    self._send_json({"ok": False, "error": "URL Webhook harus diawali http:// atau https://"}, status=400)
                    return
                test_body = json.dumps({
                    "event": "wealthmind.webhook.test",
                    "accountHandle": payload.get("accountHandle", "@bangunfinansial.id"),
                    "message": "Koneksi WealthMind HQ berhasil terhubung!",
                    "timestamp": datetime.now().isoformat(),
                }, ensure_ascii=False).encode("utf-8")
                req = urllib.request.Request(
                    webhook_url,
                    data=test_body,
                    headers={"Content-Type": "application/json", "User-Agent": "WealthMindHQ/1.0"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=15) as resp:
                    self._send_json({"ok": True, "status": resp.status})
            except urllib.error.HTTPError as e:
                self._send_json({"ok": False, "error": f"HTTP {e.code}: {e.reason}"}, status=502)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, status=502)
            return

        if self.path == "/api/tiktok/publish":
            try:
                payload = self._read_json()
                webhook_url = (payload.get("webhookUrl") or os.environ.get("TIKTOK_WEBHOOK_URL") or "").strip()
                token = (payload.get("tiktokToken") or os.environ.get("TIKTOK_ACCESS_TOKEN") or "").strip()
                post = payload.get("post", {})

                if webhook_url.startswith(("http://", "https://")):
                    hook_payload = json.dumps({
                        "event": "wealthmind.tiktok.publish",
                        "accountHandle": payload.get("accountHandle", "@bangunfinansial.id"),
                        "postId": post.get("id"),
                        "title": post.get("title", ""),
                        "pillar": post.get("pillar", ""),
                        "hook": post.get("hook", ""),
                        "caption": post.get("caption", ""),
                        "hashtags": post.get("hashtags", []),
                        "fullCaption": f"{post.get('caption', '')}\n\n{' '.join(post.get('hashtags', []))}".strip(),
                        "scheduledDate": post.get("scheduledDate", ""),
                        "bestTime": post.get("bestTime", ""),
                        "audioVibe": post.get("audioVibe", ""),
                        "slides": payload.get("slideImages", post.get("slides", [])),
                        "sentAt": datetime.now().isoformat(),
                    }, ensure_ascii=False).encode("utf-8")
                    req = urllib.request.Request(
                        webhook_url,
                        data=hook_payload,
                        headers={"Content-Type": "application/json", "User-Agent": "WealthMindHQ/1.0"},
                        method="POST",
                    )
                    with urllib.request.urlopen(req, timeout=25) as resp:
                        self._send_json({
                            "ok": True,
                            "mode": "webhook",
                            "status": resp.status,
                            "message": f"Berhasil dikirim ke Webhook (HTTP {resp.status}) untuk {payload.get('accountHandle', '@bangunfinansial.id')}!",
                            "publishedAt": datetime.now().strftime("%Y-%m-%d %H:%M WIB"),
                        })
                    return

                if not token:
                    self._send_json({
                        "ok": True,
                        "mode": "simulated",
                        "message": "Mode Simulasi: Konten berhasil ditandai Published. Masukkan Webhook URL (Pipedream/Activepieces/Make) atau TikTok Token di Settings untuk auto-upload.",
                        "publishedAt": datetime.now().strftime("%Y-%m-%d %H:%M WIB"),
                        "postId": post.get("id"),
                    })
                    return

                # TikTok Content Posting API v2 (Photo/Draft Init scaffold)
                api_url = "https://open.tiktokapis.com/v2/post/publish/content/init/"
                req_body = json.dumps({
                    "post_info": {
                        "title": post.get("title", "")[:90],
                        "description": f"{post.get('caption', '')} {' '.join(post.get('hashtags', []))}"[:2200],
                        "privacy_level": "SELF_ONLY",
                        "disable_comment": False,
                        "auto_add_music": True,
                    },
                    "source_info": {
                        "source": "PULL_FROM_URL",
                        "photo_cover_index": 0,
                        "photo_images": payload.get("imageUrls", []),
                    },
                    "post_mode": "MEDIA_UPLOAD",
                    "media_type": "PHOTO",
                }).encode("utf-8")
                req = urllib.request.Request(
                    api_url,
                    data=req_body,
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json; charset=UTF-8",
                    },
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=20) as resp:
                    tt_resp = json.loads(resp.read().decode("utf-8"))
                    self._send_json({"ok": True, "mode": "live", "tiktokResponse": tt_resp})
            except urllib.error.HTTPError as e:
                err_body = e.read().decode("utf-8", errors="ignore")
                self._send_json({"ok": False, "mode": "live", "error": f"TikTok API {e.code}: {err_body}"}, status=502)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, status=500)
            return

        self.send_error(404, "Endpoint not found")

    def log_message(self, format, *args):
        pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8765"))
    server = HTTPServer(("127.0.0.1", port), WealthMindHandler)
    print(f"WealthMind HQ AI Agent Dashboard running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down WealthMind HQ server...")
        server.server_close()


if __name__ == "__main__":
    main()

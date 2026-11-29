import json
import os
import sys
import urllib.request
import urllib.error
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

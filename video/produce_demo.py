import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

VIDEO_DIR = Path(r"F:\hackaton\qore-escrow-ai\video")
AUDIO_DIR = VIDEO_DIR / "audio"
RAW_VIDEO_DIR = VIDEO_DIR / "raw_video"
FINAL_MP4 = Path(r"F:\hackaton\qore-escrow-ai\qore-escrow-ai-demo-1080p.mp4")

APP_URL = "http://127.0.0.1:5173"
VIEWPORT = {"width": 1920, "height": 1080}

VOICE_ID = "nPczCjzI2devNBz1zQrb"  # ElevenLabs Brian
MODEL_ID = "eleven_turbo_v2_5"
VOICE_SETTINGS = {"stability": 0.55, "similarity_boost": 0.78}

SCENES = [
    {
        "id": 1,
        "name": "Overview and Live Diana Testnet",
        "text": (
            "Meet QoreEscrow AI, an autonomous post-quantum code-audit and bounty settlement agent "
            "built on QoreChain Diana testnet. Live telemetry streams directly from EVM chain nine thousand eight hundred, "
            "tracking active precompiles, settled bounties, and hard daily spending caps enforced on-chain."
        ),
    },
    {
        "id": 2,
        "name": "PQC Audit Lab, QoreSeal, and Over-Cap Escalation",
        "text": (
            "Inside the Audit Lab, we scan a legacy Solidity vault. Our comment-stripping scanner catches "
            "ECDSA-only verification, a missing possession-proven check, and an unbounded transfer. "
            "One click seals the vulnerability report client-side with ML-KEM-1024 via QoreSeal and signs "
            "a four-thousand-six-hundred-twenty-seven-byte ML-DSA-87 contributor proof. Because the zero-point-eight-five QOR "
            "bounty exceeds the agent's zero-point-six-zero QOR cap, the SpendingRule blocks it and escalates to QoreX."
        ),
    },
    {
        "id": 3,
        "name": "Autonomous Settlement and Smart Account Guardrails",
        "text": (
            "Next, we audit a moderate finding within the cap. The delegated Ed25519 agent settles zero-point-four-five QOR "
            "autonomously via MsgExecuteEVM while the owner's ML-DSA-87 key stays offline. "
            "In Smart Account, the owner opens a fresh six-hundred-block scoped EVM window, inspects the base64url "
            "QoreX proposal URI, and approves the escalated critical bounty."
        ),
    },
    {
        "id": 4,
        "name": "On-Chain Proofs and Open Source Readiness",
        "text": (
            "Finally, the On-Chain Proofs tab maps every Post-Quantum AI Agents requirement to live Diana endpoints: "
            "ML-DSA-87 proof of possession, on-chain KEM key registry, x-abstractaccount spending limits, "
            "scoped EVM windows, and BountyEscrow.sol calling zero-a-zero-one and zero-a-zero-two precompiles. "
            "QoreEscrow AI is MIT open-source and ready for Q-Day."
        ),
    },
]

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def probe_duration_sec(media_path: Path) -> float:
    res = subprocess.run(
        [FFMPEG, "-i", str(media_path)],
        capture_output=True,
        text=True,
    )
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 12.0


def synthesize_audio():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    results = []
    engine_used = "elevenlabs-brian" if api_key else "windows-sapi-fallback"

    for scene in SCENES:
        if api_key:
            out_path = AUDIO_DIR / f"scene_{scene['id']}.mp3"
            if not out_path.exists():
                url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}"
                payload = json.dumps(
                    {"text": scene["text"], "model_id": MODEL_ID, "voice_settings": VOICE_SETTINGS}
                ).encode("utf-8")
                req = urllib.request.Request(
                    url,
                    data=payload,
                    headers={
                        "xi-api-key": api_key,
                        "Content-Type": "application/json",
                        "Accept": "audio/mpeg",
                    },
                    method="POST",
                )
                print(f"[TTS] Generating ElevenLabs Brian scene_{scene['id']}.mp3...")
                with urllib.request.urlopen(req, timeout=60) as resp:
                    out_path.write_bytes(resp.read())
        else:
            out_path = AUDIO_DIR / f"scene_{scene['id']}.wav"
            if not out_path.exists():
                print(f"[TTS] ELEVENLABS_API_KEY not set; synthesizing clean narration scene_{scene['id']}.wav via Windows SAPI...")
                safe_text = scene["text"].replace("'", "''")
                ps_cmd = (
                    "Add-Type -AssemblyName System.Speech; "
                    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                    "$s.Rate = 1; "
                    f"$s.SetOutputToWaveFile('{out_path}'); "
                    f"$s.Speak('{safe_text}'); "
                    "$s.Dispose();"
                )
                subprocess.run(["powershell", "-NoProfile", "-Command", ps_cmd], check=True)

        dur = probe_duration_sec(out_path)
        print(f"[TTS] scene_{scene['id']} -> {dur:.2f}s ({engine_used})")
        results.append({"id": scene["id"], "audio_path": out_path, "duration_sec": dur})

    return results, engine_used


def record_app_video(scene_timings):
    RAW_VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport=VIEWPORT,
            record_video_dir=str(RAW_VIDEO_DIR),
            record_video_size=VIEWPORT,
        )
        page = context.new_page()
        page.goto(APP_URL, wait_until="networkidle")

        # Scene 1: Overview
        t1 = scene_timings[0]["duration_sec"]
        time.sleep(max(3.0, t1 * 0.55))
        page.mouse.wheel(0, 260)
        time.sleep(max(2.0, t1 * 0.45))
        page.mouse.wheel(0, -260)

        # Scene 2: Audit Lab (PR #184 -> Scan -> Seal & Sign -> Escalate)
        t2 = scene_timings[1]["duration_sec"]
        page.get_by_role("button", name="Audit Lab").click()
        time.sleep(1.5)
        page.get_by_role("button", name="Run Autonomous Audit").click()
        time.sleep(2.5)
        page.get_by_role("button", name="1. Encrypt (QoreSeal) & Sign (ML-DSA-87)").click()
        time.sleep(3.5)
        page.get_by_role("button", name="2. Trigger Settlement").click()
        time.sleep(max(2.0, t2 - 9.5))

        # Scene 3: PR #186 -> Autonomous Payout -> Smart Account Tab
        t3 = scene_timings[2]["duration_sec"]
        page.get_by_role("button", name="PR #186").click()
        time.sleep(1.5)
        page.get_by_role("button", name="Run Autonomous Audit").click()
        time.sleep(1.5)
        page.get_by_role("button", name="2. Trigger MsgExecuteEVM Payout").click()
        time.sleep(2.0)
        page.get_by_role("button", name="Smart Account").click()
        time.sleep(2.0)
        page.get_by_role("button", name="Open New Scoped Window").click()
        time.sleep(2.0)
        approve_btns = page.get_by_role("button", name="Approve in QoreX")
        if approve_btns.count() > 0:
            approve_btns.first.click()
        time.sleep(max(2.0, t3 - 11.0))

        # Scene 4: On-Chain Proofs
        t4 = scene_timings[3]["duration_sec"]
        page.get_by_role("button", name="On-Chain Proofs").click()
        time.sleep(max(2.5, t4 * 0.45))
        page.mouse.wheel(0, 320)
        time.sleep(max(2.5, t4 * 0.55))

        video_path = Path(page.video.path())
        context.close()
        browser.close()
        return video_path


def mux_final_mp4(raw_webm: Path, scene_timings):
    concat_audio = VIDEO_DIR / "master_audio.wav"
    inputs = []
    filter_parts = []
    for i, st in enumerate(scene_timings):
        inputs.extend(["-i", str(st["audio_path"])])
        filter_parts.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo[a{i}]")
    concat_in = "".join(f"[a{i}]" for i in range(len(scene_timings)))
    filter_complex = ";".join(filter_parts) + f";{concat_in}concat=n={len(scene_timings)}:v=0:a=1[outa]"

    subprocess.run(
        [FFMPEG, "-y", *inputs, "-filter_complex", filter_complex, "-map", "[outa]", str(concat_audio)],
        check=True,
        capture_output=True,
    )

    subprocess.run(
        [
            FFMPEG,
            "-y",
            "-i",
            str(raw_webm),
            "-i",
            str(concat_audio),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-s",
            "1920x1080",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(FINAL_MP4),
        ],
        check=True,
        capture_output=True,
    )
    dur = probe_duration_sec(FINAL_MP4)
    print(f"\n[DONE] Rendered 1080p demo video: {FINAL_MP4} ({dur:.1f}s, {FINAL_MP4.stat().st_size / 1_048_576:.2f} MB)")


def main():
    scene_timings, engine = synthesize_audio()
    print(f"[VIDEO] Recording 1920x1080 Playwright walkthrough against {APP_URL}...")
    raw_webm = record_app_video(scene_timings)
    print(f"[MUX] Encoding H.264 1080p MP4 with {engine} audio...")
    mux_final_mp4(raw_webm, scene_timings)


if __name__ == "__main__":
    main()

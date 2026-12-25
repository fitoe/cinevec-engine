#!/usr/bin/env python3
"""
Local Fun-CosyVoice 3.0 multi-voice batch synthesizer for `@cinevec/engine` (`lock-spine --tts cosyvoice`).

Reads a JSON job manifest: { "model_dir": "...", "voice_bank": "...", "items": [{ "id", "speaker", "speaker_label", "text", "out_mp3" }] }
Uses distinct voice reference WAVs from `voice_bank/` (narrator_male, girl_clear, queen_regal, elder_warm, dwarf_gruff)
combined with natural-language acting instructions (`inference_instruct2`).
"""
import os
import sys
import json
import time
import subprocess
import torchaudio

COSY_ROOT = os.environ.get("COSYVOICE_ROOT", r"X:\CosyVoice")
os.environ.setdefault("MODELSCOPE_CACHE", os.path.join(COSY_ROOT, ".cache", "modelscope"))
os.environ.setdefault("HF_HOME", os.path.join(COSY_ROOT, ".cache", "huggingface"))
sys.path.append(os.path.join(COSY_ROOT, "third_party", "Matcha-TTS"))
sys.path.append(COSY_ROOT)

from cosyvoice.cli.cosyvoice import AutoModel

ROLE_PROFILES = {
    "narrator":     ("narrator_male.wav", "You are a helpful assistant. 请用温暖沉稳、富有画面感的童话旁白语气讲述。<|endofprompt|>"),
    "mirror":       ("narrator_male.wav", "You are a helpful assistant. 请用神秘低沉、冷静无情的古老神谕语气表达。<|endofprompt|>"),
    "girl":         ("girl_clear.wav",    "You are a helpful assistant. 请用清澈纯真、善良温柔的年轻女孩语气表达。<|endofprompt|>"),
    "queen":        ("queen_regal.wav",   "You are a helpful assistant. 请用傲慢冷艳、充满威严的女王语气表达。<|endofprompt|>"),
    "peddler":      ("queen_regal.wav",   "You are a helpful assistant. 请用沙哑狡黠、假装慈祥诱惑的老妇人语气表达。<|endofprompt|>"),
    "elder":        ("elder_warm.wav",    "You are a helpful assistant. 请用慈祥而严肃、语重心长的长者语气表达。<|endofprompt|>"),
    "gruff":        ("dwarf_gruff.wav",   "You are a helpful assistant. 请用粗犷憨厚、略带急躁的语气表达。<|endofprompt|>"),
    "prince":       ("elder_warm.wav",    "You are a helpful assistant. 请用深情温柔、坚定真诚的年轻王子语气表达。<|endofprompt|>"),
}

def pick_profile(speaker: str, label: str, voice_bank: str):
    key = "narrator"
    s = f"{speaker} {label}".lower()
    if "魔镜" in s or "mirror" in s:
        key = "mirror"
    elif any(k in s for k in ("snow_white", "princess", "白雪", "girl", "child")):
        key = "girl"
    elif any(k in s for k in ("peddler", "货郎", "老太婆", "农妇", "witch")):
        key = "peddler"
    elif any(k in s for k in ("queen", "王后", "女皇")):
        key = "queen"
    elif any(k in s for k in ("grumpy", "huntsman", "猎人", "暴躁", "guard")):
        key = "gruff"
    elif any(k in s for k in ("prince", "王子", "hero")):
        key = "prince"
    elif any(k in s for k in ("elder", "gentle", "矮人", "长老", "old")):
        key = "elder"

    wav_name, instruct = ROLE_PROFILES[key]
    ref_wav = os.path.join(voice_bank, wav_name)
    if not os.path.exists(ref_wav):
        ref_wav = os.path.join(COSY_ROOT, "asset", "zero_shot_prompt.wav")
    return ref_wav, instruct

def main():
    if len(sys.argv) < 2:
        print("Usage: cosyvoice-synth.py <manifest.json>", file=sys.stderr)
        sys.exit(1)
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        job = json.load(f)

    model_dir = job.get("model_dir") or os.path.join(COSY_ROOT, "pretrained_models", "Fun-CosyVoice3-0.5B")
    voice_bank = job.get("voice_bank") or os.path.join(COSY_ROOT, "voice_bank")
    items = job.get("items", [])
    if not items:
        return

    print(f"[COSYVOICE-CLI] Loading {model_dir} (fp16=False) for {len(items)} cues...", flush=True)
    model = AutoModel(model_dir=model_dir, fp16=False)
    for idx, it in enumerate(items, 1):
        out_mp3 = it["out_mp3"]
        wav_tmp = out_mp3 + ".tmp.wav"
        ref_wav, instruct = pick_profile(it.get("speaker", ""), it.get("speaker_label", ""), voice_bank)
        t0 = time.time()
        for j in model.inference_instruct2(it["text"], instruct, ref_wav, stream=False):
            torchaudio.save(wav_tmp, j["tts_speech"], model.sample_rate)
            break
        subprocess.run(
            ["ffmpeg", "-y", "-i", wav_tmp, "-ar", "44100", "-ac", "1", "-b:a", "128k", out_mp3],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        if os.path.exists(wav_tmp):
            os.remove(wav_tmp)
        print(f"  [{idx}/{len(items)}] {it['id']} ({os.path.basename(ref_wav)}) -> {os.path.getsize(out_mp3)}B ({time.time()-t0:.1f}s)", flush=True)

if __name__ == "__main__":
    main()

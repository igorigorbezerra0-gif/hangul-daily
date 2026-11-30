"""Generate MP3 audio for every Korean string in content/texts.json using free Edge neural voices.
Run once after adding content:  node scripts/collect_texts.mjs && .venv/Scripts/python scripts/gen_audio.py
Already-generated files are skipped, so re-running only creates audio for new content."""
import asyncio, hashlib, json, pathlib, sys
sys.stdout.reconfigure(encoding="utf-8")
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
# Hyunsu (multilingual) was removed: it glitched on short words. SunHi (female) is the default voice in the app.
VOICES = [("sunhi", "ko-KR-SunHiNeural"), ("injoon", "ko-KR-InJoonNeural")]

def h(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]

FORCE = "--force" in sys.argv  # regenerate everything (after changing voice settings)

def spoken(text: str) -> str:
    """A lone word gets a period, so the voice reads it with natural falling intonation."""
    return text if text[-1] in ".?!" or len(text) > 8 else text + "."

async def one(sem, text, vid, vname, rate):
    path = OUT / vid / f"{h(text)}.mp3"
    if path.exists() and path.stat().st_size > 0 and not FORCE:
        return True
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(spoken(text), vname, rate=rate).save(str(path))
                return True
            except Exception as e:  # network hiccup: retry
                if attempt == 2:
                    print("FAIL", text, vid, e)
                await asyncio.sleep(1.5)
    return False

async def main():
    data = json.loads((ROOT / "content" / "texts.json").read_text("utf-8"))
    multi = set(data["multiVoice"])
    for vid, _ in VOICES:
        (OUT / vid).mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(6)
    jobs, files = [], {}
    for t in data["all"]:
        # isolated syllables/short words are read a bit slower so the sound is clear
        # natural speed: slowing the voice at generation makes it sound artificial (use 🐢 in the app instead)
        rate = "-8%" if len(t) <= 2 else "+0%"
        vs = [0, 1] if t in multi else [0]
        files[t] = {"h": h(t), "v": vs}
        for i in vs:
            jobs.append(one(sem, t, VOICES[i][0], VOICES[i][1], rate))
    results = await asyncio.gather(*jobs)
    # keep only voices that really exist on disk
    for t, f in files.items():
        f["v"] = [i for i in f["v"] if (OUT / VOICES[i][0] / f"{f['h']}.mp3").exists() and (OUT / VOICES[i][0] / f"{f['h']}.mp3").stat().st_size > 1000]
    manifest = {"voices": [v for v, _ in VOICES], "files": {t: f for t, f in files.items() if f["v"]}}
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), "utf-8")
    print(f"done: {sum(results)}/{len(results)} files, {len(manifest['files'])} texts")

asyncio.run(main())

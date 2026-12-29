import hashlib, pathlib, urllib.parse, urllib.request, time

dest = pathlib.Path(__file__).parent / "sounds"
dest.mkdir(exist_ok=True)
files = {
    "engine": "WWS VolkswagenBeetle8211engine.ogg",
    "siren": "WWS Policecarsiren.ogg",
    "birds": "Sounds of Chougania,Devgadh Baria.ogg",
    "steps": "Walking-on-gravel-38827.ogg",
    "horn": "Car Horn.wav",
    "rain": "Rain.ogg",
}
for key, title in files.items():
    name = title.replace(" ", "_")
    digest = hashlib.md5(name.encode()).hexdigest()
    url = "https://upload.wikimedia.org/wikipedia/commons/" + digest[0] + "/" + digest[:2] + "/" + urllib.parse.quote(name)
    target = dest / (key + pathlib.Path(name).suffix)
    if target.exists() and target.stat().st_size > 100:
        print(key, "already present")
        continue
    req = urllib.request.Request(url, headers={"User-Agent": "MaatiVillageGame/1.0 (local game sound assets)"})
    with urllib.request.urlopen(req, timeout=20) as response:
        data = response.read()
    if not (data.startswith(b"OggS") or data.startswith(b"RIFF")):
        raise ValueError(f"Unexpected response for {key}")
    target.write_bytes(data)
    print(key, len(data), url, flush=True)

"""Pulls the still frames used on the site out of a draft of the demo, and packs the
heightmap for the in-browser IDE. Run again when you have a new draft:

    python tools/make_frames.py "D:/DaVinci Edits/ClaudeEdits/DS_Demo_Draft_1.1.mp4"
"""
import base64, os, sys
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO = sys.argv[1] if len(sys.argv) > 1 else "D:/DaVinci Edits/ClaudeEdits/DS_Demo_Draft_1.1.mp4"
HEIGHTMAP = "E:/heightMap/Assets/heigthmap.png"

# seconds into the draft
TIMES = [6, 12, 16, 20, 25, 27, 31, 37, 40, 44, 51, 53, 57, 65, 71, 78, 87, 94, 99, 109, 112, 120, 123,
         128, 132, 141, 144, 160, 166, 180, 191, 194, 212, 216, 224, 227, 236, 247, 262, 275, 280, 293, 305]

out = os.path.join(ROOT, "assets", "frames")
os.makedirs(out, exist_ok=True)
cap = cv2.VideoCapture(VIDEO)
if not cap.isOpened():
    sys.exit("Cannot open " + VIDEO)
for t in TIMES:
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, frame = cap.read()
    if not ok:
        print("no frame at", t)
        continue
    frame = cv2.resize(frame, (960, 540), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(out, "f%03d.jpg" % t), frame, [cv2.IMWRITE_JPEG_QUALITY, 82])

img = cv2.imread(HEIGHTMAP, cv2.IMREAD_GRAYSCALE)
if img is not None:
    img = cv2.resize(img, (128, 128), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(ROOT, "assets", "heightmap.png"), img)
    data = base64.b64encode(img.tobytes()).decode()
    with open(os.path.join(ROOT, "js", "images.js"), "w") as f:
        f.write("/* images.js - pictures that stbi_load() can open inside the IDE (made by tools/make_frames.py) */\n")
        f.write("window.DS_IMAGES = { 'heightmap.png': { w: 128, h: 128, n: 1, bytes() { return Uint8Array.from(atob(\n'%s'), c => c.charCodeAt(0)); } } };\n" % data)
print("frames:", len(os.listdir(out)))

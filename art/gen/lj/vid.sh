cd "$(dirname "$0")"; V=/data/home/.local/bin/grok-media
P="The athlete sprints fast in place like on an invisible treadmill, strict side profile view facing right: energetic full sprint cycle, knees lifting high, back foot kicking up behind, arms pumping, a short airborne moment on every stride with both feet off the ground, quick steady cadence. Running, never walking. The athlete stays exactly in the center of the frame at the same size, whole body always visible head to shoes. Locked static camera, no zoom, no pan. Background stays a perfectly flat uniform pure chroma key green screen, no floor, no shadow, nothing else appears. Sound: fast footsteps."
for c in red blue purple yellow; do
 until [ -s $c-run.png ]; do sleep 5; done; sleep 2
 /tmp/v/bin/python - $c <<'PY'
import sys
from PIL import Image
c=sys.argv[1]; i=Image.open(c+'-run.png').convert('RGB'); k=1290/i.height; i=i.resize((int(i.width*k),1290),3)
o=Image.new('RGB',(1152,1536),i.getpixel((4,4))); o.paste(i,((1152-i.width)//2,123)); o.save('/tmp/lj-'+c+'.jpg',quality=95)
PY
 for t in 1 2; do [ -s run-$c.mp4 ] || $V video "$P" run-$c.mp4 --image /tmp/lj-$c.jpg --duration 6 --aspect 3:4; done
done
echo TELOS-VIDEO

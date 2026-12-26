# πόζα τρεξίματος και μετά βίντεο τρεξίματος από αυτή
cd "$(dirname "$0")"
G=/data/home/.local/bin/gpt-image
K="Keep exactly the same person, face, hair, clothes, shoes, harpoon launcher, photorealistic style, lighting and body scale. Whole body visible head to shoes with margin. Background perfectly flat uniform pure chroma key green #00FF00, no shadow, no floor, no text."
R="Same character now RUNNING fast to the right, side profile view: caught mid-stride with both feet off the ground, front knee lifted high, back leg kicked behind with bent knee, torso leaning slightly forward. Both hands still hold the harpoon launcher upright in front of the chest, pointing straight up."
P="The character runs fast in place like on an invisible treadmill, strict side profile view facing right: energetic full running cycle, knees lifting high, back foot kicking up behind, a short airborne moment on every stride with both feet off the ground, quick steady cadence of three steps per second. Running, never walking. Both hands keep holding the harpoon launcher upright, pointing straight up in front of the chest, almost still. The character stays exactly in the center of the frame at the same size, whole body always visible head to shoes. Locked static camera, no zoom, no pan. Background stays a perfectly flat uniform pure chroma key green screen, no floor, no shadow. Never fires, nothing else appears. Sound: fast footsteps."
for c in "$@"; do
  until [ -s $c.png ]; do sleep 3; done; sleep 1
  [ -s $c-run.png ] || $G "$R $K" $c-run.png --aspect 2:3 --image $c.png || $G "$R $K" $c-run.png --aspect 2:3 --image $c.png
  python3 - $c <<'PY'
import sys
from PIL import Image
c=sys.argv[1]; i=Image.open(c+'-run.png').convert('RGB'); i=i.resize((int(i.width*.84),int(i.height*.84)),3)
o=Image.new('RGB',(1152,1536),i.getpixel((3,3))); o.paste(i,((1152-i.width)//2,(1536-i.height)//2)); o.save('/tmp/start-'+c+'.jpg',quality=95)
PY
  [ -s run-$c.mp4 ] || /data/home/.local/bin/grok-media video "$P" run-$c.mp4 --image /tmp/start-$c.jpg --duration 6 --aspect 3:4 || /data/home/.local/bin/grok-media video "$P" run-$c.mp4 --image /tmp/start-$c.jpg --duration 6 --aspect 3:4
done

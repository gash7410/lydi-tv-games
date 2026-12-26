# δεύτερες πόζες (ζαλισμένος, πανηγυρίζει) και το θυμωμένο φουσκόψαρο
cd "$(dirname "$0")"
until [ -s puffer.png ]; do sleep 3; done; sleep 2
G=/data/home/.local/bin/gpt-image
K="Keep exactly the same person, face, hair, clothes, shoes, harpoon launcher, photorealistic style, lighting, body scale and three-quarter view facing right. Whole body visible head to shoes with margin. Background perfectly flat uniform pure chroma key green #00FF00, no shadow, no floor, no text, no extra effects."
e(){ [ -s $2.png ] || $G "$3 $K" $2.png --aspect 2:3 --image $1.png || $G "$3 $K" $2.png --aspect 2:3 --image $1.png; }
for c in red blue purple yellow; do
  e $c $c-stun "Same character but now dizzy and dazed after being bumped: standing unsteadily with wobbly bent knees, leaning back a little, one hand on the head, eyes half closed, funny confused grimace, the harpoon launcher hanging down in the other hand."
  e $c $c-win "Same character but now celebrating a victory: big happy smile, one fist raised high in the air, the other hand holding the harpoon launcher at the side, joyful energetic stance with feet on the ground."
done
[ -s puffer-mad.png ] || $G "Same pufferfish, same size, position, style and view, but now furious: mouth wide open showing the beak teeth, eyes glaring, skin flushed red-orange, spikes fully raised. Background perfectly flat uniform pure chroma key green #00FF00, no text." puffer-mad.png --aspect 1:1 --image puffer.png

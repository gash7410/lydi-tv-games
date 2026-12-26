# Άλμα εις μήκος: 4 αθλητές (τρέξιμο + φύλλο με 6 πόζες), στάδιο, ταρτάν, άμμος
cd "$(dirname "$0")"
G=/data/home/.local/bin/gpt-image; V=/data/home/.local/bin/grok-media
try(){ [ -s "$2" ] || $G "$@" || $G "$@" || echo "ΑΠΕΤΥΧΕ $2"; }
K="Photorealistic sports photography, sharp, soft even studio light. Whole body visible head to shoes with margin around. Background perfectly flat uniform pure chroma key green #00FF00, no shadow, no floor, no text, no logos, no numbers."
declare -A W=(
 [red]="athletic young man, short dark curly hair, light beard, olive Mediterranean skin, wearing a bright red athletics singlet and red sprint shorts with thin white side stripes, white track spikes"
 [blue]="athletic young woman, long blonde hair in a high ponytail, fair skin, wearing a bright sky blue athletics crop singlet and sky blue sprint shorts with thin white side stripes, white track spikes"
 [purple]="athletic young Black man, short cropped hair, dark brown skin, big friendly face, wearing a vivid purple athletics singlet and purple sprint shorts with thin white side stripes, white track spikes"
 [yellow]="athletic young woman, dark brown hair in a braid, tan skin, wearing a bright golden yellow athletics crop singlet and golden yellow sprint shorts with thin white side stripes, white track spikes")
try "Night athletics stadium grandstand seen straight from the infield, exactly side-on and level: full packed crowd in the stands with tiny phone lights, flags, a dark blue evening sky strip with bright floodlight towers at the top, a plain dark blue low barrier wall along the bottom edge. Wide panoramic, symmetrical perspective-free frontal view, photorealistic, cinematic, slightly soft background focus. No text, no logos, no athletes." stadium.jpg --aspect 16:9
try "Seamless top-down macro texture of terracotta red synthetic rubber running track surface, fine granules, perfectly even lighting, no lines, no text, photorealistic" track.jpg --aspect 1:1
try "Seamless top-down texture of freshly raked golden long jump sand pit, fine parallel rake lines, soft even light, photorealistic, no objects, no text" sand.jpg --aspect 1:1
for c in red blue purple yellow; do
 try "Full body strict side profile photo of an ${W[$c]}, SPRINTING at full speed to the right: caught mid-stride with both feet off the ground, front knee lifted high, back leg kicked behind, arms pumping. $K" $c-run.png --aspect 2:3
 try "Sprite sheet: the SAME athlete (identical face, hair, kit, shoes) in SIX separate full body poses arranged in a clean grid of 3 columns and 2 rows, large empty green gaps between figures, all the same scale, all seen in strict side profile facing right. Top row: 1) standing ready at the start of the run-up, one foot forward, leaning slightly forward, focused; 2) powerful one-leg long jump take-off, one knee driven high, arms up, body stretched; 3) long jump hang phase in mid-air, body arched backwards, both arms raised overhead, legs trailing behind. Bottom row: 4) long jump landing phase in mid-air, body folded, both legs stretched straight forward horizontally, arms reaching forward; 5) sitting just landed, legs forward with bent knees, hands behind, happy surprised face; 6) standing celebrating wildly with both fists up, mouth open, joyful. $K" $c-sheet.png --aspect 3:2 --image $c-run.png
done
echo TELOS-EIKONES

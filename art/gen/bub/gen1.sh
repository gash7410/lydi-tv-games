cd "$(dirname "$0")"
G=/data/home/.local/bin/gpt-image
ST="Photorealistic full-body video game character render, AAA quality, natural human proportions (about 6 heads tall), realistic skin, hair and fabric, soft daylight from upper left. Three-quarter side view facing RIGHT, standing relaxed and ready, knees slightly bent. Holds with both hands, in front of the chest, a compact brass-and-wood harpoon launcher pointing STRAIGHT UP vertically, its muzzle a little higher than the top of the head and clearly in front of the face. Whole body visible from head to shoes with margin all around, centered. Background: perfectly flat uniform pure chroma key green #00FF00, no shadow, no floor, no gradient, no green light on the character. No text, no outlines, not a cartoon."
c(){ [ -s $1.png ] || $G "$2 $ST" $1.png --aspect 2:3 || $G "$2 $ST" $1.png --aspect 2:3; }
c red "A sturdy Greek fisherman in his fifties, short grey beard, navy fisherman cap, vivid RED knitted sweater, dark trousers, brown leather boots."
c blue "An athletic young woman freediver, dark ponytail, diving mask pushed up on her forehead, vivid BLUE and black wetsuit jacket and leggings, neoprene sneakers."
c purple "A young woman inventor with curly auburn hair, brass goggles on her head, vivid PURPLE leather jacket, dark grey cargo trousers, black boots."
c yellow "A cheerful young man in his twenties with short curly black hair and brown skin, vivid YELLOW sailing rain jacket with the hood down, dark jeans, white sneakers."
B="Studio macro photograph of one single perfect spherical soap bubble floating, exactly centered, filling 88 percent of the frame, on a pure solid black background. Extremely realistic thin transparent film with swirling iridescent interference bands, bright crisp rim, curved window reflections at upper left and a smaller inverted reflection at lower right, transparent dark center. No other bubbles, no text."
b(){ [ -s $1.png ] || $G "$B $2" $1.png --aspect 1:1 || $G "$B $2" $1.png --aspect 1:1; }
b film "Colors: natural full rainbow interference: magenta, cyan, gold and green swirls."
P="Photorealistic pufferfish, underwater wildlife photography, facing the camera slightly turned to the right, whole fish visible with margin, centered. Background: perfectly flat uniform pure chroma key green #00FF00, no shadow, no water, no bubbles, no text."
f(){ [ -s $1.png ] || $G "$2 $P" $1.png --aspect 1:1 || $G "$2 $P" $1.png --aspect 1:1; }
f puffer "Fully inflated round body with spikes, purple-brown back with dark spots and white belly, big shiny eyes, grumpy funny expression."

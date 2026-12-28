G="${GERADOR:?caminho do gerar.sh do gerador local}"; s=$1; shift
B="Epic video game boss character portrait, stylized 3D collectible sculpture in smooth dark gray and light gray clay, glowing red eyes and a few glowing red accents, strong unmistakable silhouette, menacing but fun, dramatic red rim light, waist-up, centered, whole head and shoulders in frame, pure black background, no text, no letters, no gore. Character:"
for n in "$@"; do case $n in
 tempo) c="an ancient time titan whose chest is a big clock face, body made of clockwork gears, hourglass shoulders, stealing hours.";;
 folia) c="an elegant vampire baroness of carnival wearing an ornate feathered half mask and a tall feather crown, sly smile.";;
 hidra) c="a hydra monster: one thick reptile body splitting into five long serpent necks fanned out, each ending in a snake dragon head with open mouth, five snake heads in total, only reptile heads, no human face.";;
 guardiao) c="a towering Thai temple guardian giant (yaksha) with a tall ornate pointed crown, tusks, bulging eyes and traditional ornate armor, holding a big club upright.";;
 colosso) c="a massive stone golem covered in cracks and moss, huge boulder shoulders, tiny head, heavy and immovable, red light inside the cracks.";;
 gelo) c="a beautiful evil ice queen, clearly a woman, long flowing white hair, elegant feminine face, tall crown of sharp icicles, high frozen collar and icy gown, pale blue skin.";;
 kraken) c="a giant kraken octopus monster emerging from an old sofa, tentacles wrapping the sofa arms, one tentacle holding a TV remote.";;
 cao) c="three separate growling wolf-dog heads side by side on one muscular body: left head, center head and right head, all three fully visible, all with glowing red eyes, spiked collars.";;
 sombra) c="a dark shadow twin of an athlete, smooth faceless black figure with only two glowing red eyes, arms crossed, stepping out of a cracked mirror frame.";;
 ceifador) c="a hooded grim reaper with a long scythe, inside the hood only two red eyes, small red flames being snuffed out around the hands.";;
 gravidade) c="a colossal western dragon with horns and spread wings, wearing a heavy barbell loaded with big round gym weight plates across its shoulders, thick iron chains.";;
 ceia) c="a huge grumpy ogre king with a crooked crown, big belly, a royal cape, sitting behind a feast table with a whole roast turkey on a platter, holding a fork and a knife.";;
esac; echo "$B $c" > p-$n.txt; L=640 A=640 T=1 bash $G "$(cygpath -m $PWD/f/$n.png)" $s p-$n.txt >/dev/null; done

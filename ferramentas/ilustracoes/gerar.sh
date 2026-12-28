# gerar.sh SEMENTE nome...
G="${GERADOR:?caminho do gerar.sh do gerador local}"; s=$1; shift
for n in "$@"; do
 case $n in
  barra-pronada|negativa-na-barra) v="Pull-up. The figure is seen from BEHIND, camera behind the person: only the muscular back, back of the head without any face, buttocks and calves are visible; no chest, no abs.";;
  barra-escapular) v="Hanging from a bar with straight arms. The figure is seen from BEHIND, camera behind the person: only the muscular back, back of the head without any face, buttocks and calves are visible; no chest, no abs.";;
  barra-supinada) v="Chin-up. The figure is seen from BEHIND at a three-quarter angle, camera behind the person: the muscular back, back of the head without any face, buttocks and calves are visible; no chest, no abs.";;
  capa-costas) v="Close-up from BEHIND of the upper body, double biceps pose with both fists raised, camera behind the person: only the muscular back and the back of the head without any face are visible; no chest, no abs.";;
  capa-peito|capa-abdomen) v="Close-up of the upper body from the front, standing, both hands on the hips, big chest and defined abs.";;
  capa-perna) v="Close-up of the hips and legs from the front three-quarter angle, standing, strong defined thighs and calves.";;
  capa-braco) v="Close-up of the upper body from the front, double biceps pose with both fists raised, big arms.";;
  dead-hang) v="Dead hang from a bar with straight arms, seen from the front.";;
  flexao*) v="Push-up, bottom position.";; prancha) v="Forearm plank, forearms flat on the floor.";;
  remada*|face-pull) v="Seen from BEHIND at a three-quarter angle, the muscular back is visible, back of the head. Inverted row on two wooden gymnastic rings hanging from black straps, body leaning back face up, both legs straight and together, body in one straight leaning line, both heels on the floor, hands gripping the rings.";;
  mergulho*) v="Ring dip on two wooden gymnastic rings hanging from black straps, hands gripping the rings beside the hips, knees bent, feet off the floor.";;
  rosca*) v="Standing barbell curl, both hands gripping the bar with palms up, round weight plates at both ends.";;
  agachamento) v="Bodyweight squat, arms straight forward.";; passada) v="Forward lunge, back knee close to the floor.";;
  agachamento-bulgaro) v="Bulgarian split squat, both hands clasped together in front of the chest, the back foot rests on top of the dark bench behind.";;
 esac
 (cat prompt.txt; echo "$v") > pr-$n.txt
 L=640 A=640 T=1 bash $G "$(cygpath -m $PWD/fim/$n.png)" $s pr-$n.txt "$(cygpath -m $PWD/ref/$n.png)" >/dev/null; echo $n; done

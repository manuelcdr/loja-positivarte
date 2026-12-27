rm -f fimE e.log
python3 artes-dos-diferenciais.py
for n in vinil resina camadas relevo papel1 papel2 papel3 caixa cestos sol livros suculentas mudas filtro macrame avenca jiboia; do
 case $n in jiboia|avenca|filtro|macrame|sol) h=720;; *) h=440;; esac
 python3 enf.py $n en/$n.png $h 72 2>&1 | grep Error >> e.log; python3 enf.py $n en/k-$n.png $h 40 mascara 2>&1 | grep Error >> e.log; done
python3 enf.py jiboia en/v-720.png 720 40 vazio 2>&1 | grep Error >> e.log; python3 enf.py cestos en/v-440.png 440 40 vazio 2>&1 | grep Error >> e.log
python3 enf.py muro en/muro.png 1100 64 2>&1 | grep Error >> e.log
touch fimE

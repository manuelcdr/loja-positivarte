rm -f fim3 pts.txt
python3 cenas.py mesa-p /tmp/x.png 40 1 2>&1 | grep PTS >> pts.txt
for m in parede-p kit caixa mesa-h parede-h; do python3 cenas.py $m f-$m.png 1080 32 2>&1 | grep -E 'Error|PTS' >> pts.txt; done
for m in tampa-p tampa-h; do python3 cenas.py $m f-$m.png 900 32 2>&1 | grep -E 'Error' >> pts.txt; done
for m in mesa-p parede-p mesa-h parede-h caixa; do python3 cenas.py $m m-$m.png 1000 32 mapa 2>&1 | grep -E 'Error' >> pts.txt; done
for m in parede-p parede-h caixa; do python3 cenas.py $m s-$m.png 1080 32 sem 2>&1 | grep -E 'Error' >> pts.txt; done
touch fim3

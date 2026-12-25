r(){ E=$1 python3 cenas.py $2 n/$3.png $4 $5 $6 2>&1 | grep Error >> novo.log; echo "OK $3" >> novo.log; }
echo inicio > novo.log
r 10.5 parede-p parede-l 1200 36 vazio; python3 vazia.py parede 2>&1 | grep Error >> novo.log; python3 vazia.py kit 2>&1 | grep Error >> novo.log; echo "OK vazias" >> novo.log
r 0 kit kit 1500 36 ""; r 0 mesa-p mesa 1200 32 vazio; r 10.5 mesa-p mesa-l 1200 36 vazio; r 0 parede-p parede 1200 32 vazio
A=$(python3 -c "print(','.join(str(v) for v in range(-64,65,4)))")
python3 giro.py $A 1000 32 > giro/log.txt 2>&1; echo "OK giro" >> novo.log
python3 gkit.py $A 1500 32 > gkit/log.txt 2>&1; echo "OK gkit" >> novo.log

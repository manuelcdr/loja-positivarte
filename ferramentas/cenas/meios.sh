A=-62,-58,-54,-50,-46,-42,42,46,50,54,58,62
python3 giro.py $A 1000 32 > giro/logm.txt 2>&1; python3 gkit.py $A 1500 32 > gkit/logm.txt 2>&1
python3 prof.py $A > giro/logpm.txt 2>&1; python3 pkit.py $A > gkit/logpm.txt 2>&1; echo "OK meios" >> novo.log

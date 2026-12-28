# Library of breaking waves

The sections in `src/assets/surf/breaker.bin` are computed, not drawn. Needed: Java 17, Python with numpy, node for the pictures. No other packages. About 40 minutes on 12 cores.

```sh
cd scenes/beach/build/breaker
OUT=../../.cache/breaker; mkdir -p $OUT/flow
java -Xmx8g Bem.java $OUT/bem spill weak strong            # potential flow until the lip lands, about 25 min
javac -d $OUT/cls Flow.java
run() { java -Xmx3g -XX:+UseSerialGC -cp $OUT/cls Flow $OUT/bem $1 $2 44 $OUT/flow/$1-$2.gz .45 $3; }
for seed in 1 2 3 4; do run strong $seed 14.6 & run weak $seed 9 & run spill $seed 9 & done; wait   # particles and grid: blow, splash, bore; one core each
python library.py $OUT/bem $OUT/flow ../../src/assets/surf/breaker.bin ../../src/assets/surf/breaker.json
node draw.cjs ../../src/assets/surf/breaker.bin $OUT/sections.png
python checks.py $OUT/bem spill,weak,strong
```

- `Bem.java`: a solitary wave runs up a slope and turns over. Boundary integral of Cauchy, after Vinje and Brevig (1981).
- `Flow.java`: free-surface flow after the contact, APIC with cut cells, begins with the water of the first solver.
- `library.py`: lays the front at x = 0, sets the same marks along every section, averages the runs, packs half floats.
- `checks.py`: breaking index, free fall and speed of the lip.
- `draw.cjs`: pictures of the packed sections.

What the numbers of the file mean stands in `src/shaders/breaker.glsl`; the order of the bytes in `pack.py`. After about 8 sqrt(H/g) all kinds
end in the same bore, that of the strong plunger. The splash of the strong plunger is held at .92 H: the section reaches 1.33 H, because in two
dimensions the sheet cannot tear along the crest and the solver has no air to slow it down.

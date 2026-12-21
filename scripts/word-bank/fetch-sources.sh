#!/usr/bin/env bash
# Download the open Bible data the word-bank scripts read (not committed).
# Usage: WORD_BANK_DATA=/some/dir bash scripts/word-bank/fetch-sources.sh
set -euo pipefail
D="${WORD_BANK_DATA:-.word-bank-data}"; mkdir -p "$D/wlc" "$D/sblgnt"
R=https://raw.githubusercontent.com
curl -fsS -o "$D/KJV.json" $R/scrollmapper/bible_databases/master/formats/json/KJV.json
curl -fsS -o "$D/ChiUn.json" $R/scrollmapper/bible_databases/master/formats/json/ChiUn.json
curl -fsS -o "$D/strongs-hebrew.js" $R/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js
curl -fsS -o "$D/strongs-greek.js" $R/openscriptures/strongs/master/greek/strongs-greek-dictionary.js
for b in Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal; do
  curl -fsS -o "$D/wlc/$b.xml" $R/openscriptures/morphhb/master/wlc/$b.xml
done
i=61
for b in Mt Mk Lk Jn Ac Ro 1Co 2Co Ga Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Re; do
  curl -fsS -o "$D/sblgnt/$i-$b-morphgnt.txt" $R/morphgnt/sblgnt/master/$i-$b-morphgnt.txt; i=$((i+1))
done
echo "done: $D"

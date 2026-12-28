#!/bin/bash
# Genera control/entreno/Training.apk y app.json sin Android Studio.
# Uso: bash tools/training-apk/construye.sh <número de versión> "Qué trae"
# La clave de la firma vive fuera del repo: sin ella no se puede actualizar una app ya instalada.
set -e; cd "$(dirname "$0")"; V=${1:?falta la versión}; NOTAS=${2:?falta qué trae}; RAIZ=${CLAUDE_RAIZ:-$HOME/Desktop/Claude}
H=$(cygpath -m $RAIZ/Cache/android); D=$(cygpath -m $RAIZ/Proyectos/training-apk/firma); J="/c/Program Files/Eclipse Adoptium/jdk-21.0.11.10-hotspot/bin"; A=$H/aapt2/aapt2.exe; P=app/homelab/training; OUT=../../control/entreno
rm -rf sal; mkdir -p sal/{gen,clases,dex,firma}
$A compile --dir res -o sal/res.zip
$A link -o sal/base.apk -I $H/android-all.jar --manifest AndroidManifest.xml --java sal/gen --min-sdk-version 26 --target-sdk-version 34 --version-code $V --version-name $V.0 sal/res.zip
"$J/javac" -nowarn -encoding UTF-8 -source 11 -target 11 -Xlint:-options -cp $H/android-all.jar -d sal/clases src/$P/*.java sal/gen/$P/R.java
"$J/java" -cp $H/r8-8.13.19.jar com.android.tools.r8.D8 --release --min-api 26 --lib $H/android-all.jar --lib "$(cygpath -m "${J%/bin}")" --output sal/dex sal/clases/$P/*.class
python -c "import zipfile;z=zipfile.ZipFile('sal/base.apk','a',zipfile.ZIP_DEFLATED);z.write('sal/dex/classes.dex','classes.dex');z.close()"
if [ ! -f $D/training.p12 ]; then mkdir -p $D; python -c "import secrets;print(secrets.token_hex(24),end='')" > $D/clave-firma.txt; "$J/keytool" -genkeypair -keystore $D/training.p12 -storetype PKCS12 -storepass:file $D/clave-firma.txt -alias training -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Training"; fi
"$J/javac" -cp $H/apksig-8.13.2.jar -d sal/firma firma/Firma.java
"$J/java" -cp "$H/apksig-8.13.2.jar;sal/firma" Firma sal/base.apk $OUT/Training.apk $D/training.p12 $D/clave-firma.txt
V=$V NOTAS=$NOTAS python -c "import json,os;a=json.load(open('$OUT/app.json',encoding='utf-8'));open('$OUT/app.json','w',encoding='utf-8',newline='\n').write(json.dumps({**a,'version':int(os.environ['V']),'notes':os.environ['NOTAS']},ensure_ascii=False)+'\n')"
$A dump badging $OUT/Training.apk | grep -E "^package|sdkV|targetS|uses-perm|launchable|application:"
python -c "
import zipfile,struct
f=open('$OUT/Training.apk','rb');z=zipfile.ZipFile(f)
i=z.getinfo('resources.arsc');f.seek(i.header_offset+26);n,e=struct.unpack('<HH',f.read(4));o=i.header_offset+30+n+e
assert i.compress_type==0 and o%4==0,'resources.arsc mal alineado';print(z.namelist())"
ls -la $OUT/Training.apk

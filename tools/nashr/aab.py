"""Android do'kon paketidagi o'yinni yangisiga almashtiradi: aab.py <paket.aab> <yig'ilgan o'yin papkasi>. Paket imzosiz bo'lishi kerak."""
import os
import sys
import zipfile

bundle, web = sys.argv[1:3]
WEB = 'base/assets/web/'
fresh = bundle + '.yangi'
with zipfile.ZipFile(bundle) as old, zipfile.ZipFile(fresh, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as new:
    if any(n.startswith('META-INF/') and n.endswith(('.SF', '.RSA', '.EC')) for n in old.namelist()):
        sys.exit("paket imzolangan: imzosiz nusxa kerak")
    for item in old.infolist():
        if not item.filename.startswith(WEB):
            new.writestr(item, old.read(item))
    for folder, _, names in sorted(os.walk(web)):
        for name in sorted(names):
            path = os.path.join(folder, name)
            new.write(path, WEB + os.path.relpath(path, web).replace(os.sep, '/'))
os.replace(fresh, bundle)

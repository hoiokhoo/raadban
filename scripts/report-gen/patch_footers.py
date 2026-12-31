#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""پس‌پردازش سند ممیزی — وصلهٔ فوترها (ROMAN/arabic) + حذف pgNumType خالی"""
import re
import shutil
import zipfile
import os
import sys

SRC = 'raadban-nightly-audit-dec29.docx'
TMP = '_patched.docx'

with zipfile.ZipFile(SRC) as z:
    names = z.namelist()
    doc = z.read('word/document.xml').decode('utf-8')
    rels = z.read('word/_rels/document.xml.rels').decode('utf-8')
    files = {n: z.read(n) for n in names}

# ۱) رابط rId→فایل فوتر
rid_map = dict(re.findall(r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="(footer\d+\.xml)"', rels))
# ۲) ترتیب بخش‌ها و فوتر پیش‌فرض هر بخش
sect_footers = []
for sect in re.findall(r'<w:sectPr[ >].*?</w:sectPr>|<w:sectPr[^>]*/>', doc, flags=re.S):
    m = re.search(r'<w:footerReference w:type="default" r:id="([^"]+)"', sect)
    sect_footers.append(rid_map.get(m.group(1)) if m else None)
print('فوترهای بخش‌ها به ترتیب:', sect_footers)

# بخش‌ها: [پوشش، فهرست(رومی)، بدنه(عربی)]
fmt_for = {}
if len(sect_footers) >= 3:
    if sect_footers[1]:
        fmt_for[sect_footers[1]] = 'ROMAN'
    if sect_footers[2]:
        fmt_for[sect_footers[2]] = 'arabic'

patched = 0
for fname, fmt in fmt_for.items():
    key = f'word/{fname}'
    xml = files[key].decode('utf-8')
    new = re.sub(
        r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)',
        rf'\1 PAGE \\* {fmt} \\* MERGEFORMAT \2',
        xml,
    )
    if new != xml:
        files[key] = new.encode('utf-8')
        patched += 1

# ۳) حذف pgNumType خالی از document.xml
doc2 = doc.replace('<w:pgNumType/>', '')
if doc2 != doc:
    files['word/document.xml'] = doc2.encode('utf-8')
    print('pgNumType خالی حذف شد')

with zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as z:
    for n, data in files.items():
        z.writestr(n, data)
shutil.move(TMP, SRC)
print(f'{patched} فوتر وصله شد (ROMAN/عربی) — سند نهایی: {SRC}')

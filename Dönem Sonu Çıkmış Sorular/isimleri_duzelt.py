import os
import re
import glob
import hashlib
import pdfplumber

FOLDER = os.path.dirname(os.path.abspath(__file__))


def get_pdf_info(path):
    with pdfplumber.open(path) as pdf:
        p0 = pdf.pages[0].filter(
            lambda obj: not (obj.get("object_type") == "char" and obj.get("size", 0) > 22)
        )
        raw_lines = [l.strip() for l in (p0.extract_text() or "").splitlines() if l.strip()]
        lines = [
            l for l in raw_lines
            if not any(
                skip in l
                for skip in (
                    "AOSDESTEK",
                    "aosdestek.anadolu.edu.tr",
                    "Yayınlanmış eski sınav soruları",
                    "eogrenme.anadolu.edu.tr",
                    "Anadolu Üniversitesi",
                )
            )
        ]
        course = re.sub(r"\s+[ABCD]$", "", lines[0]).strip()
        term = re.sub(r"\s*-\s*[ABCD]$", "", lines[1]).strip()
        return course, term


def main():
    pdfs = sorted(glob.glob(os.path.join(FOLDER, "*.pdf")))
    renamed = 0
    dups = 0
    already = 0

    for f in pdfs:
        try:
            with open(f, "rb") as fp:
                h = hashlib.sha256(fp.read()).hexdigest()
            course, term = get_pdf_info(f)
            safe_name = re.sub(r'[<>:"/\\|?*]', "-", f"{course} - {term}.pdf")
            target = os.path.join(FOLDER, safe_name)

            if os.path.abspath(f).lower() == os.path.abspath(target).lower():
                already += 1
                continue

            if os.path.exists(target):
                with open(target, "rb") as tfp:
                    target_h = hashlib.sha256(tfp.read()).hexdigest()
                if h == target_h:
                    os.remove(f)
                    print(f"[KOPYA SİLİNDİ] {os.path.basename(f)}  ==  {safe_name}")
                    dups += 1
                    continue
                else:
                    safe_name = f"{course} - {term} ({h[:6]}).pdf"
                    target = os.path.join(FOLDER, safe_name)

            os.rename(f, target)
            print(f"[DÜZELTİLDİ] {os.path.basename(f)}  -->  {safe_name}")
            renamed += 1
        except Exception as e:
            print(f"[ATLANDI] {os.path.basename(f)}: {e}")

    print(f"\nÖzet: {renamed} dosya yeniden adlandırıldı, {dups} birebir kopya temizlendi, {already} dosya zaten doğruydu.")


if __name__ == "__main__":
    main()

import os
import re
import io
import glob
import json
import base64
import hashlib
import pdfplumber
from PIL import Image

ROOT_DIR = r"C:\Local-test\aof-hazirlik"
DONEM_SONU_DIR = os.path.join(ROOT_DIR, "Dönem Sonu Çıkmış Sorular")
VERI_DIR = os.path.join(ROOT_DIR, "veri")

SUB_MAP = str.maketrans("0123456789ijkmnp", "₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙₚ")
SUP_MAP = str.maketrans("0123456789+-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻")

SYMBOL_PUA_MAP = {
    "\uf02b": "+",
    "\uf02d": "−",
    "\uf03d": "=",
    "\uf0a3": "≤",
    "\uf0b3": "≥",
    "\uf0b4": "×",
    "\uf0b7": "•",
    "\uf0b8": "÷",
    "\uf0ae": "→",
    "\uf0ab": "↔",
    "\uf0ce": "∈",
    "\uf0cf": "∉",
    "\uf0de": "⇒",
}

COURSES_CONFIG = [
    {
        "raw": "ÜRETİM YÖNETİMİ",
        "code": "İŞL303U",
        "slug": "uretim-yonetimi",
        "title": "Üretim Yönetimi",
        "session_id": "s1",
        "session_title": "1. Gün • Cumartesi Sabah Oturumu",
        "exam_iso": "2027-01-16T09:30:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 09:30 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#2563eb",
        "category": "sayisal-isletme",
        "units": {
            "1": "Üretim Yönetimine Giriş ve Verimlilik",
            "2": "Üretim Stratejisi ve Performans Hedefleri",
            "3": "Ürün Tasarımı ve Üretim Süreci Seçimi",
            "4": "Tesis Yerleşimi ve Kapasite Planlaması",
            "5": "Stok Yönetimi ve Ekonomik Sipariş Miktarı",
            "6": "Üretim ve Kaynak Planlaması (MRP / ERP)",
            "7": "Yalın Üretim, 5S ve Tam Zamanında Üretim (JIT)",
            "8": "Tedarik Zinciri Yönetimi",
        },
        "keywords": {
            1: ["elkington", "üçlü bilanço", "verimlilik", "eli whitney", "taylor", "gilbreth", "altı sigma", "dmaic", "kfy", "kalite fonksiyon", "montaj", "dönüşüm"],
            2: ["misyon", "vizyon", "tows", "swot", "strateji", "performans hedef", "çevik üretim", "hayes", "wheelwright"],
            3: ["ürün tasarım", "değer analizi", "taguchi", "proje tipi", "akış tipi", "parti üretim", "elleçleme", "dayanıklılık", "spesifikasyon"],
            4: ["tesis yerleşim", "sabit konumlu", "hücresel", "hat dengeleme", "kapasite", "darboğaz", "kuruluş yeri"],
            5: ["stok", "envanter", "ekonomik sipariş", "esm", "eoq", "abc analizi", "emniyet stoku", "sipariş verme maliyeti", "elde bulundurma"],
            6: ["mrp", "malzeme ihtiyaç", "ana üretim çizelgesi", "aüç", "ürün ağacı", "bom", "bütünleşik planlama", "kapasite ihtiyaç", "bulut", "saas"],
            7: ["yalın", "5s", "tam zamanında", "jit", "kanban", "kaizen", "pukö", "poka-yoke", "jidoka", "smed", "israf", "muda", "çekme sistemi"],
            8: ["tedarik zinciri", "kamçı etkisi", "bullwhip", "chopra", "meindl", "lojistik", "dış kaynak", "üçüncü parti", "3pl", "merkezî olmayan", "dağıtım"],
        },
    },
    {
        "raw": "WEB TABANLI KODLAMA",
        "code": "WTK207U",
        "slug": "web-tabanli-kodlama",
        "title": "Web Tabanlı Kodlama",
        "session_id": "s1",
        "session_title": "1. Gün • Cumartesi Sabah Oturumu",
        "exam_iso": "2027-01-16T09:30:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 09:30 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#0891b2",
        "category": "teknoloji",
        "units": {
            "1": "Web Teknolojisinin Doğuşu ve Temel Kavramlar",
            "2": "HTML ve CSS ile Metin Biçimlendirme",
            "3": "Çokluortam Öğeleri, Görseller ve Bağlantılar",
            "4": "HTML Tablo Yapılarının Oluşturulması",
            "5": "Form Tasarımı ve Veri İletimi",
            "6": "Bölüm (Div/Semantic) ve Kanvas Yapılarının Kullanımı",
            "7": "Önemli Web Çatıları (Bootstrap) ve Kullanımları",
            "8": "Web Teknolojisinin Geleceği (Web 3.0, Anlamsal Web, Servisler)",
        },
        "keywords": {
            1: ["kleinrock", "paket anahtarlama", "proxy", "oktet", "192 ile 223", "smtp", "ftp", "dns"],
            2: ["&nbsp", "charset", "utf-8", "<font", "id seçici", "stylesheet"],
            3: ["<img", "usemap", "<video", "<audio", "<embed", "youtube", "iframe", ".swf", "flash"],
            4: ["<table", "colspan", "rowspan", "<th", "<tr", "border-collapse", "caption"],
            5: ["<form", "<input", "required", "placeholder", "_blank", "_self", "_parent", "_top", "method=", "action=", "select", "checkbox", "radio"],
            6: ["canvas", "getcontext", "position", "media", "ortam", "<nav", "<section", "<article", "<header", "<footer", "z-index", "float"],
            7: ["bootstrap", "navbar", "ızgara", "grid", "col-", "container", "jumbotron", "modal", "carousel", "btn-"],
            8: ["ontoloji", "anlamsal web", "semantik", "web 3.0", "web 4.0", "rdf", "owl", "web servis", "soap", "wsdl", "xml", "nesnelerin interneti"],
        },
    },
    {
        "raw": "KURUMSAL KAYNAK PLANLAMA SİSTEMLERİ",
        "code": "YBS307U",
        "slug": "kurumsal-kaynak-planlama",
        "title": "Kurumsal Kaynak Planlama Sistemleri",
        "session_id": "s2",
        "session_title": "1. Gün • Cumartesi Öğleden Sonra Oturumu",
        "exam_iso": "2027-01-16T14:00:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 14:00 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#7c3aed",
        "category": "isletme-ybs",
        "units": {
            "1": "KKP Sistemlerine Giriş ve Temel Kavramlar",
            "2": "KKP Mimarisi, Donanım ve Bulut Yapısı",
            "3": "KKP Yazılımları ve Pazar Ekosistemi",
            "4": "KKP Yazılım Seçimi ve Değerlendirme Süreci",
            "5": "KKP Uygulaması (Kurulum, SDLC, BPR ve Testler)",
            "6": "KKP Yönetimi (Değişim Yönetimi, Kurumsal Karne, Başarı Modelleri)",
            "7": "KKP ile İlgili Teknolojiler (CRM, TZY, EDI, Blokzincir, BI)",
            "8": "KKP II, KKP III ve Yeni Nesil Bulut KKP Yaklaşımları",
        },
        "keywords": {
            1: ["kapalı çevrim", "toplum 3.0", "1960", "operasyonel fayda", "harcırah", "bordro"],
            2: ["üç katmanlı", "r/3", "1959", "ana bilgisayar", "mantıksal mimari", "iş mantığı"],
            3: ["mikro erp", "workcube", "v-era", "logo", "canias", "%74,9", "250 ve üzeri"],
            4: ["yazılım seçimi", "rfi", "rfp", "öneri istek", "sözleşme", "striven", "top 10"],
            5: ["yaşam döngüsü", "sdlc", "büyük patlama", "big bang", "aşamalı geçiş", "paralel geçiş", "test koşul", "anahtar performans", "kpi", "iş süreci yeniden", "bpr"],
            6: ["kurumsal karne", "balanced scorecard", "gable", "delone", "mclean", "isteksizliği", "değişim yönetimi", "kritik başarı", "toplam sahip olma", "tco"],
            7: ["blok zincir", "blockchain", "müşteri ilişkileri", "crm", "tedarik zinciri", "elektronik veri değişimi", "edi", "iş zekâsı", "rfid"],
            8: ["kkp ii", "kkp iii", "erp ii", "erp iii", "özel bulut", "hibrit bulut", "topluluk bulutu", "hizmet olarak", "mobil kkp"],
        },
    },
    {
        "raw": "YÖNEYLEM ARAŞTIRMASI",
        "code": "YBS401U",
        "slug": "yoneylem-arastirmasi",
        "title": "Yöneylem Araştırması",
        "session_id": "s2",
        "session_title": "1. Gün • Cumartesi Öğleden Sonra Oturumu",
        "exam_iso": "2027-01-16T14:00:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 14:00 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#ea580c",
        "category": "sayisal",
        "units": {
            "1": "Yöneylem Araştırmasına Giriş ve Modelleme",
            "2": "Doğrusal Programlama ve Grafik Çözüm",
            "3": "Simpleks Yöntem ve Standart/Kanonik Biçim",
            "4": "Ulaştırma Problemleri ve Başlangıç Çözümleri",
            "5": "Atama Problemleri ve Macar (Hungarian) Yöntemi",
            "6": "Ağ (Şebeke) Problemleri: En Kısa Yol, Maksimum Akış ve PERT/CPM",
            "7": "Tamsayılı ve 0-1 Doğrusal Programlama Modelleri",
            "8": "Çok Amaçlı Eniyileme ve Hedef Programlama",
        },
        "keywords": {
            1: ["askeri", "dünya savaşı", "dantzig", "kantoroviç"],
            2: ["grafik", "uygun çözüm alanı", "toplanabilirlik", "orantılılık", "bölünebilirlik", "köşe noktası"],
            3: ["simpleks", "pivot", "kanonik", "temel dışı", "temel değişken", "aylak", "artık değişken"],
            4: ["ulaştırma", "kuzeybatı", "vogel", "vam", "en küçük maliyet", "dengeli ulaştırma"],
            5: ["atama", "macar", "hungarian", "satır indirgeme", "sütun indirgeme", "bire bir eşleştirme"],
            6: ["en kısa yol", "dijkstra", "kapsayan ağaç", "maksimum akış", "cpm", "pert", "kritik yol", "düğüm", "dal", "şebeke"],
            7: ["tamsayılı", "dal-sınır", "branch and bound", "gomory", "kesme düzlemi", "0-1", "ikili değişken", "gevşetilmiş"],
            8: ["hedef programlama", "çok amaçlı", "sapma değişkeni", "öncelik düzeyi", "pareto", "etkin çözüm", "ağırlıklı hedef"],
        },
    },
    {
        "raw": "KARAR MODELLERİ",
        "code": "YBS403U",
        "slug": "karar-modelleri",
        "title": "Karar Modelleri",
        "session_id": "s2",
        "session_title": "1. Gün • Cumartesi Öğleden Sonra Oturumu",
        "exam_iso": "2027-01-16T14:00:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 14:00 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#dc2626",
        "category": "sayisal",
        "units": {
            "1": "Karar Verme Süreci ve Karar Ortamları",
            "2": "Belirsizlik Ortamında Karar Verme Ölçütleri",
            "3": "Risk Ortamında Karar Verme (Beklenen Değer)",
            "4": "Karar Ağaçları ve Koşullu Olasılık (Bayes)",
            "5": "Ek Bilgi ve Karar (Tam ve Örneklem Bilgisinin Beklenen Değeri)",
            "6": "Doğrusal Olmayan Programlama Modelleri",
            "7": "Çizge (Graf) Modelleri ve Ağ Analizi",
            "8": "Benzetim (Simülasyon) Modelleri ve Monte Carlo",
        },
        "keywords": {
            1: ["operasyonel karar", "stratejik karar", "taktik karar", "strateji tablosu", "ilk adım"],
            2: ["laplace", "eş olasılık", "hurwicz", "kötümserlik", "iyimserlik", "pişmanlık", "savage", "wald"],
            3: ["hırs düzeyi", "en büyük olasılık", "risk ortamında"],
            4: ["karar ağacı", "kare simgesi", "şans dalı", "kök düğüm", "kusurlu"],
            5: ["tam bilginin beklenen değeri", "tbbd", "örneklem bilgisi", "öbbd", "ek bilgi", "bilginin net değeri", "etkinlik"],
            6: ["doğrusal olmayan", "kritik nokta", "türev", "hessian", "içbükey", "dışbükey", "konveks", "konkav", "lagrange", "kuhn-tucker"],
            7: ["çizge", "graf", "yönlü", "yönsüz", "derecesi", "komşuluk", "euler", "hamilton", "ağaç"],
            8: ["benzetim", "simülasyon", "monte carlo", "rassal sayı", "tesadüfi", "statik benzetim", "dinamik benzetim", "deterministik"],
        },
    },
    {
        "raw": "İNTERNET VE WEB PROGRAMLAMA",
        "code": "YBS405U",
        "slug": "internet-ve-web-programlama",
        "title": "İnternet ve Web Programlama",
        "session_id": "s2",
        "session_title": "1. Gün • Cumartesi Öğleden Sonra Oturumu",
        "exam_iso": "2027-01-16T14:00:00+03:00",
        "exam_time_str": "16 Ocak 2027 Cumartesi • 14:00 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#059669",
        "category": "teknoloji",
        "units": {
            "1": "Bilgisayar Ağları, TCP/IP ve İnternet Altyapısı",
            "2": "Web Mimarisi, HTTP İstek-Cevap ve URL Yapısı",
            "3": "HTML5 Form, Tablo ve Sayfa Etiketleri",
            "4": "CSS / CSS3 Seçiciler, Konumlandırma ve Animasyonlar",
            "5": "İstemci Taraflı Programlama: JavaScript ve DOM / jQuery",
            "6": "Sunucu Taraflı Programlama: PHP Temelleri",
            "7": "Sunucu Taraflı Veri Yönetimi (MySQL, SQL, Oturum ve Çerezler)",
            "8": "Web Sitelerinin Sosyal Ağ ve Web Servis Entegrasyonu (JSON, REST, API)",
        },
        "keywords": {
            1: ["443", "topoloji", "düğüm", "tcp/ip", ".gov", "iaas"],
            2: ["user-agent", "options", "503", "blink", "url", "mailto:"],
            3: ["<output", "rowspan", "bgcolor", "svg", "doctype"],
            4: [":hover", ":focus", "animation-play-state", "keyframes", "rotate(", "delay"],
            5: ["javascript", "document.", "getelementbyid", "alert(", "var ", "let ", "onclick", "dom", "jquery", "$(", "addeventlistener"],
            6: ["php", "<?php", "$_get", "$_post", "echo ", "$degisken", "include", "require", "apache", "sunucu taraflı"],
            7: ["mysql", "select ", "insert into", "update ", "delete from", "mysqli", "pdo", "$_session", "$_cookie", "çerez", "veritabanı"],
            8: ["sosyal ağ", "open graph", "oauth", "api", "json", "rest", "entegra", "facebook", "twitter", "paylaşım", "widget"],
        },
    },
    {
        "raw": "GİRİŞİMCİLİK VE İŞ KURMA",
        "code": "İŞL203U",
        "slug": "girisimcilik-ve-is-kurma",
        "title": "Girişimcilik ve İş Kurma",
        "session_id": "s3",
        "session_title": "2. Gün • Pazar Sabah Oturumu",
        "exam_iso": "2027-01-17T09:30:00+03:00",
        "exam_time_str": "17 Ocak 2027 Pazar • 09:30 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#d97706",
        "category": "sozel",
        "units": {
            "1": "Girişimcilik Kavramı, Türleri ve Kapsamı",
            "2": "Girişimciliğin Ekonomik ve Kültürel Temelleri",
            "3": "İş Fikri Geliştirme ve İş Modeli Tasarımı",
            "4": "Girişimcilikte Yaratıcılık, Tasarım ve Pazarlama",
            "5": "Girişimcilik İklimi, Ekosistem, Finansman ve Destekler",
            "6": "İşletme Satın Alma ve Franchising Sistemi",
            "7": "Yeni İşletme Kurma Süreci ve Şirket Türleri",
            "8": "Girişimin Sonlanması: Tasfiye, İflas ve Birleşme",
        },
        "keywords": {
            1: ["sosyal girişimcilik", "iç girişimcilik", "intrapreneurship", "statüko", "kadın girişimci"],
            2: ["neoklasik", "cantillon", "max weber", "batı iş kültürü", "orta çağ"],
            3: ["iş modeli", "değer önermesi", "fizibilite", "altın üçgen"],
            4: ["tasarım brifi", "4p", "kuluçka", "ilk kavrayış"],
            5: ["melek yatırımcı", "risk sermayesi", "girişimcilik iklimi", "kosgeb", "kuluçka merkezi", "politika", "mikro kredi"],
            6: ["franchising", "franchise", "franchisee", "franchisor", "royalty", "işletme satın alma", "şerefiye", "goodwill"],
            7: ["anonim şirket", "limited şirket", "kollektif", "komandit", "basit usul", "ticaret sicil", "vergi levhası", "kuruluş yeri"],
            8: ["tasfiye", "iflas", "konkordato", "birleşme", "devralma", "doğrudan iflas", "türk ticaret kanunu", "infisah"],
        },
    },
    {
        "raw": "YENİLİK YÖNETİMİ",
        "code": "İŞY203U",
        "slug": "yenilik-yonetimi",
        "title": "Yenilik Yönetimi",
        "session_id": "s3",
        "session_title": "2. Gün • Pazar Sabah Oturumu",
        "exam_iso": "2027-01-17T09:30:00+03:00",
        "exam_time_str": "17 Ocak 2027 Pazar • 09:30 (Dönem Sonu)",
        "booklet": "DÖNEM SONU",
        "location": "Ünite 1–8 Tam Kapsam (%30 Vize • %70 Final)",
        "school": "Anadolu Üniversitesi AÖF 2026-2027 Güz Dönem Sonu",
        "address": "İzmir Sınav Merkezi",
        "color": "#db2777",
        "category": "sozel",
        "units": {
            "1": "Yenilik Kavramı, İcat ve Yaratıcı Yıkım",
            "2": "Yenilik Çeşitleri ve Yeniliğin Yayılması (Difüzyon)",
            "3": "Yenilik Modelleri ve Teorik Altyapı",
            "4": "Yenilik Yönetimi ve Yenilikçi Örgüt Kültürü",
            "5": "İşletmelerde Yeniliği Belirleyen Örgütsel Faktörler",
            "6": "Yenilik Kaynakları (Drucker) ve Yenilik Stratejileri (Freeman)",
            "7": "Yeniliklerin Korunması ve Fikri Mülkiyet Hakları",
            "8": "Ulusal ve Bölgesel Yenilik Sistemleri (Porter Elmas Modeli)",
        },
        "keywords": {
            1: ["icat", "yaratıcı yıkım", "schumpeter", "öznellik boyutu"],
            2: ["geride kalanlar", "erken benimseyen", "süreç yeniliği", "yayılma", "difüzyon"],
            3: ["utterback", "abernathy", "pazar çekme", "teknoloji itme", "kuşak", "von hippel"],
            4: ["güç kültürü", "gündem oluşturma", "quinn", "handy"],
            5: ["örgütsel faktör", "organik örgüt", "mekanik örgüt", "merkezileşme", "biçimselleşme", "iç iletişim", "ödül sistemi"],
            6: ["peter drucker", "beklenmeyen oluşum", "savunmaya yönelik", "saldırgan strateji", "taklitçi", "fırsatçı", "geleneksel strateji", "bağımlı strateji", "freeman"],
            7: ["fikri mülkiyet", "patent", "faydalı model", "marka tescil", "endüstriyel tasarım", "telif hakkı", "wipo", "dünya fikri", "ticari sır", "türkpatent"],
            8: ["ulusal yenilik", "elmas modeli", "porter", "kümelenme", "bölgesel yenilik", "üçlü sarmal", "teknopark", "ar-ge yoğunluğu"],
        },
    },
]


def normalize_pua(s):
    for k, v in SYMBOL_PUA_MAP.items():
        s = s.replace(k, v)
    return s


def extract_image_b64(img_obj):
    stream = img_obj["stream"]
    w = int(stream.attrs["Width"])
    h = int(stream.attrs["Height"])
    raw = stream.get_data()
    if len(raw) == w * h * 3:
        pil_img = Image.frombytes("RGB", (w, h), raw)
    elif len(raw) == w * h * 4:
        pil_img = Image.frombytes("RGBA", (w, h), raw)
    elif len(raw) == w * h:
        pil_img = Image.frombytes("L", (w, h), raw)
    else:
        pil_img = Image.open(io.BytesIO(raw))
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def parse_answer_key(ans_page):
    clean = ans_page.filter(
        lambda obj: not (obj.get("object_type") == "char" and obj.get("size", 0) > 22)
    )
    txt = clean.extract_text() or ""
    for line in txt.splitlines():
        tokens = line.strip().split()
        if len(tokens) == 20 and all(t in ("A", "B", "C", "D", "E", "İ", "İPTAL") for t in tokens):
            return {i + 1: tokens[i] for i in range(20)}
    for tbl in clean.extract_tables():
        if len(tbl) >= 2 and len(tbl[0]) >= 20:
            ans = {}
            for col_idx in range(len(tbl[0])):
                try:
                    qnum = int(str(tbl[0][col_idx]).strip())
                    aval = str(tbl[1][col_idx]).strip()
                    ans[qnum] = aval
                except Exception:
                    pass
            if len(ans) == 20:
                return ans
    raise ValueError(f"Cevap anahtarı okunamadı:\n{txt[:400]}")


def extract_clean_column_lines(col_page):
    chars = [c for c in col_page.chars if c.get("text", "").strip() or c.get("text") == " "]
    if not chars:
        return []

    base_chars = [c for c in chars if c.get("size", 9) >= 8.1]
    small_chars = [c for c in chars if c.get("size", 9) < 8.1 and c.get("text", "").strip()]

    base_chars.sort(key=lambda c: (round(c["top"] / 4.0) * 4.0, c["x0"]))
    lines = []
    for c in base_chars:
        if not lines or abs(c["top"] - lines[-1]["ref_top"]) > 4.5:
            lines.append({"ref_top": c["top"], "bottom": c["bottom"], "chars": [c]})
        else:
            lines[-1]["chars"].append(c)
            lines[-1]["bottom"] = max(lines[-1]["bottom"], c["bottom"])

    for sc in small_chars:
        if not lines:
            break
        best_ln = min(lines, key=lambda ln: abs(sc["top"] - ln["ref_top"]))
        if abs(sc["top"] - best_ln["ref_top"]) <= 8.0:
            t = sc["text"]
            if sc["top"] > best_ln["ref_top"] + 1.0:
                t = t.translate(SUB_MAP)
            elif sc["top"] < best_ln["ref_top"] - 1.0:
                t = t.translate(SUP_MAP)
            sc_copy = dict(sc)
            sc_copy["text"] = t
            best_ln["chars"].append(sc_copy)

    result = []
    for ln in lines:
        s_chars = sorted(ln["chars"], key=lambda x: x["x0"])
        parts = []
        prev_x1 = None
        for ch in s_chars:
            txt_ch = normalize_pua(ch["text"])
            if (
                prev_x1 is not None
                and ch["x0"] - prev_x1 > 2.2
                and txt_ch != " "
                and (not parts or parts[-1] != " ")
            ):
                if txt_ch not in "₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₘₙₚ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻":
                    parts.append(" ")
            parts.append(txt_ch)
            prev_x1 = ch["x1"]
        line_str = re.sub(r"\s+", " ", "".join(parts)).strip()
        if not line_str:
            continue
        if any(
            bad in line_str
            for bad in (
                "AOSDESTEK",
                "Yayınlanmış eski sınav soruları",
                "eogrenme.anadolu.edu.tr",
                "Anadolu Üniversitesi",
                "Bu yasağa uymayanlar",
                "İzleyen sayfaya geçiniz",
                "Test bitti",
                "Cevaplarınızı kontrol",
            )
        ):
            continue
        if re.match(r"^202\d(?:-202\d)?\s+(?:GÜZ|BAHAR|YAZ|DÖNEM).*-?\s*[ABCD]?$", line_str):
            continue
        if line_str in ("A", "B", "C", "D"):
            continue
        result.append((ln["ref_top"], line_str))
    return result


def extract_single_pdf(pdf_path, rel_pdf_path):
    with pdfplumber.open(pdf_path) as pdf:
        # 1. Detect exact course & exam term from Page 0
        p0 = pdf.pages[0].filter(
            lambda obj: not (obj.get("object_type") == "char" and obj.get("size", 0) > 22)
        )
        p0_lines = [
            l.strip()
            for l in (p0.extract_text() or "").splitlines()
            if l.strip()
            and not any(s in l for s in ("AOSDESTEK", "Yayınlanmış eski", "eogrenme.anadolu"))
        ]
        course_raw = re.sub(r"\s+[ABCD]$", "", p0_lines[0]).strip()
        term_name = re.sub(r"\s*-\s*[ABCD]$", "", p0_lines[1]).strip()

        # 2. Locate Booklet A Answer Key page (handles 3, 4, 8, or 16-page PDFs!)
        ans_page_idx = None
        for idx, pg in enumerate(pdf.pages):
            raw_t = pg.extract_text() or ""
            if "A Grubu Cevap Anahtarı" in raw_t or "Cevap Anahtarı" in raw_t:
                ans_page_idx = idx
                break
        if ans_page_idx is None:
            ans_page_idx = len(pdf.pages) - 1

        answer_key = parse_answer_key(pdf.pages[ans_page_idx])

        # 3. Extract stream of lines + embedded images across Booklet A question pages
        stream = []
        for page_idx in range(ans_page_idx):
            page = pdf.pages[page_idx]
            clean_page = page.filter(
                lambda obj: not (
                    obj.get("object_type") == "char"
                    and (
                        obj.get("size", 0) > 22
                        or (
                            isinstance(obj.get("non_stroking_color"), tuple)
                            and len(obj.get("non_stroking_color")) == 3
                            and obj.get("non_stroking_color")[0] > 0.2
                        )
                    )
                )
            )
            mid_x = page.width / 2.0
            # Find dynamic Q1 top on page 0 in case older 2022 banner pushes header lower
            top_crop = 73.0
            if page_idx == 0:
                words0 = clean_page.extract_words()
                q1_w = [w["top"] for w in words0 if w["text"] == "1." and w["x0"] < mid_x]
                top_crop = max(88.0, q1_w[0] - 4.0) if q1_w else 92.0
            bot_crop = 784.0

            for x0, x1 in [(0, mid_x), (mid_x, page.width)]:
                col = clean_page.crop((x0, top_crop, x1, bot_crop))
                col_items = []
                for top_y, l_str in extract_clean_column_lines(col):
                    if page_idx == 0 and (l_str == course_raw or l_str == course_raw + " A"):
                        continue
                    col_items.append(("line", top_y, l_str, page_idx + 1))

                for im in page.images:
                    im_cx = (im["x0"] + im["x1"]) / 2.0
                    if x0 <= im_cx <= x1 and top_crop - 10 <= im["top"] <= bot_crop:
                        try:
                            col_items.append(("image", im["top"], extract_image_b64(im), page_idx + 1))
                        except Exception:
                            pass

                col_items.sort(key=lambda x: x[1])
                stream.extend(col_items)

        # 4. State-machine parse 20 questions
        questions = []
        curr_q = None
        curr_opt = None
        q_start_re = re.compile(r"^(\d{1,2})\.\s*(.*)$")
        opt_start_re = re.compile(r"^([A-E])\)\s*(.*)$")

        for kind, top_y, content, pnum in stream:
            if kind == "image":
                if curr_q is not None:
                    curr_q["images"].append(content)
                continue

            m_q = q_start_re.match(content)
            if m_q:
                q_num = int(m_q.group(1))
                is_valid_first = curr_q is None and q_num == 1
                is_cancelled_prev = (
                    curr_q is not None
                    and answer_key.get(curr_q["num"]) in ("İ", "İPTAL")
                )
                is_valid_next = (
                    curr_q is not None
                    and (curr_opt == "E" or is_cancelled_prev)
                    and q_num == curr_q["num"] + 1
                    and q_num <= 20
                )
                if is_valid_first or is_valid_next:
                    if curr_q:
                        questions.append(curr_q)
                    curr_q = {
                        "num": q_num,
                        "stem_lines": [m_q.group(2)] if m_q.group(2) else [],
                        "options": {},
                        "images": [],
                        "page": pnum,
                    }
                    curr_opt = None
                    continue

            if curr_q is None:
                continue

            m_opt = opt_start_re.match(content)
            if m_opt:
                opt_letter = m_opt.group(1)
                expected_opts = {"A": None, "B": "A", "C": "B", "D": "C", "E": "D"}
                if curr_opt == expected_opts[opt_letter]:
                    curr_opt = opt_letter
                    curr_q["options"][opt_letter] = [m_opt.group(2)] if m_opt.group(2) else []
                    continue

            if curr_opt is not None:
                curr_q["options"][curr_opt].append(content)
            else:
                curr_q["stem_lines"].append(content)

        if curr_q:
            questions.append(curr_q)

        assert len(questions) == 20, f"{rel_pdf_path}: Expected 20 Qs, got {len(questions)}"

        shared_ctx_by_q = {}
        final_qs = []
        for q in questions:
            ans_val = answer_key.get(q["num"], "A")
            if ans_val in ("İ", "İPTAL"):
                continue
            assert len(q["options"]) == 5, f"{rel_pdf_path} Q{q['num']}: missing options"
            opts = {}
            for k in ("A", "B", "C", "D", "E"):
                val = " ".join(q["options"][k]).strip()
                if k == "E":
                    val = re.sub(r"\s+[ABCD]$", "", val)
                    m_sh = re.search(
                        r"^(.*?)\s+(\d{1,2})\s*-\s*(\d{1,2})\.\s*soruları\s+aşağıdaki\s+bilgilere\s+göre\s+cevaplayınız\.\s*(.+)$",
                        val,
                    )
                    if m_sh:
                        val = m_sh.group(1).strip()
                        q_from, q_to = int(m_sh.group(2)), int(m_sh.group(3))
                        ctx_txt = re.sub(r"\s*Yukarıda\s+bir.*$", "", m_sh.group(4)).strip()
                        for tq in range(q_from, q_to + 1):
                            shared_ctx_by_q[tq] = ctx_txt
                opts[k] = val
            stem_txt = "\n".join(q["stem_lines"]).strip()
            if q["num"] in shared_ctx_by_q and shared_ctx_by_q[q["num"]] not in stem_txt:
                stem_txt = shared_ctx_by_q[q["num"]] + "\n" + stem_txt
            final_qs.append({
                "num": q["num"],
                "text": stem_txt,
                "options": opts,
                "answer": ans_val,
                "images": q["images"],
                "page": q["page"],
                "pdf_file": rel_pdf_path.replace("\\", "/"),
            })

        return course_raw, term_name, final_qs


def assign_unit_1_to_8(c_cfg, term_name, q_num, q_text, opts_dict):
    is_midterm = "ARA" in term_name
    blob = (q_text + " " + " ".join(opts_dict.values())).lower()
    kw_map = c_cfg.get("keywords", {})

    if is_midterm:
        # Midterm strictly covers Units 1..4
        if c_cfg["raw"] != "ÜRETİM YÖNETİMİ":
            return min(4, max(1, (q_num - 1) // 5 + 1))
        # Keyword match for Üretim Yönetimi midterm
        best_u, best_score = 1, 0
        for u in (1, 2, 3, 4):
            sc = sum(1 for kw in kw_map.get(u, []) if kw in blob)
            if sc > best_score:
                best_u, best_score = u, sc
        return best_u

    # Dönem Sonu or Yaz Okulu covers Units 1..8!
    # Step 1: Compute positional prior based on AÖF's sequential 1..8 exam layout
    # Typically Q1..4 -> Units 1..4 (1 each), Q5..8 -> U5, Q9..12 -> U6, Q13..16 -> U7, Q17..20 -> U8
    if q_num <= 4:
        pos_prior = q_num
    else:
        pos_prior = min(8, 5 + (q_num - 5) // 4)

    # Step 2: Check strong keyword matches; if keyword match is strong and plausible, use it, with tie-break favoring positional prior
    scores = {}
    for u in range(1, 9):
        sc = sum(2 for kw in kw_map.get(u, []) if kw in blob)
        if u == pos_prior:
            sc += 1.5  # Positional prior weight!
        elif abs(u - pos_prior) == 1:
            sc += 0.5
        scores[u] = sc

    return max(scores, key=lambda u: scores[u])


def term_sort_key(term):
    is_final = 0 if ("DÖNEM SONU" in term or "YAZ OKULU" in term) else 1
    yr_match = re.findall(r"202\d", term)
    max_yr = max((int(y) for y in yr_match), default=2020)
    return (is_final, -max_yr, term)


def main():
    # Step 0: Run renamer on Dönem Sonu Çıkmış Sorular first
    if os.path.exists(os.path.join(DONEM_SONU_DIR, "isimleri_duzelt.py")):
        import subprocess, sys
        subprocess.run([sys.executable, os.path.join(DONEM_SONU_DIR, "isimleri_duzelt.py")], check=False)

    # Collect all PDFs from both Dönem Sonu folder and root folder
    pdf_candidates = []
    if os.path.exists(DONEM_SONU_DIR):
        for p in sorted(glob.glob(os.path.join(DONEM_SONU_DIR, "*.pdf"))):
            rel = "Dönem Sonu Çıkmış Sorular/" + os.path.basename(p)
            pdf_candidates.append((p, rel))
    for p in sorted(glob.glob(os.path.join(ROOT_DIR, "*.pdf"))):
        rel = os.path.basename(p)
        pdf_candidates.append((p, rel))

    # Extract & deduplicate by (course_raw, term_name)
    extracted_by_course = {}
    seen_course_term = set()

    for full_p, rel_p in pdf_candidates:
        try:
            c_raw, term, qs = extract_single_pdf(full_p, rel_p)
            key = (c_raw, term)
            if key in seen_course_term:
                continue
            seen_course_term.add(key)
            extracted_by_course.setdefault(c_raw, []).append((term, rel_p, qs))
        except Exception as e:
            print(f"[HATA] {rel_p}: {e}")

    # Load existing unit_notes & generated_questions from veri/*.js so nothing is ever lost!
    summary_list = []

    for c_cfg in COURSES_CONFIG:
        slug = c_cfg["slug"]
        js_path = os.path.join(VERI_DIR, f"{slug}.js")
        existing_notes = {}
        existing_gen = []
        if os.path.exists(js_path):
            try:
                raw_js = open(js_path, encoding="utf-8").read()
                old_data = json.loads(raw_js.split("window.COURSE_DATA = ", 1)[1].rsplit(";", 1)[0])
                existing_notes = old_data.get("unit_notes", {})
                existing_gen = old_data.get("generated_questions", [])
            except Exception:
                pass

        exams_raw = extracted_by_course.get(c_cfg["raw"], [])
        exams_raw.sort(key=lambda item: term_sort_key(item[0]))

        processed_exams = []
        u_counts = {u: 0 for u in range(1, 9)}

        for term, rel_p, qs in exams_raw:
            is_midterm = "ARA" in term
            is_final = "DÖNEM SONU" in term
            exam_id = re.sub(r"[^a-z0-9]+", "-", f"{slug}-{term.lower()}").strip("-")
            out_qs = []
            for q in qs:
                u_num = assign_unit_1_to_8(c_cfg, term, q["num"], q["text"], q["options"])
                u_counts[u_num] += 1
                # Keep exact backward-compatible ID format so user's solved answers in localStorage stay matched!
                qid = f"{c_cfg['code']}_{term.replace(' ', '')}_Q{q['num']}"
                out_qs.append({
                    "id": qid,
                    "num": q["num"],
                    "unit": u_num,
                    "unit_title": c_cfg["units"].get(str(u_num), f"Ünite {u_num}"),
                    "vize_scope": u_num <= 4,
                    "final_new_scope": u_num >= 5,
                    "source": "cikmis",
                    "exam_term": term,
                    "exam_type": "final" if is_final else ("midterm" if is_midterm else "summer"),
                    "text": q["text"],
                    "options": q["options"],
                    "answer": q["answer"],
                    "images": q["images"],
                    "page": q["page"],
                    "pdf_file": q["pdf_file"],
                })
            processed_exams.append({
                "exam_id": exam_id,
                "term": term,
                "is_midterm": is_midterm,
                "is_final": is_final,
                "pdf_file": rel_p.replace("\\", "/"),
                "questions": out_qs,
            })

        course_obj = {
            "raw": c_cfg["raw"],
            "code": c_cfg["code"],
            "slug": slug,
            "title": c_cfg["title"],
            "category": c_cfg["category"],
            "session_id": c_cfg["session_id"],
            "session_title": c_cfg["session_title"],
            "exam_iso": c_cfg["exam_iso"],
            "exam_time_str": c_cfg["exam_time_str"],
            "booklet": c_cfg["booklet"],
            "location": c_cfg["location"],
            "school": c_cfg["school"],
            "address": c_cfg["address"],
            "color": c_cfg["color"],
            "units": c_cfg["units"],
            "unit_notes": existing_notes,
            "exams": processed_exams,
            "generated_questions": existing_gen,
        }

        with open(js_path, "w", encoding="utf-8") as out:
            out.write("window.COURSE_DATA = " + json.dumps(course_obj, ensure_ascii=False) + ";\n")

        q_meta = []
        for ex in processed_exams:
            for q in ex["questions"]:
                q_meta.append({"id": q["id"], "unit": q["unit"], "type": q["exam_type"]})

        summary_list.append({
            "code": c_cfg["code"],
            "slug": slug,
            "title": c_cfg["title"],
            "category": c_cfg["category"],
            "session_id": c_cfg["session_id"],
            "session_title": c_cfg["session_title"],
            "exam_iso": c_cfg["exam_iso"],
            "exam_time_str": c_cfg["exam_time_str"],
            "booklet": c_cfg["booklet"],
            "location": c_cfg["location"],
            "school": c_cfg["school"],
            "address": c_cfg["address"],
            "color": c_cfg["color"],
            "units": c_cfg["units"],
            "has_notes": [int(k) for k in existing_notes.keys() if str(k).isdigit()],
            "exam_count": len(processed_exams),
            "final_exam_count": sum(1 for e in processed_exams if e["is_final"]),
            "questions_meta": q_meta,
        })

        total_c_qs = sum(len(e["questions"]) for e in processed_exams)
        finals_c = sum(1 for e in processed_exams if e["is_final"])
        print(f"[{c_cfg['code']}] {c_cfg['title']:36} | {len(processed_exams):2d} Sınav ({finals_c} Final) = {total_c_qs:3d} Soru | Üniteler: {u_counts}")

    with open(os.path.join(VERI_DIR, "summary.js"), "w", encoding="utf-8") as sf:
        sf.write("window.COURSES_SUMMARY = " + json.dumps(summary_list, ensure_ascii=False) + ";\n")

    # Bump cache-busting version query string in index.html and dersler/*.html
    import time
    ver_tag = f"v={int(time.time())}"
    html_files = [os.path.join(ROOT_DIR, "index.html")] + sorted(
        glob.glob(os.path.join(ROOT_DIR, "dersler", "*.html"))
    )
    for hf in html_files:
        if not os.path.exists(hf):
            continue
        htxt = open(hf, encoding="utf-8").read()
        htxt = re.sub(
            r'((?:href|src)=["\'](?:\.\./)?veri/[^"\'?]+)(?:\?v=[^"\']*)?(["\'])',
            rf"\1?{ver_tag}\2",
            htxt,
        )
        htxt = re.sub(
            r'(`veri/\$\{slug\}\.js)(?:\?v=[^`]*)?(`)',
            rf"\1?{ver_tag}\2",
            htxt,
        )
        with open(hf, "w", encoding="utf-8") as hout:
            hout.write(htxt)

    grand_total = sum(len(c["questions_meta"]) for c in summary_list)
    grand_exams = sum(c["exam_count"] for c in summary_list)
    print(f"\nTOPLAM: {grand_exams} Benzersiz Sınav • {grand_total} Çıkmış Soru başarıyla güncellendi! ({ver_tag})")


if __name__ == "__main__":
    main()

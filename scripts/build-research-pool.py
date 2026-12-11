#!/usr/bin/env python3
# ساخت استخر منابع پژوهش «چه کسی اول گفت؟» — ۱۱ دسامبر ۲۰۲۶
# هر فید همین‌جا زنده آزموده می‌شود؛ فقط پاس‌ها به bot/research-sources.json می‌روند.
# variants: چند نشانی برای یک منبع — نخستینِ سالم برنده است.
import concurrent.futures as cf
import json, re, sys, urllib.request

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      'Accept': 'application/rss+xml, application/xml, text/xml, */*'}

# (name, lang, region, category|None, url, [identifier variants], platform)
C = []
def add(name, lang, region, url, variants, category=None, platform='rss'):
    C.append(dict(name=name, lang=lang, region=region, url=url, variants=variants, category=category, platform=platform))

# ─────────────── ایران — خبرگزاری‌ها و پایگاه‌ها (فارسی) ───────────────
add('خبرگزاری تسنیم', 'fa', 'ایران', 'https://www.tasnimnews.com', [
    'https://www.tasnimnews.com/fa/rss', 'https://www.tasnimnews.com/rss', 'https://www.tasnimnews.com/fa/rss/all'], 'iran')
add('خبرگزاری میزان', 'fa', 'ایران', 'https://www.mizanonline.ir', [
    'https://www.mizanonline.ir/fa/rss', 'https://www.mizanonline.ir/rss', 'https://www.mizanonline.ir/fa/rss/all'], 'iran')
add('خبرگزاری اهل‌بیت (ABNA)', 'fa', 'ایران', 'https://fa.abna24.com', [
    'https://fa.abna24.com/rss', 'https://fa.abna24.com/feed'], 'iran')
add('خبرگزاری ایکنا', 'fa', 'ایران', 'https://www.icana.ir', [
    'https://www.icana.ir/fa/rss', 'https://www.icana.ir/rss', 'https://www.icana.ir/fa/RSS'], 'iran')
add('خبرگزاری قرآنی ایران (IQNA)', 'fa', 'ایران', 'https://iqna.ir', [
    'https://iqna.ir/fa/rss', 'https://www.iqna.ir/fa/rss', 'https://iqna.ir/rss'], 'iran')
add('تابناک', 'fa', 'ایران', 'https://www.tabnak.ir', [
    'https://www.tabnak.ir/rss', 'https://www.tabnak.ir/fa/rss', 'https://www.tabnak.ir/fa/news/rss'], 'iran')
add('فرارو', 'fa', 'ایران', 'https://fararu.ir', [
    'https://fararu.ir/rss', 'https://fararu.ir/fa/rss', 'https://www.fararu.com/rss'], 'iran')
add('پایگاه خبری الف', 'fa', 'ایران', 'https://alef.ir', [
    'https://alef.ir/rss', 'https://alef.ir/fa/rss', 'https://www.alef.ir/rss'], 'iran')
add('کیهان', 'fa', 'ایران', 'https://kayhan.ir', [
    'https://kayhan.ir/fa/rss', 'https://kayhan.ir/rss', 'https://kayhan.ir/fa/service/rss'], 'iran')
add('روزنامه شرق', 'fa', 'ایران', 'https://sharghdaily.com', [
    'https://sharghdaily.com/feed', 'https://sharghdaily.com/?feed=rss2', 'https://sharghdaily.com/rss'], 'iran')
add('فرهیختگان', 'fa', 'ایران', 'https://www.farhikhtegandonline.ir', [
    'https://www.farhikhtegandonline.ir/fa/rss', 'https://www.farhikhtegandonline.ir/rss'], 'iran')
add('خبرگزاری صداوسیما', 'fa', 'ایران', 'https://www.iribnews.ir', [
    'https://www.iribnews.ir/fa/rss', 'http://iribnews.ir/fa/rss', 'https://www.iribnews.ir/rss'], 'iran')
add('پیام آفتاب', 'fa', 'ایران', 'https://aftabnews.ir', [
    'https://aftabnews.ir/rss', 'https://aftabnews.ir/fa/rss'], 'economy')
add('کیهان آنلاین', 'fa', 'ایران', 'https://kayhanonline.ir', [
    'https://kayhanonline.ir/fa/rss', 'https://kayhanonline.ir/rss'], 'iran')
add('ایران‌وایر', 'fa', 'ایران', 'https://iranwire.com', [
    'https://iranwire.com/fa/rss', 'https://iranwire.com/fa/feed', 'https://iranwire.com/feed'], 'iran')
add('شرق‌نیوز', 'fa', 'ایران', 'https://sharghnews.ir', [
    'https://sharghnews.ir/rss', 'https://sharghnews.ir/fa/rss'], 'iran')
add('مهرتان', 'fa', 'ایران', 'https://www.mehrtan.com', [
    'https://www.mehrtan.com/rss', 'https://www.mehrtan.com/fa/rss'], 'iran')
add('روزنیوز', 'fa', 'ایران', 'https://www.rooznews.com', [
    'https://www.rooznews.com/rss', 'https://www.rooznews.com/fa/rss'], 'iran')
add('اختیارنیوز', 'fa', 'ایران', 'https://ekhtiar.ir', [
    'https://ekhtiar.ir/rss', 'https://ekhtiar.ir/fa/rss'], 'iran')

# ─────────────── ایران — کانال‌های تلگرامی عمومی ───────────────
add('بی‌بی‌سی فارسی (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/bbcpersian', ['bbcpersian'], 'iran', 'telegram')
add('ایران اینترنشنال (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/IranIntl', ['IranIntl', 'IranIntTV', 'IranIntFarsi'], 'iran', 'telegram')
add('دویچه‌وله فارسی (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/dwfa', ['dwfa', 'dw_persian', 'dw_persianTV'], 'iran', 'telegram')
add('رادیو فردا (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/radiofarda', ['radiofarda', 'RadioFarda'], 'iran', 'telegram')
add('من‌وتو (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/manototv', ['manototv'], 'iran', 'telegram')
add('خبرگزاری فارس (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/FarsNews_Agency', ['FarsNews_Agency', 'Farsna'], 'iran', 'telegram')
add('شبکه خبر (کانال تلگرام)', 'fa', 'ایران', 'https://t.me/shabakenews', ['shabakenews', 'iribnews'], 'iran', 'telegram')

# ─────────────── ایران/فارسی — رسانه‌های فارسی‌زبان بیرون ───────────────
add('France 24 فارسی', 'fa', 'فرانسه', 'https://www.france24.com/fa/', [
    'https://www.france24.com/fa/rss', 'https://www.france24.com/fa/rss/'], 'iran')
add('VOA فارسی', 'fa', 'آمریکا', 'https://www.voapersian.com', [
    'https://www.voapersian.com/api/zrqvitkiq_', 'https://www.voapersian.com/rss/', 'https://www.voapersian.com/api/'], 'iran')
add('رادیو فردا (سایت)', 'fa', 'چک/آمریکا', 'https://www.radiofarda.com', [
    'https://www.radiofarda.com/api/', 'https://www.radiofarda.com/rss/'], 'iran')

# ─────────────── خبرگزاری‌های بزرگ جهانی ───────────────
add('AFP (فرانس‌پرس)', 'en', 'فرانسه/جهانی', 'https://www.afp.com', [
    'https://www.afp.com/en/contents/rss', 'https://www.afp.com/fr/actualites/rss', 'https://factuel.afp.com/feed'])
add('CNBC', 'en', 'آمریکا', 'https://www.cnbc.com', [
    'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114',
    'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=15839069'], 'economy')
add('CBS News', 'en', 'آمریکا', 'https://www.cbsnews.com', [
    'https://www.cbsnews.com/latest/rss/main', 'https://www.cbsnews.com/rss'])
add('NBC News', 'en', 'آمریکا', 'https://www.nbcnews.com', [
    'https://feeds.nbcnews.com/nbcnews/public/news', 'https://www.nbcnews.com/rss'])
add('ABC News', 'en', 'آمریکا', 'https://abcnews.go.com', [
    'https://abcnews.go.com/abcnews/topstories', 'https://abcnews.go.com/abcnews/USheadlines'])
add('Axios', 'en', 'آمریکا', 'https://www.axios.com', ['https://api.axios.com/feed/'])
add('Time', 'en', 'آمریکا', 'https://time.com', ['https://time.com/feed/', 'http://feeds2.feedburner.com/time/topstories'])
add('Newsweek', 'en', 'آمریکا', 'https://www.newsweek.com', ['https://www.newsweek.com/rss', 'https://www.newsweek.com/feed'])
add('CBC News', 'en', 'کانادا', 'https://www.cbc.ca', [
    'https://www.cbc.ca/webfeed/rss/rss-topstories', 'https://www.cbc.ca/webfeed/rss/rss-world'])
add('ABC News (استرالیا)', 'en', 'استرالیا', 'https://www.abc.net.au', [
    'https://www.abc.net.au/news/feed/51120/rss.xml', 'https://www.abc.net.au/news/feed/46182/rss.xml'])
add('UN News (سازمان ملل)', 'en', 'آمریکا/جهانی', 'https://news.un.org', [
    'https://news.un.org/feed/subscribe/en/news/all/rss.xml', 'https://news.un.org/feed/subscribe/en/news/all'])
add('IAEA (آژانس بین‌المللی انرژی اتمی)', 'en', 'اتریش/جهانی', 'https://www.iaea.org', [
    'https://www.iaea.org/news-center/rss', 'https://www.iaea.org/news-center/pressreleases/rss'])
add('USGS Earthquakes (زمین‌لرزه‌ها)', 'en', 'آمریکا/جهانی', 'https://earthquake.usgs.gov', [
    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.atom',
    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.atom'])

# ─────────────── خاورمیانه و اسرائیل ───────────────
add('Jerusalem Post', 'en', 'اسرائیل', 'https://www.jpost.com', [
    'https://www.jpost.com/rss/rssfeedsfrontpage.aspx', 'https://www.jpost.com/Rss/RssFeedsFrontPage.aspx'])
add('Ynetnews', 'en', 'اسرائیل', 'https://www.ynetnews.com', [
    'https://www.ynetnews.com/rss', 'https://www.ynetnews.com/Configuration/Services/Rss/'])
add('i24NEWS', 'en', 'اسرائیل', 'https://www.i24news.tv', [
    'https://www.i24news.tv/en/rss', 'https://feeds.i24news.tv/en/rss'])
add('Middle East Eye', 'en', 'بریتانیا/جهانی', 'https://www.middleeasteye.net', [
    'https://www.middleeasteye.net/rss', 'https://www.middleeasteye.net/rss/home'])
add('Arab News', 'en', 'عربستان سعودی', 'https://www.arabnews.com', [
    'https://www.arabnews.com/rss.xml', 'http://www.arabnews.com/rss', 'https://arabnews.com/rss'])
add('Saudi Gazette', 'en', 'عربستان سعودی', 'https://saudigazette.com.sa', [
    'https://saudigazette.com.sa/rss', 'https://saudigazette.com.sa/feed'])
add('Gulf News', 'en', 'امارات', 'https://gulfnews.com', [
    'https://gulfnews.com/rss', 'https://gulfnews.com/rss?generatorName='])
add('Al-Monitor', 'en', 'آمریکا/خاورمیانه', 'https://www.al-monitor.com', [
    'https://www.al-monitor.com/rss', 'https://www.al-monitor.com/feed'])
add('Shafaq News (شفق نیوز)', 'en', 'عراق', 'https://shafaq.com', [
    'https://shafaq.com/en/rss', 'https://shafaq.com/rss', 'https://shafaq.com/en/feed'])
add('Rudaw', 'en', 'عراق/کردستان', 'https://www.rudaw.net', [
    'https://www.rudaw.net/rss', 'https://www.rudaw.net/english/rss'])
add('Kurdistan24', 'en', 'عراق/کردستان', 'https://www.kurdistan24.net', [
    'https://www.kurdistan24.net/rss', 'https://www.kurdistan24.net/en/rss'])
add('Khaberni (خبرني)', 'ar', 'اردن', 'https://khaberni.com', [
    'https://khaberni.com/rss', 'https://khaberni.com/feed'])
add('Roya News', 'ar', 'اردن', 'https://royanews.tv', [
    'https://royanews.tv/rss', 'https://royanews.tv/ar/rss'])
add('PETRA (خبرگزاری اردن)', 'ar', 'اردن', 'https://petra.gov.jo', [
    'https://petra.gov.jo/rss', 'https://www.petra.gov.jo/rss'])

# ─────────────── ترکیه ───────────────
add('TRT World', 'en', 'ترکیه', 'https://www.trtworld.com', [
    'https://www.trtworld.com/rss', 'https://www.trtworld.com/rss.xml'])
add('Daily Sabah', 'en', 'ترکیه', 'https://www.dailysabah.com', [
    'https://www.dailysabah.com/rssFeed/home/1', 'https://www.dailysabah.com/rss'])
add('Hürriyet Daily News', 'en', 'ترکیه', 'https://www.hurriyetdailynews.com', [
    'https://www.hurriyetdailynews.com/rss', 'https://www.hurriyetdailynews.com/rss.xml'])

# ─────────────── روسیه ───────────────
add('The Moscow Times', 'en', 'روسیه', 'https://www.themoscowtimes.com', [
    'https://www.themoscowtimes.com/rss/news', 'https://www.themoscowtimes.com/rss'])
add('РИА Новости', 'ru', 'روسیه', 'https://ria.ru', [
    'https://ria.ru/export/rss2/archive/index.xml', 'https://ria.ru/rss'])
add('Коммерсантъ', 'ru', 'روسیه', 'https://www.kommersant.ru', [
    'https://www.kommersant.ru/RSS/news.rss', 'https://www.kommersant.ru/rss'])

# ─────────────── آسیا ───────────────
add('NHK World-Japan', 'en', 'ژاپن', 'https://www3.nhk.or.jp/nhkworld/', [
    'https://www3.nhk.or.jp/nhkworld/en/news/feeds/all/', 'https://www3.nhk.or.jp/rss/news/cat0.xml'])
add('Kyodo News', 'en', 'ژاپن', 'https://english.kyodonews.net', [
    'https://english.kyodonews.net/rss', 'https://english.kyodonews.net/rss/all'])
add('The Japan Times', 'en', 'ژاپن', 'https://www.japantimes.co.jp', [
    'https://www.japantimes.co.jp/feed/', 'https://www.japantimes.co.jp/feed'])
add('Yonhap News (English)', 'en', 'کره جنوبی', 'https://en.yna.co.kr', [
    'https://en.yna.co.kr/RSS/news.xml', 'https://en.yna.co.kr/RSS'])
add('The Korea Herald', 'en', 'کره جنوبی', 'https://www.koreaherald.com', [
    'https://www.koreaherald.com/rss/newsAll', 'https://www.koreaherald.com/rss'])
add('CNA (کانال‌نیوزآسیا)', 'en', 'سنگاپور', 'https://www.channelnewsasia.com', [
    'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml',
    'https://www.channelnewsasia.com/rssfeeds'])
add('NDTV', 'en', 'هند', 'https://www.ndtv.com', [
    'https://feeds.feedburner.com/ndtvnews-latest-news', 'https://www.ndtv.com/rss/news'])
add('The Indian Express', 'en', 'هند', 'https://indianexpress.com', [
    'https://indianexpress.com/feed', 'https://indianexpress.com/rss'])
add('Geo News', 'en', 'پاکستان', 'https://www.geo.tv', [
    'https://www.geo.tv/rss/1/1', 'https://www.geo.tv/rss'])
add('The Korea Times', 'en', 'کره جنوبی', 'https://www.koreatimes.co.kr', [
    'https://www.koreatimes.co.kr/www/rss/rss.asp?ct1=126&ct2=', 'https://www.koreatimes.co.kr/rss'])

# ─────────────── اروپا ───────────────
add('Euronews (English)', 'en', 'فرانسه/اروپا', 'https://www.euronews.com', [
    'https://feeds.euronews.com/news', 'https://www.euronews.com/rss?level=theme&name=news', 'https://feeds.euronews.com/news/rss'])
add('Politico Europe', 'en', 'بلژیک/اروپا', 'https://www.politico.eu', [
    'https://www.politico.eu/feed/', 'https://www.politico.eu/rss/'])
add('Le Monde', 'fr', 'فرانسه', 'https://www.lemonde.fr', [
    'https://www.lemonde.fr/rss/une.xml', 'https://www.lemonde.fr/rss/en_live.xml'])
add('Der Spiegel', 'de', 'آلمان', 'https://www.spiegel.de', [
    'https://www.spiegel.de/index.rss', 'https://www.spiegel.de/international/index.rss'])
add('ANSA (ایتالیا)', 'it', 'ایتالیا', 'https://www.ansa.it', [
    'https://www.ansa.it/sito/ansait_rss.xml', 'https://www.ansa.it/rss'])
add('NOS (هلند)', 'nl', 'هلند', 'https://nos.nl', [
    'https://feeds.nos.nl/nosnieuwsalgemeen', 'https://feeds.nos.nl/nosnieuwsbuitenland'])
add('El País (English)', 'en', 'اسپانیا', 'https://english.elpais.com', [
    'https://english.elpais.com/rss/', 'https://feeds.elpais.com/mrss-s/pages/ep/site/english.elpais.com/portada'])

# ─────────────── اقتصاد و فناوری ───────────────
add('MarketWatch', 'en', 'آمریکا', 'https://www.marketwatch.com', [
    'https://feeds.content.dowjones.io/public/rss/mw_topstories', 'https://www.marketwatch.com/rss/topstories'])
add('Financial Times', 'en', 'بریتانیا', 'https://www.ft.com', [
    'https://www.ft.com/rss/home', 'https://www.ft.com/?format=rss'])
add('The Economist', 'en', 'بریتانیا', 'https://www.economist.com', [
    'https://www.economist.com/feeds/print-sections/77/finance-and-economics.xml',
    'https://www.economist.com/the-world-this-week/rss', 'https://www.economist.com/rss'])
add('CoinDesk', 'en', 'آمریکا', 'https://www.coindesk.com', [
    'https://www.coindesk.com/arc/outboundfeeds/rss/', 'https://www.coindesk.com/feed/'], 'economy')
add('Cointelegraph', 'en', 'آمریکا', 'https://cointelegraph.com', [
    'https://cointelegraph.com/rss', 'https://cointelegraph.com/rss/feed'], 'economy')
add('The Verge', 'en', 'آمریکا', 'https://www.theverge.com', [
    'https://www.theverge.com/rss/index.xml', 'https://www.theverge.com/rss/index.xml?utm_source='], 'tech')
add('TechCrunch', 'en', 'آمریکا', 'https://techcrunch.com', [
    'https://techcrunch.com/feed/', 'https://techcrunch.com/rss'], 'tech')
add('Ars Technica', 'en', 'آمریکا', 'https://arstechnica.com', [
    'http://feeds.arstechnica.com/arstechnica/index', 'https://feeds.arstechnica.com/arstechnica/index'], 'tech')
add('Wired', 'en', 'آمریکا', 'https://www.wired.com', [
    'https://www.wired.com/feed/rss', 'https://www.wired.com/feed'], 'tech')
add('ScienceDaily', 'en', 'کانادا/جهانی', 'https://www.sciencedaily.com', [
    'https://www.sciencedaily.com/rss/all.xml', 'https://www.sciencedaily.com/rss/top/science.xml'])
add('Phys.org', 'en', 'سوئیس/جهانی', 'https://phys.org', [
    'https://phys.org/rss-feed/', 'https://phys.org/rss'])
add('Nature', 'en', 'بریتانیا', 'https://www.nature.com', [
    'https://www.nature.com/nature.rss', 'https://www.nature.com/nature/current_issue/rss'])
add('AllAfrica', 'en', 'آفریقا', 'https://allafrica.com', [
    'https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf', 'https://allafrica.com/rss/latest/'])
add('Foreign Policy', 'en', 'آمریکا', 'https://foreignpolicy.com', [
    'https://foreignpolicy.com/feed/', 'https://foreignpolicy.com/rss'])
add('Foreign Affairs', 'en', 'آمریکا', 'https://www.foreignaffairs.com', [
    'https://www.foreignaffairs.com/rss.xml', 'https://www.foreignaffairs.com/rss'])
add('Sky Sports', 'en', 'بریتانیا', 'https://www.skysports.com', [
    'https://www.skysports.com/rss/12040', 'https://www.skysports.com/rss'], 'sports')

def test_rss(url):
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=10) as r:
            body = r.read(60000).decode('utf-8', 'replace').lower()
        ok = ('<rss' in body or '<feed' in body or ('<item' in body and '</item>' in body)
              or ('<entry' in body and '</entry>' in body) or '<rdf:rdf' in body)
        return ('ok' if ok else 'not-rss'), body[:80]
    except Exception as e:
        return 'fail: ' + str(e)[:80], ''

def test_tg(handle):
    try:
        req = urllib.request.Request(f'https://t.me/s/{handle}', headers=UA)
        with urllib.request.urlopen(req, timeout=10) as r:
            body = r.read(120000).decode('utf-8', 'replace')
        ok = 'tgme_widget_message' in body and 'preview' not in body.split('tgme_widget_message')[0][-200:].lower()
        return ('ok' if ok else 'blocked-or-empty'), body[:60]
    except Exception as e:
        return 'fail: ' + str(e)[:80], ''

def try_candidate(c):
    for v in c['variants']:
        if c['platform'] == 'telegram':
            res, _ = test_tg(v)
            if res == 'ok':
                return v, 'tg'
        else:
            res, _ = test_rss(v)
            if res == 'ok':
                return v, 'rss'
    return None, None

results = []
with cf.ThreadPoolExecutor(max_workers=24) as ex:
    futs = {ex.submit(try_candidate, c): c for c in C}
    for f in cf.as_completed(futs):
        c = futs[f]
        ident, how = f.result()
        results.append((c, ident))

passed = [(c, ident) for c, ident in results if ident]
failed = [c['name'] for c, ident in results if not ident]

out = []
for c, ident in passed:
    out.append({
        'name': c['name'], 'platform': c['platform'], 'identifier': ident, 'url': c['url'],
        'language': c['lang'], 'region': c['region'], 'priority': 'عادی', 'category': c['category'],
    })

with open('/home/z/my-project/bot/research-sources.json', 'w') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write('\n')

print(f'✓ پاس: {len(passed)} | ✗ رد: {len(failed)}')
for c, ident in passed:
    print(f"  ✓ {c['name']:<48} {ident[:76]}")
print('— ردشده‌ها:')
for n in failed:
    print(f'  ✗ {n}')

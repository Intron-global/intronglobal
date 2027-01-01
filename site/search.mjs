import { fibers } from './fibers.mjs';

export const origin = 'https://www.intronglobal.co.kr';
const international = ['en', 'de'];
export const languages = [...international, 'ko'];
export const corePages = ['index', 'about', 'materials', 'contact'];
export const searchPages = [...corePages, ...Object.keys(fibers)];

const titles = {
  de: {
    index: 'Lieferant für Glas- und Carbonfasern aus Südkorea',
    about: 'Internationaler Handel mit Werkstoffen',
    materials: 'Geschnittene Glas- und Carbonfasern, Kunststoffe und Additive',
    contact: 'Angebot für Fasern und Kunststoffe anfordern'
  },
  en: {
    index: 'Glass Fiber & Carbon Fiber Supplier in Korea',
    about: 'About Our Materials Trading Company',
    materials: 'Glass & Carbon Fiber Chopped Strands, Resins & Additives',
    contact: 'Contact Us for Fiber & Resin Quotes'
  },
  ko: {
    index: '유리섬유·탄소섬유 및 엔지니어링 레진 공급',
    about: '회사 소개 및 글로벌 유통망',
    materials: '유리섬유·탄소섬유 촙드 스트랜드, 레진 및 첨가제',
    contact: '소재 견적 및 수출입 문의'
  }
};

const descriptions = {
  de: {
    index: 'INTRON GLOBAL liefert geschnittene Glasfasern und Carbonfasern, technische Kunststoffe und Additive aus Südkorea in die EU und weitere Märkte.',
    materials: 'Unser Sortiment umfasst Glasfasern von Owens Corning Korea, Carbonfasern aus Rovings von Toray Korea, technische Kunststoffe und Additive.',
    contact: 'Fordern Sie ein Angebot für Glasfasern, Carbonfasern, Kunststoffe oder Additive an. Nennen Sie uns Spezifikation, Menge und Lieferort.'
  },
  en: {
    index: 'INTRON GLOBAL supplies glass and carbon fiber chopped strands, engineering resins and additives from Korea to customers in the EU, UK and other markets.',
    materials: 'Compare glass fiber chopped strands made by Owens Corning Korea and chopped carbon fiber made with Toray Korea tow. Explore resins, additives and equipment.',
    contact: 'Request a quotation for glass fiber, chopped carbon fiber, resins or additives. Tell INTRON GLOBAL your material requirements, quantity and destination.'
  },
  ko: {
    index: '인트론글로벌은 유리섬유와 탄소섬유 촙드 스트랜드, 엔지니어링 레진, 첨가제를 국내와 유럽연합, 영국 등 해외 시장에 공급합니다.',
    materials: 'Owens Corning Korea 제조 유리섬유와 도레이첨단소재 원사를 사용한 탄소섬유 촙드 스트랜드, 레진, 첨가제 및 수처리 제품을 소개합니다.',
    contact: '유리섬유, 탄소섬유, 레진 및 첨가제의 견적과 수출입을 문의하세요. 필요한 규격과 수량, 납품 지역을 알려주세요.'
  }
};

const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const url = (lang, page) => `${origin}/${lang}/${page === 'index' ? '' : page + '.html'}`;

export function searchHead(page, lang, copy, locale = lang) {
  const product = fibers[page]?.[lang];
  const privacy = page === 'privacy' ? copy.inquiryPrivacy : undefined;
  const title = product?.searchTitle ?? privacy?.title ?? titles[lang][page];
  const description = product?.intro ?? privacy?.intro ?? descriptions[lang][page] ?? copy[page].intro;
  // Keep the shared English text indexed once, with region-specific language links.
  const alternates = locale === 'ko' || locale === 'en-kr'
    ? ['ko', 'en-kr'] : [...international, 'x-default'];
  return `<title>${escape(title)} | ${lang === 'ko' ? '인트론글로벌' : 'INTRON GLOBAL'}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${url(lang, page)}">
  ${alternates.map(code =>
    `<link rel="alternate" hreflang="${code}" href="${url(code === 'x-default' ? 'en' : code, page)}">`).join('\n  ')}`;
}

export function siteMap(categoryImages) {
  const images = Object.values(categoryImages).map(file =>
    `\n    <image:image><image:loc>${origin}/assets/${file}</image:loc></image:image>`).join('');
  const entries = languages.flatMap(lang => searchPages.map(page =>
    `  <url><loc>${url(lang, page)}</loc>${page === 'materials' ? images + '\n  ' : ''}</url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>\n`;
}

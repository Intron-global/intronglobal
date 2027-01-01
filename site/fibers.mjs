export const glass = 'glass-fiber-chopped-strands';
export const carbon = 'carbon-fiber-chopped-strands';

// The 10 µm glass filament diameter is confirmed for supply. Ask buyers for
// cut length and tolerances without implying any particular grade is in stock.
export const fibers = {
  [glass]: {
    de: {
      title: 'Geschnittene Glasfasern',
      searchTitle: 'Geschnittene Glasfasern mit 10 µm Filamentdurchmesser',
      intro: 'Wir liefern geschnittene Glasfasern von Owens Corning Korea für technische Kunststoffe und Verbundwerkstoffe. Auch Fasern mit 10 µm Durchmesser sind lieferbar.',
      heading: 'Welche Glasfasern passen zu Ihrem Verfahren?',
      facts: [
        ['Kunststoff und Verfahren', 'Welchen Kunststoff verarbeiten Sie und mit welchem Verfahren? Falls Sie bereits geschnittene Glasfasern einsetzen, hilft uns die Typenbezeichnung oder das Datenblatt des bisherigen Produkts.'],
        ['Filamentdurchmesser 10 µm', 'Die 10 Mikrometer beziehen sich auf den Durchmesser der einzelnen Glasfilamente. Bitte geben Sie bei Ihrer Anfrage die gewünschte Schnittlänge in Millimetern und die zulässigen Toleranzen an.'],
        ['Schlichte', 'Die Schlichte ist eine dünne Beschichtung auf den Glasfilamenten. Welche Schlichte ist vorgeschrieben oder mit welcher Kunststoffmatrix muss sie verträglich sein?']
      ],
      request: 'Angebot für Glasfasern anfordern',
      other: 'Carbonfasern für Thermoplaste'
    },
    en: {
      title: 'Glass Fiber Chopped Strands',
      searchTitle: 'Glass Fiber 10µm – Chopped Strands from Korea',
      intro: 'INTRON GLOBAL supplies glass fiber chopped strands with a 10 µm filament diameter. Made by Owens Corning Korea, these strands reinforce engineering plastics and composites.',
      heading: 'How to specify 10 micron glass fiber',
      facts: [
        ['Resin and process', 'Tell us which resin you use and how you process it. If you already use chopped glass fiber, include the current grade or a reference data sheet.'],
        ['10 µm filament diameter', 'When a specification reads “chopped strand 10 micron,” the 10 micrometers (10 microns) refer to the diameter of each glass filament. Specify the cut length separately in millimeters.'],
        ['Sizing', 'Sizing is the surface treatment on the glass filaments. Include any sizing designation or resin compatibility requirement from your material specification.']
      ],
      request: 'Request a quote for chopped strands',
      quoteDetails: 'Use “Glass fiber chopped strands 10 micron” as the product name in your inquiry. Include the cut length, resin type, quantity, destination and delivery date. You can also request the technical data sheet, packaging details and minimum order quantity.',
      other: 'Carbon fiber for thermoplastics'
    },
    ko: {
      title: '유리섬유 촙드 스트랜드',
      searchTitle: '직경 10마이크론 유리섬유 촙드 스트랜드 공급 및 수출',
      intro: '인트론글로벌은 단섬유 직경 10 µm(10마이크론) 규격을 포함해 Owens Corning Korea의 유리섬유 촙드 스트랜드를 공급합니다. 엔지니어링 플라스틱과 복합소재의 보강재로 쓰입니다.',
      heading: '공정에 맞는 유리섬유를 찾을 때',
      facts: [
        ['적용 수지와 가공 방식', '사용하는 수지와 가공 방식을 알려주세요. 기존 제품의 등급이나 기술자료가 있으면 비교할 때 도움이 됩니다.'],
        ['단섬유 직경 10 µm', '10마이크론은 유리섬유 한 가닥의 지름입니다. 견적을 요청하실 때는 원하는 절단 길이를 밀리미터(mm) 단위로 적어 주세요. 허용 오차가 정해져 있다면 함께 알려주세요.'],
        ['표면처리', '사이징은 유리섬유 표면에 입히는 처리제입니다. 규격서에 정해진 사이징 종류나 수지와의 상용성 조건이 있다면 함께 알려주세요.']
      ],
      request: '유리섬유 견적 문의',
      other: '열가소성 수지용 탄소섬유'
    }
  },
  [carbon]: {
    de: {
      title: 'Geschnittene Carbonfasern',
      searchTitle: 'Geschnittene Carbonfasern für Thermoplaste',
      intro: 'Für die Compoundierung von Thermoplasten liefern wir geschnittene Carbonfasern aus Rovings von Toray Advanced Materials Korea.',
      heading: 'Welche Carbonfasern eignen sich für Ihr Compound?',
      facts: [
        ['Thermoplastische Matrix', 'Welchen Thermoplast verarbeiten Sie? Nennen Sie uns möglichst die genaue Typenbezeichnung sowie etwaige Vorgaben zur Schlichte und zur Verarbeitungstemperatur.'],
        ['Schnittlänge und Dosierung', 'Wie lang sollen die Fasern vor der Compoundierung sein (in mm)? Wie führen Sie die Fasern zu und welche Bündelgrößen kann Ihre Dosieranlage verarbeiten?'],
        ['Anforderungen an das Bauteil', 'Für welches Bauteil ist das Compound vorgesehen? Welche Eigenschaften und welchen Faseranteil streben Sie an? Falls Sie ein Referenzmaterial verwenden, nennen Sie uns bitte die Typenbezeichnung.']
      ],
      request: 'Angebot für Carbonfasern anfordern',
      other: 'Geschnittene Glasfasern'
    },
    en: {
      title: 'Carbon Fiber Chopped Strands',
      searchTitle: 'Carbon Fiber Chopped Strands for Thermoplastics',
      intro: 'INTRON GLOBAL supplies chopped carbon fiber for thermoplastic compounding. The strands are cut from carbon fiber tow made by Toray Advanced Materials Korea.',
      heading: 'Selecting chopped carbon fibre for a compound',
      facts: [
        ['Thermoplastic matrix', 'Identify the polymer and grade you compound. If your process calls for a particular sizing or processing temperature range, include it in your inquiry.'],
        ['Cut length and feeding', 'Specify the fibre length in millimetres before compounding. Describe the feeding method and any limits on strand or bundle size.'],
        ['Compound requirements', 'Tell us the intended part, target fibre content and the property you need to achieve. If you are matching an existing compound, include its reference grade.']
      ],
      request: 'Request a carbon fiber quotation',
      other: 'Glass fiber chopped strands'
    },
    ko: {
      title: '탄소섬유 촙드 스트랜드',
      searchTitle: '열가소성 수지용 탄소섬유 촙드 스트랜드',
      intro: '인트론글로벌은 도레이첨단소재(Toray Korea)의 탄소섬유 원사를 절단해 만든 열가소성 수지 컴파운딩용 탄소섬유 촙드 스트랜드를 공급합니다.',
      heading: '컴파운딩용 탄소섬유를 선택할 때',
      facts: [
        ['열가소성 수지', '컴파운딩에 사용하는 수지의 종류와 등급을 알려주세요. 지정된 사이징이나 가공 온도 범위가 있으면 함께 적어주세요.'],
        ['절단 길이와 투입 방식', '컴파운딩 전 섬유의 절단 길이(mm)와 설비의 원료 투입 방식을 알려주세요. 투입 가능한 섬유 다발 크기에 제한이 있다면 함께 적어주세요.'],
        ['컴파운드 요구 물성', '최종 부품의 용도와 목표 탄소섬유 함량, 필요한 물성을 알려주세요. 기존 제품과 비교가 필요하면 기준이 되는 등급도 적어주세요.']
      ],
      request: '탄소섬유 견적 문의',
      other: '유리섬유 촙드 스트랜드'
    }
  }
};

export function fiberDetails(page, lang, copy) {
  const product = fibers[page][lang];
  const related = page === glass ? carbon : glass;
  const terms = lang === 'de'
    ? 'Bitte geben Sie die benötigte Menge, den Lieferort und den gewünschten Liefertermin an. Gerne beantworten wir Ihre Fragen zur Verpackung und zur Mindestbestellmenge. Auch das technische Datenblatt können Sie bei uns anfordern.'
    : lang === 'en'
    ? 'For deliveries to the EU, the UK or other markets, include the quantity, destination and required delivery date. Ask us about packaging, minimum order quantity and the technical data sheet (TDS) for the grade you need.'
    : '국내 및 유럽연합(EU)·영국 등 해외 공급 문의 시 필요 수량과 납품 지역, 희망 납기를 알려주세요. 포장 단위, 최소 주문 수량, 해당 등급의 기술자료(TDS)도 함께 문의하실 수 있습니다.';
  return `<section class="sub-content about-page fiber-details">
    <h2 class="about-page-lead">${product.heading}</h2>
    <div class="fact-grid">${product.facts.map(([name, detail], index) =>
      `<article><span>0${index + 1}</span><h3>${name}</h3><p>${detail}</p></article>`).join('\n')}</div>
    <div class="about-statement"><p class="eyebrow">${copy.footerEyebrow}</p>
      <h2>${product.request}</h2><p>${product.quoteDetails ?? terms}</p>
      <a class="button button-primary" href="contact.html">${copy.footerButton}</a>
    </div>
    <nav class="fiber-links" aria-label="${copy.navSolutions}">
      <a class="text-link" href="materials.html">← ${copy.navSolutions}</a>
      <a class="text-link" href="${related}.html">${product.other} →</a>
    </nav>
  </section>`;
}

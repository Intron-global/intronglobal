(function () {
  let turnstileLoader;

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (turnstileLoader) return turnstileLoader;

    turnstileLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => {
        turnstileLoader = null;
        reject(new Error('TURNSTILE_LOAD_FAILED'));
      };
      document.head.append(script);
    });
    return turnstileLoader;
  }

  function requestId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
      const random = Math.random() * 16 | 0;
      const value = character === 'x' ? random : (random & 0x3 | 0x8);
      return value.toString(16);
    });
  }

  function messageFor(code, locale) {
    const contactDirectly = ['지금은 문의를 접수할 수 없습니다. 잠시 후 다시 시도하거나 이메일로 문의해 주세요.', 'We cannot accept inquiries right now. Please try again later or contact us by email.', 'Derzeit können wir keine Anfragen annehmen. Bitte versuchen Sie es später erneut oder schreiben Sie uns eine E-Mail.'];
    const messages = {
      DELIVERY_LIMIT_REACHED: contactDirectly,
      DELIVERY_BUDGET_UNAVAILABLE: contactDirectly,
      CHALLENGE_UNAVAILABLE: ['자동입력 방지 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.', 'Verification is temporarily unavailable. Please try again later.', 'Die Prüfung ist derzeit nicht verfügbar. Bitte versuchen Sie es später erneut.'],
      RATE_LIMITED: ['요청이 너무 많습니다. 1분 후 다시 시도해 주세요.', 'Too many requests. Please try again in one minute.', 'Zu viele Anfragen. Bitte versuchen Sie es in einer Minute erneut.'],
      CHALLENGE_FAILED: ['자동입력 방지 확인을 완료하지 못했습니다. 다시 시도해 주세요.', 'Verification failed. Please try again.', 'Die Prüfung ist fehlgeschlagen. Bitte versuchen Sie es erneut.'],
      SERVICE_NOT_CONFIGURED: ['문의 서비스를 준비하고 있습니다. 이메일로 문의해 주세요.', 'The inquiry service is being configured. Please contact us by email.', 'Das Formular wird eingerichtet. Bitte kontaktieren Sie uns per E-Mail.'],
      MAIL_SERVICE_ERROR: ['메일 전송을 완료하지 못했습니다. 잠시 후 다시 시도하거나 이메일로 문의해 주세요.', 'We could not complete email delivery. Please try again later or contact us by email.', 'Die E-Mail konnte nicht zugestellt werden. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt.'],
      INVALID_MESSAGE: ['문의 내용은 20자 이상 입력해 주세요.', 'Please enter at least 20 characters in your message.', 'Bitte geben Sie eine Nachricht mit mindestens 20 Zeichen ein.'],
      PRIVACY_CONSENT_REQUIRED: ['개인정보 처리에 동의해 주세요.', 'Please agree to the privacy notice.', 'Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.']
    };
    const fallback = ['문의를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.', 'Sending failed. Please try again shortly.', 'Ihre Anfrage konnte nicht gesendet werden. Bitte versuchen Sie es in Kürze erneut.'];
    const translations = messages[code] || fallback;
    return translations[locale === 'ko' ? 0 : locale === 'de' ? 2 : 1];
  }

  function render(locale) {
    // GitHub Pages cannot enforce frame-ancestors. Never mount the form in a frame.
    if (window.self !== window.top) return;
    const localize = (ko, en, de) => locale === 'ko' ? ko : locale === 'de' ? de : en;
    const copy = locale === 'ko' ? {
      company: '회사명', companyHint: '회사명을 입력해 주세요',
      name: '담당자 성함', nameHint: '성함을 입력해 주세요',
      email: '이메일', message: '문의 내용', messageHint: '필요한 제품, 수량, 수출입·유통 관련 문의를 적어 주세요',
      notice: '개인정보 수집·이용 안내',
      consent: '문의 접수와 답변을 위한 개인정보 수집·이용에 동의합니다.',
      send: '문의 보내기 <span>↗</span>', sending: '전송 중...',
      success: '문의가 정상적으로 접수되었습니다.', setup: '문의 서비스를 준비하고 있습니다. 이메일로 문의해 주세요.'
    } : locale === 'de' ? {
      company: 'Unternehmen', companyHint: 'Ihr Unternehmen',
      name: 'Ansprechperson', nameHint: 'Ihr Name',
      email: 'E-Mail-Adresse', message: 'Nachricht', messageHint: 'Welches Produkt benötigen Sie, in welcher Menge und für welche Anwendung?',
      notice: 'Datenschutzhinweise zum Anfrageformular',
      consent: 'Ich bin damit einverstanden, dass INTRON GLOBAL meine Daten zur Bearbeitung und Beantwortung meiner Anfrage verwendet.',
      send: 'Anfrage senden <span>↗</span>', sending: 'Wird gesendet …',
      success: 'Ihre Anfrage wurde gesendet.', setup: 'Das Formular wird eingerichtet. Bitte kontaktieren Sie uns per E-Mail.'
    } : {
      company: 'Company', companyHint: 'Your company',
      name: 'Name', nameHint: 'Your name',
      email: 'Email', message: 'Message', messageHint: 'Tell us about your product sourcing, quantity, import, export or distribution inquiry',
      notice: 'Inquiry privacy notice',
      consent: 'I agree to INTRON GLOBAL using my information to handle my inquiry and reply to me.',
      send: 'Send inquiry <span>↗</span>', sending: 'Sending...',
      success: 'Your inquiry has been sent.', setup: 'The inquiry service is being configured. Please contact us by email.'
    };

    const target = document.querySelector('.contact-page');
    if (!target) return;

    const required = `<span class="required-label" aria-hidden="true">${localize('필수', 'Required', 'Pflichtfeld')}</span>`;
    target.innerHTML = `<form class="form inquiry-form">
      <div class="field">
        <label for="contact-company">${copy.company} ${required}</label>
        <input id="contact-company" name="company" required minlength="2" maxlength="100" autocomplete="organization" placeholder="${copy.companyHint}">
      </div>
      <div class="field">
        <label for="contact-name">${copy.name} ${required}</label>
        <input id="contact-name" name="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="${copy.nameHint}">
      </div>
      <div class="field full">
        <label for="contact-email">${copy.email} ${required}</label>
        <input id="contact-email" name="email" required type="email" maxlength="254" autocomplete="email" placeholder="email@company.com">
      </div>
      <div class="field full">
        <div class="message-heading">
          <label for="contact-message">${copy.message} ${required}</label>
          <span id="message-length">${localize('20자 이상', 'At least 20 characters', 'Mindestens 20 Zeichen')}</span>
        </div>
        <textarea id="contact-message" name="message" required minlength="20" maxlength="5000" aria-describedby="message-length" placeholder="${copy.messageHint}"></textarea>
      </div>
      <input class="honeypot" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="consent-group">
        <label class="consent-field" for="contact-consent">
          <input id="contact-consent" name="privacyConsent" type="checkbox" required>
          <span>${required} ${copy.consent}</span>
        </label>
        <a href="${target.dataset.privacyHref}" target="_blank" rel="noopener">${copy.notice}</a>
      </div>
      <div class="turnstile-field" aria-label="${localize('자동입력 방지 확인', 'Robot verification', 'Spamschutz')}"></div>
      <p class="form-status" role="status" aria-live="polite"></p>
      <button class="button button-primary" type="submit">${copy.send}</button>
    </form>`;

    const form = target.querySelector('.inquiry-form');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.form-status');
    const challengeStatus = document.createElement('p');
    challengeStatus.className = 'challenge-status';
    challengeStatus.setAttribute('role', 'status');
    challengeStatus.setAttribute('aria-live', 'polite');
    const retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'challenge-retry';
    retryButton.textContent = localize('인증 다시 시도', 'Retry verification', 'Erneut prüfen');
    retryButton.hidden = true;
    form.querySelector('.turnstile-field').after(challengeStatus, retryButton);
    const siteKey = document.querySelector('meta[name="turnstile-site-key"]')?.content.trim() || '';
    const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(window.location?.hostname);
    const apiEndpoint = localPreview ? '/api/contact'
      : document.querySelector('meta[name="contact-api-endpoint"]')?.content.trim() || '/api/contact';
    let widgetId = null;
    let challengeReady = false;
    let sending = false;
    button.disabled = true;

    function challengeMessage(message, failed = false) {
      challengeReady = false;
      button.disabled = true;
      challengeStatus.textContent = message;
      challengeStatus.className = failed ? 'challenge-status error' : 'challenge-status';
      retryButton.hidden = !failed;
    }

    function startVerification() {
      challengeMessage(localize('자동입력 방지 확인 중입니다. 잠시만 기다려 주세요.', 'Verifying your browser. Please wait.', 'Ihr Browser wird überprüft. Bitte warten Sie kurz.'));
      return loadTurnstile()
        .then((turnstile) => {
          if (widgetId !== null) {
            turnstile.reset(widgetId);
            return;
          }
          widgetId = turnstile.render(form.querySelector('.turnstile-field'), {
            sitekey: siteKey, language: locale,
            action: 'contact',
            theme: 'light',
            callback: () => {
              challengeReady = true;
              challengeStatus.textContent = '';
              challengeStatus.className = 'challenge-status';
              retryButton.hidden = true;
              button.disabled = sending;
            },
            'error-callback': () => {
              challengeMessage(localize('자동입력 방지 확인에 실패했습니다. 인증을 다시 시도해 주세요. 계속 실패하면 다른 브라우저에서 열거나 intronglobal.info@gmail.com으로 문의해 주세요.', 'Verification failed. Please retry. If it keeps failing, try another browser or email intronglobal.info@gmail.com.', 'Die Prüfung ist fehlgeschlagen. Bitte versuchen Sie es erneut. Falls der Fehler bestehen bleibt, nutzen Sie einen anderen Browser oder schreiben Sie an intronglobal.info@gmail.com.'), true);
              return true;
            },
            'expired-callback': () => {
              challengeMessage(localize('인증 시간이 지나 다시 확인하고 있습니다.', 'Verification expired. Checking again.', 'Die Prüfung ist abgelaufen und wird wiederholt.'), true);
            },
            'timeout-callback': () => {
              challengeMessage(localize('인증 시간이 초과되었습니다. 인증을 다시 시도해 주세요.', 'Verification timed out. Please retry.', 'Die Zeit für die Prüfung ist abgelaufen. Bitte versuchen Sie es erneut.'), true);
            }
          });
        })
        .catch(() => {
          challengeMessage(localize('자동입력 방지 화면을 불러오지 못했습니다. 인증을 다시 시도하거나 intronglobal.info@gmail.com으로 문의해 주세요.', 'Could not load verification. Please retry or email intronglobal.info@gmail.com.', 'Die Prüfung konnte nicht geladen werden. Bitte versuchen Sie es erneut oder schreiben Sie an intronglobal.info@gmail.com.'), true);
        });
    }

    retryButton.addEventListener('click', () => {
      if (!sending) startVerification();
    });

    if (!siteKey || siteKey.startsWith('REPLACE_')) {
      button.disabled = true;
      status.textContent = copy.setup;
      status.className = 'form-status error';
      return;
    }

    startVerification();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (form.elements.website.value.trim()) return;

      const turnstileToken = widgetId === null ? '' : window.turnstile?.getResponse(widgetId);
      if (!turnstileToken) {
        challengeMessage(localize('인증 시간이 지났습니다. 인증을 다시 시도해 주세요.', 'Verification expired. Please retry.', 'Die Prüfung ist abgelaufen. Bitte versuchen Sie es erneut.'), true);
        return;
      }

      const original = button.innerHTML;
      sending = true;
      button.disabled = true;
      retryButton.disabled = true;
      button.textContent = copy.sending;
      status.textContent = '';
      status.className = 'form-status';

      try {
        const response = await fetch(apiEndpoint, {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            company: form.elements.company.value,
            name: form.elements.name.value,
            email: form.elements.email.value,
            message: form.elements.message.value,
            website: form.elements.website.value,
            privacyConsent: form.elements.privacyConsent.checked,
            turnstileToken,
            requestId: requestId()
          })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.ok !== true) throw new Error(data.code || 'SEND_FAILED');

        form.reset();
        startVerification();
        status.textContent = copy.success;
        status.className = 'form-status success';
      } catch (error) {
        startVerification();
        status.textContent = messageFor(error.message, locale);
        status.className = 'form-status error';
      } finally {
        sending = false;
        retryButton.disabled = false;
        button.disabled = !challengeReady;
        button.innerHTML = original;
      }
    });
  }

  window.IntronContactForm = { render };
}());

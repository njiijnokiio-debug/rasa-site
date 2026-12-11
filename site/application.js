'use strict';

const form = document.querySelector('#request-form');
const submit = form.querySelector('[type="submit"]');
const formStatus = document.querySelector('.form-status');
const phone = form.elements.phone;
const parentName = form.elements.name;
const question = form.elements.comment;
const supabasePublishableKey = 'sb_publishable_HwhV1c0QlP7njRnjly3cUg_PbF-cPlz';

for (const input of [phone, parentName, question]) {
  input.addEventListener('input', () => input.setCustomValidity(''));
}

function setStatus(message, failed = false) {
  formStatus.textContent = message;
  formStatus.hidden = !message;
  formStatus.dataset.error = String(failed);
}

const resultMessages = {
  invalid: 'Проверьте имя, телефон и описание вопроса, затем отправьте запрос ещё раз.',
  rate: 'Слишком много попыток. Подождите минуту и попробуйте снова.',
  failed: 'Сервер не подтвердил отправку. Попробуйте ещё раз через минуту.',
};

submit.disabled = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const normalizedPhone = phone.value.normalize('NFKC').trim().replace(/[\u2010-\u2015\u2212]/g, '-');
  const digits = normalizedPhone.replace(/\D/g, '');
  const validPhone = /^\+?[\d\s().-]+$/.test(normalizedPhone) && digits.length >= 10 && digits.length <= 15;
  phone.setCustomValidity(validPhone ? '' : 'Введите номер телефона из 10–15 цифр.');
  parentName.setCustomValidity(parentName.value.trim().length >= 2 ? '' : 'Введите имя родителя.');
  question.setCustomValidity(question.value.trim() ? '' : 'Опишите вопрос, который хотите обсудить.');
  if (!form.reportValidity()) return;

  const payload = new URLSearchParams(new FormData(form));
  payload.set('name', parentName.value.trim());
  payload.set('phone', normalizedPhone.startsWith('+') ? '+' + digits : digits);
  payload.set('comment', question.value.trim());
  payload.set('site_key', supabasePublishableKey);
  submit.disabled = true;
  form.setAttribute('aria-busy', 'true');
  setStatus('Отправляем запрос…');

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(form.dataset.endpoint, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      body: payload,
      signal: controller.signal,
    });
    if (response.status === 429) return setStatus(resultMessages.rate, true);
    if (response.status === 400) return setStatus(resultMessages.invalid, true);
    if (!response.ok) return setStatus(resultMessages.failed, true);
    const { ok, receipt } = await response.json();
    if (ok !== true || typeof receipt !== 'string' || !/^[A-F0-9]{8}$/.test(receipt)) {
      return setStatus(resultMessages.failed, true);
    }
    form.reset();
    setStatus(`Спасибо! Запрос на консультацию отправлен. Номер запроса: ${receipt}. Мы свяжемся с вами в ближайшее время.`);
  } catch {
    setStatus(resultMessages.failed, true);
  } finally {
    window.clearTimeout(timeout);
    submit.disabled = false;
    form.removeAttribute('aria-busy');
  }
});

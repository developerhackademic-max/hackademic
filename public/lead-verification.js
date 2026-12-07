(() => {
  const forms = document.querySelectorAll('form[data-lead-verification]');
  if (!forms.length) return;

  const style = document.createElement('style');
  style.textContent = `
    .lead-verification-field{display:grid;gap:7px;margin:12px 0;color:#234957;font-size:13px;font-weight:600}
    .lead-verification-field input{width:100%;min-height:46px;padding:11px 13px;border:1px solid #cfe1e9;border-radius:10px;background:#fff;color:#123b48;font:inherit;font-size:16px;letter-spacing:.15em}
    .lead-verification-actions{display:flex;align-items:center;gap:12px}
    .lead-verification-resend{border:0;background:transparent;color:#087e9d;font:inherit;text-decoration:underline;cursor:pointer}
    .lead-verification-status{margin:8px 0;color:#087248;font-size:14px}
    .lead-verification-status.error{color:#b42318}
  `;
  document.head.append(style);

  const flows = new WeakMap();
  function submitButton(form) {
    return form.querySelector('button[type="submit"],button:not([type]),input[type="submit"]');
  }

  function insertBeforeSubmit(form, element, button) {
    const target = button && (button.closest('.form-actions') || button);
    (target ? target.parentNode : form).insertBefore(element, target);
  }

  function statusElement(form, button) {
    let status = form.querySelector('[data-lead-verification-status]');
    if (!status) {
      status = document.createElement('p');
      status.className = 'lead-verification-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.dataset.leadVerificationStatus = '';
      insertBeforeSubmit(form, status, button);
    }
    return status;
  }

  function setStatus(flow, message, isError = false) {
    flow.status.textContent = message;
    flow.status.hidden = false;
    flow.status.classList.toggle('error', isError);
  }

  async function readJsonResponse(response, fallback) {
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error(`The enquiry service returned an invalid response (HTTP ${response.status}). Please try again later.`);
    }
    if (!response.ok) throw new Error(result.error || fallback);
    return result;
  }

  async function requestCode(form, flow) {
    if (flow.busy) return;
    flow.busy = true;
    flow.button.disabled = true;
    setStatus(flow, 'Sending a verification code to your email…');
    try {
      const response = await fetch('/api/leads/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: flow.payload.email, name: flow.payload.name })
      });
      const result = await readJsonResponse(response, 'Unable to send the verification code.');
      flow.verificationId = result.verification_id;
      if (!flow.otpField) {
        const label = document.createElement('label');
        label.className = 'lead-verification-field';
        label.textContent = 'Email verification code';
        const input = document.createElement('input');
        input.name = 'verification_code';
        input.type = 'text';
        input.inputMode = 'numeric';
        input.autocomplete = 'one-time-code';
        input.pattern = '[0-9]{6}';
        input.maxLength = 6;
        input.required = true;
        input.setAttribute('aria-label', 'Six-digit email verification code');
        label.append(input);

        const actions = document.createElement('span');
        actions.className = 'lead-verification-actions';
        const resend = document.createElement('button');
        resend.className = 'lead-verification-resend';
        resend.type = 'button';
        resend.textContent = 'Resend code';
        resend.addEventListener('click', () => requestCode(form, flow));
        actions.append(resend);
        label.append(actions);
        insertBeforeSubmit(form, label, flow.button);
        flow.otpField = label;
        flow.otpInput = input;
        flow.resendButton = resend;
        flow.controls = [...form.querySelectorAll('input,select,textarea')]
          .filter(control => control !== input)
          .map(control => ({ control, wasDisabled: control.disabled }));
        flow.controls.forEach(({ control }) => { control.disabled = true; });
        flow.button.textContent = 'Verify email and send enquiry';
      }
      flow.otpInput.disabled = false;
      flow.resendButton.disabled = false;
      flow.otpInput.focus();
      setStatus(flow, result.message || 'Check your email and enter the six-digit code. It expires in 10 minutes.');
    } catch (error) {
      setStatus(flow, error.message || 'Unable to send the verification code.', true);
      if (!flow.verificationId) flows.delete(form);
    } finally {
      flow.busy = false;
      flow.button.disabled = false;
    }
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('[data-lead-verification]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    if (form.elements.website && form.elements.website.value.trim()) return;
    if (!form.reportValidity()) return;

    let flow = flows.get(form);
    if (!flow) {
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.interest = String(payload.interest || payload.subject || 'General enquiry').trim();
      const messagePrefix = form.dataset.leadMessagePrefix;
      if (messagePrefix) {
        payload.message = [messagePrefix, String(payload.message || '').trim()].filter(Boolean).join(' ');
      }
      const phone = String(payload.phone || '').trim();
      const normalizedPhone = phone.replace(/[\s-]/g, '');
      const phoneValid = !phone || (form.id === 'contact-form'
        ? /^(\+?91)?[6-9]\d{9}$/.test(normalizedPhone)
        : /^\d{10}$/.test(normalizedPhone));
      if (!phoneValid) {
        const phoneField = form.querySelector('[name="phone"]');
        phoneField?.focus();
        const status = statusElement(form, submitButton(form));
        status.textContent = form.id === 'contact-form'
          ? 'Enter a valid 10-digit Indian phone number.'
          : 'Please enter a valid 10-digit phone number.';
        status.classList.add('error');
        return;
      }
      if (phone) payload.phone = normalizedPhone;
      flow = {
        payload,
        button: submitButton(form),
        status: statusElement(form, submitButton(form)),
        originalButtonHtml: submitButton(form)?.innerHTML || '',
        busy: false
      };
      if (!flow.button) return;
      flows.set(form, flow);
      await requestCode(form, flow);
      return;
    }

    if (!flow.otpInput.reportValidity()) return;
    if (flow.busy) return;
    flow.busy = true;
    flow.button.disabled = true;
    flow.resendButton.disabled = true;
    setStatus(flow, 'Verifying your email and sending your enquiry…');
    try {
      const response = await fetch(form.dataset.leadEndpoint || '/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...flow.payload,
          verification_id: flow.verificationId,
          verification_code: flow.otpInput.value.trim()
        })
      });
      const result = await readJsonResponse(response, 'Unable to verify your email.');

      const contactSuccess = form.id === 'contact-form' && document.getElementById('success-message');
      if (contactSuccess) {
        form.hidden = true;
        contactSuccess.hidden = false;
        contactSuccess.focus();
      } else {
        form.reset();
        form.hidden = false;
      }
      flow.otpField.remove();
      flow.controls.forEach(({ control, wasDisabled }) => { control.disabled = wasDisabled; });
      flow.button.innerHTML = flow.originalButtonHtml;
      setStatus(flow, result.message || 'Email verified. Your enquiry has been received.');
      flows.delete(form);
    } catch (error) {
      setStatus(flow, error.message || 'Unable to verify your email.', true);
      flow.resendButton.disabled = false;
    } finally {
      flow.busy = false;
      flow.button.disabled = false;
    }
  }, true);

  forms.forEach(form => {
    const button = submitButton(form);
    if (!button) return;
    form.dataset.leadOriginalButtonText = button.textContent;
  });
})();

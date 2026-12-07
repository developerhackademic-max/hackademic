'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(value) {
    this.values.add(value);
  }

  toggle(value, force) {
    if (force) this.values.add(value);
    else this.values.delete(value);
  }
}

class FakeElement {
  constructor(tagName, className = '') {
    this.tagName = tagName.toUpperCase();
    this.className = className;
    this.parentNode = null;
    this.children = [];
    this.dataset = {};
    this.classList = new FakeClassList();
  }

  append(...elements) {
    for (const element of elements) {
      element.parentNode = this;
      this.children.push(element);
    }
  }

  insertBefore(element, reference) {
    if (reference && reference.parentNode !== this) {
      throw new Error('Reference node is not a child');
    }
    const index = reference ? this.children.indexOf(reference) : this.children.length;
    element.parentNode = this;
    this.children.splice(index, 0, element);
  }

  closest(selector) {
    for (let element = this; element; element = element.parentNode) {
      if (selector === '.form-actions' && element.className.split(/\s+/).includes('form-actions')) {
        return element;
      }
    }
    return null;
  }

  setAttribute() {}

  addEventListener() {}

  focus() {}
}

class FakeForm extends FakeElement {
  constructor(status, button, controls) {
    super('form');
    this.status = status;
    this.button = button;
    this.controls = controls;
    this.dataset = { leadEndpoint: '/api/quotations' };
    this.elements = {};
  }

  matches(selector) {
    return selector === '[data-lead-verification]';
  }

  querySelector(selector) {
    if (selector === '[data-lead-verification-status]') return this.status;
    if (selector.startsWith('button[')) return this.button;
    return null;
  }

  querySelectorAll(selector) {
    return selector === 'input,select,textarea' ? this.controls : [];
  }

  reportValidity() {
    return true;
  }
}

test('quotation OTP field is inserted before its nested form-actions container', async () => {
  const status = new FakeElement('p');
  status.dataset.leadVerificationStatus = '';
  const button = new FakeElement('button');
  button.innerHTML = 'Request Quotation';
  const actionRow = new FakeElement('div', 'form-actions');
  actionRow.append(button);
  const email = new FakeElement('input');
  email.disabled = false;
  const form = new FakeForm(status, button, [email]);
  form.append(status, actionRow);

  let submitHandler;
  const document = {
    head: new FakeElement('head'),
    querySelectorAll: () => [form],
    createElement: tagName => new FakeElement(tagName),
    addEventListener: (type, handler) => {
      if (type === 'submit') submitHandler = handler;
    }
  };
  class FakeFormData {
    entries() {
      return [['email', 'person@example.test'], ['name', 'Test Contact']];
    }
  }
  const script = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'lead-verification.js'),
    'utf8'
  );
  vm.runInNewContext(script, {
    document,
    HTMLFormElement: FakeForm,
    FormData: FakeFormData,
    fetch: async () => ({
      ok: true,
      status: 202,
      json: async () => ({ verification_id: 'test-verification', message: 'Code sent.' })
    })
  });

  await submitHandler({
    target: form,
    preventDefault() {},
    stopImmediatePropagation() {}
  });

  assert.equal(form.children[0], status);
  assert.equal(form.children[1].className, 'lead-verification-field');
  assert.equal(form.children[2], actionRow);
  assert.equal(status.textContent, 'Code sent.');
});

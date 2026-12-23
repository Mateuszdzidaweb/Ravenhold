// Wiring the front pages: each is drawn as HTML, and then its buttons and forms are given what they do.

export function onClick(root, selector, handler) {
  for (const element of root.querySelectorAll(selector)) {
    element.onclick = event => {
      event.preventDefault();
      handler(element, event);
    };
  }
}

export const getField = (root, id) => root.querySelector(`#${id}`);

// `errorId`: where to say what went wrong. The form can't be sent again until `send` is done.
export function onSubmit(root, formId, errorId, send) {
  const form = getField(root, formId);
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    showFormMessage(root, errorId, '');
    button.disabled = true;
    try {
      await send();
    } catch (error) {
      showFormMessage(root, errorId, error.message);
    } finally {
      button.disabled = false;
    }
  };
}

// The page may have changed since the form was sent.
export function showFormMessage(root, id, message, isGood = false) {
  const element = getField(root, id);
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('ok', isGood);
}

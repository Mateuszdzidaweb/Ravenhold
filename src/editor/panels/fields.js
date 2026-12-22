// The rows of the selection panel. `key` is what set-field.js knows the field by.
export const createRow = (name, content) => `<div class="row"><span>${name}</span>${content}</div>`;

export const createInput = (key, value, attributes = '') =>
  `<input data-k="${key}" value="${value ?? ''}" ${attributes}>`;

export const createNumber = (key, value, attributes) => createInput(key, value, `type="number" ${attributes}`);

// `options`: [value, name] pairs.
export function createSelect(key, options, chosen) {
  const html = options.map(
    ([value, name]) => `<option value="${value}" ${value === chosen ? 'selected' : ''}>${name}</option>`,
  );
  return `<select data-k="${key}">${html.join('')}</select>`;
}

// Types and kinds go by their own name.
export const createTypeSelect = (key, types, chosen) =>
  createSelect(
    key,
    types.map(type => [type, type]),
    chosen,
  );

export function createLevels(lowest, highest) {
  const inputs = [createNumber('lo', lowest, 'min="1"'), createNumber('hi', highest, 'min="1"')];
  return createRow('levels', `<span>${inputs.join(' – ')}</span>`);
}

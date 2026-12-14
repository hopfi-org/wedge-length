import { button, element } from './dom.js';

export function confirmed({ message, confirm, cancel }) {
  return new Promise((resolve) => {
    const dialog = element('dialog', {});
    dialog.append(
      element('p', {}, message),
      button(confirm, () => dialog.close('confirm'), { className: 'wide' }),
      button(cancel, () => dialog.close(), { className: 'wide secondary' }),
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'confirm');
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

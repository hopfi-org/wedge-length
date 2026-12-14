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

export async function mayClose(texts, { shots }) {
  if (shots.length > 0) return true;
  return confirmed({ message: texts.confirmCloseEmpty, confirm: texts.deleteSession, cancel: texts.cancel });
}

import { button, element } from './dom.js';

export async function confirmed({ message, confirm, cancel }) {
  return (await chosen({ message, choices: { confirm }, cancel })) === 'confirm';
}

export function chosen({ message, choices, cancel }) {
  return new Promise((resolve) => {
    const dialog = element('dialog', {});
    dialog.append(
      element('p', {}, message),
      ...Object.entries(choices).map(([choice, label]) =>
        button(label, () => dialog.close(choice), { className: 'wide' }),
      ),
      button(cancel, () => dialog.close(), { className: 'wide secondary' }),
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function mayClose(texts, { shots }) {
  if (shots.length > 0) return true;
  return confirmed({ message: texts.confirmCloseEmpty, confirm: texts.deleteSession, cancel: texts.cancel });
}

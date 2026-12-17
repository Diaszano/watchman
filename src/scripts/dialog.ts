export interface DialogController {
  open(): void;
  close(): void;
  toggle(): void;
  readonly isOpen: boolean;
}

/** onChange runs after every open and close. */
export function bindDialog(
  dialog: HTMLDialogElement,
  onChange?: (open: boolean) => void,
): DialogController {
  let opener: HTMLElement | null = null;

  const controller: DialogController = {
    get isOpen() {
      return dialog.open;
    },
    open() {
      if (dialog.open) return;
      opener = document.activeElement as HTMLElement | null;
      dialog.showModal();
      onChange?.(true);
    },
    close() {
      if (!dialog.open) return;
      dialog.close();
      if (opener?.isConnected) opener.focus();
      opener = null;
      onChange?.(false);
    },
    toggle() {
      if (dialog.open) controller.close();
      else controller.open();
    },
  };

  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    controller.close();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    controller.close();
  });
  dialog.addEventListener('click', (event) => {
    if ((event.target as Element).closest('[data-dialog-close]')) return controller.close();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) controller.close();
  });

  return controller;
}

/* Gemeinsame Bedienung modaler Anwendungsdialoge. */
const LerntrainerUI = {
  dialogOeffnen(dialog, fokus) {
    if (!dialog.open) dialog.showModal();
    fokus?.focus();
  },

  dialogSchliessen(dialog, wert) {
    if (!dialog.open) return;
    if (wert === undefined) dialog.close();
    else dialog.close(wert);
  },

  async dialogEntscheidung(dialog, standard, fokus) {
    if (dialog.open) return standard;
    dialog.returnValue = standard;
    return new Promise(resolve => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue), { once: true });
      this.dialogOeffnen(dialog, fokus);
    });
  }
};

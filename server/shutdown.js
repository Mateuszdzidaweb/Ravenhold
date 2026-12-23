// Stopping the server without losing anything: everyone is saved first.
export function saveBeforeStopping({ db, saveEveryone, playing }) {
  let isStopping = false;

  function saveAndClose() {
    isStopping = true;
    saveEveryone();
    db.close();
  }

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      if (isStopping) return;
      saveAndClose();
      console.log(`saved ${playing.size} character(s), bye`);
      process.exit(0);
    });
  }

  // an error nothing caught: the server is in an unknown state and shouldn't keep running
  process.on('uncaughtException', error => {
    console.error('! uncaught:', error);
    if (!isStopping) {
      try {
        saveAndClose();
        console.log(`saved ${playing.size} character(s) before stopping`);
      } catch (savingError) {
        console.error('! saving failed:', savingError.message);
      }
    }
    process.exit(1);
  });
}

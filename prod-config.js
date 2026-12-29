/* Vor der manuellen Freigabe den verifizierten PROD-Web-App-Endpunkt einsetzen. */
(() => {
  const api = "https://script.google.com/macros/s/AKfycbx6F3oZPn5pFdMUbZvpFOuTuvMVMVS3vMbRLn0aKB-14H-r84Iw1GNd3iaMJr-p3_IE/exec";
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(api)) {
    throw new Error("Der PROD-Web-App-Endpunkt fehlt oder ist ungültig.");
  }
  window.LerntrainerServer = Object.freeze({ mode: "prod", api });
})();

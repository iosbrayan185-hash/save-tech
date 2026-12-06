import * as pdfjsLib from "./vendor/pdfjs/pdf.min.mjs";

const viewer = document.querySelector("[data-pdf-viewer]");

if (viewer) {
  const canvas = viewer.querySelector("[data-pdf-canvas]");
  const frame = viewer.querySelector("[data-pdf-frame]");
  const status = viewer.querySelector("[data-pdf-status]");
  const pageCount = viewer.querySelector("[data-pdf-page-count]");
  const zoomLabel = viewer.querySelector("[data-pdf-zoom]");
  const previousButton = viewer.querySelector("[data-pdf-previous]");
  const nextButton = viewer.querySelector("[data-pdf-next]");
  const zoomOutButton = viewer.querySelector("[data-pdf-zoom-out]");
  const zoomInButton = viewer.querySelector("[data-pdf-zoom-in]");
  const fullscreenButton = viewer.querySelector("[data-pdf-fullscreen]");
  const fullscreenLabel = fullscreenButton.querySelector(".research-pdf-fullscreen-label");

  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;

  let documentProxy;
  let currentPage = 1;
  let zoomFactor = 1;
  let renderTask;
  let renderGeneration = 0;
  let resizeFrame;

  function updateControls() {
    previousButton.disabled = !documentProxy || currentPage <= 1;
    nextButton.disabled = !documentProxy || currentPage >= documentProxy.numPages;
    zoomOutButton.disabled = !documentProxy || zoomFactor <= 0.5;
    zoomInButton.disabled = !documentProxy || zoomFactor >= 3;
    fullscreenButton.disabled = !documentProxy;
    zoomLabel.textContent = `${Math.round(zoomFactor * 100)}%`;
    if (documentProxy) pageCount.textContent = `${currentPage} / ${documentProxy.numPages}`;
  }

  async function renderPage() {
    if (!documentProxy) return;

    const generation = ++renderGeneration;
    if (renderTask) {
      renderTask.cancel();
      renderTask = undefined;
    }

    try {
      const page = await documentProxy.getPage(currentPage);
      if (generation !== renderGeneration) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const availableWidth = Math.max(frame.clientWidth - 24, 240);
      const scale = (availableWidth / baseViewport.width) * zoomFactor;
      const viewport = page.getViewport({ scale });
      const outputScale = Math.min(window.devicePixelRatio || 1, 2);
      const context = canvas.getContext("2d", { alpha: false });

      if (!context) throw new Error("O navegador não conseguiu preparar a área de desenho do PDF.");

      canvas.width = Math.ceil(viewport.width * outputScale);
      canvas.height = Math.ceil(viewport.height * outputScale);
      canvas.style.width = `${Math.ceil(viewport.width)}px`;
      canvas.style.height = `${Math.ceil(viewport.height)}px`;
      canvas.setAttribute("aria-label", `Página ${currentPage} de ${documentProxy.numPages} do artigo científico`);

      const task = page.render({
        canvasContext: context,
        viewport,
        transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0]
      });
      renderTask = task;
      await task.promise;

      if (generation === renderGeneration) {
        status.textContent = `Página ${currentPage} de ${documentProxy.numPages}`;
      }
    } catch (error) {
      if (generation !== renderGeneration || error.name === "RenderingCancelledException") return;
      console.error("Falha ao renderizar o artigo científico.", error);
      status.textContent = "Não foi possível renderizar esta página. Use os links para abrir ou baixar o PDF.";
    }
  }

  function scheduleRender() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => renderPage());
  }

  previousButton.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage -= 1;
      updateControls();
      renderPage();
    }
  });

  nextButton.addEventListener("click", () => {
    if (documentProxy && currentPage < documentProxy.numPages) {
      currentPage += 1;
      updateControls();
      renderPage();
    }
  });

  zoomOutButton.addEventListener("click", () => {
    zoomFactor = Math.max(0.5, Math.round((zoomFactor - 0.25) * 100) / 100);
    updateControls();
    renderPage();
  });

  zoomInButton.addEventListener("click", () => {
    zoomFactor = Math.min(3, Math.round((zoomFactor + 0.25) * 100) / 100);
    updateControls();
    renderPage();
  });

  fullscreenButton.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === viewer) {
        await document.exitFullscreen();
      } else if (viewer.requestFullscreen) {
        await viewer.requestFullscreen();
      } else {
        status.textContent = "A tela cheia não está disponível neste navegador.";
      }
    } catch (error) {
      console.error("Falha ao alternar a visualização em tela cheia.", error);
      status.textContent = "Não foi possível abrir o visualizador em tela cheia.";
    }
  });

  document.addEventListener("fullscreenchange", () => {
    const isFullscreen = document.fullscreenElement === viewer;
    fullscreenButton.setAttribute("aria-label", isFullscreen ? "Sair da tela cheia" : "Visualizar em tela cheia");
    fullscreenButton.title = isFullscreen ? "Sair da tela cheia" : "Visualizar em tela cheia";
    fullscreenLabel.textContent = isFullscreen ? "Sair da tela cheia" : "Tela cheia";
    scheduleRender();
  });

  if ("ResizeObserver" in window) {
    new ResizeObserver(scheduleRender).observe(frame);
  } else {
    window.addEventListener("resize", scheduleRender);
  }

  pdfjsLib.getDocument(new URL(viewer.dataset.pdfUrl, document.baseURI).href).promise
    .then((loadedDocument) => {
      documentProxy = loadedDocument;
      updateControls();
      return renderPage();
    })
    .catch((error) => {
      console.error("Falha ao carregar o artigo científico.", error);
      pageCount.textContent = "Artigo indisponível";
      status.textContent = "Não foi possível carregar o artigo. Verifique a conexão ou use os links para abrir e baixar o PDF.";
    });
}

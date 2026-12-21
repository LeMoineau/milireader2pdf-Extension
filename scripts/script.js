function generate2cancelButton() {
  generatePDF_button.classList.add("cancel");
  generatePDF_button.textContent = "Annuler la génération";
  generatePDF_button.onclick = function() {
    cancelled = true;
    generatePDF_button.classList.remove("cancel");
    generatePDF_button.textContent = "Générer le PDF";
    statut_message.innerHTML = "";
    addTextToMessageDiv("Clique sur le bouton ci-dessus pour lancer la génération !");
    normalComportement();
  };
}

window.onload = function () {
  if (typeof generationInProgressing !== "undefined" && generationInProgressing) {
    generate2cancelButton();
    addTextToMessageDiv("un journal est déjà en cours de création", "green");
    const progress_page_line = document.createElement("p");
    progress_page_line.classList.add("statut-message-line", "green");
    statut_message.appendChild(progress_page_line);
    setInterval(function() {
      progress_page_line.textContent = `pages en cours de génération (${currentPage}/${maxPage})`;
    }, 500);
  } else {
    normalComportement();
  }
};

function normalComportement() {
  var journal = new Journal();

  generatePDF_button.classList.toggle("cancel", false);
  generatePDF_button.textContent = "Générer le PDF";
  generatePDF_button.onclick = () => {
    getTabHtml((all_html) => {
      statut_message.innerHTML = "";
      addTextToMessageDiv("lancement de la génération du pdf...");
      journal.getJournalKey(all_html);
      if (journal.key_find) {
        addTextToMessageDiv(`clé de journal trouvée: ${journal.journal_key}`, "green");
        journal.getMaterialJSON((result_error) => {
          if (result_error.status === 403) {
            addTextToMessageDiv("erreur obtention material.json: rafraichissez la page (F5)", "red");
          } else {
            addTextToMessageDiv(`erreur obtention material.json: ${result_error.status}`, "red");
          }
        }, (result_json) => {
          console.log(result_json);
          addTextToMessageDiv(`material.json obtenu: journal du ${result_json.metadata.publication_localized_date}`, "green");
          const progress_page_line = document.createElement("p");
          progress_page_line.classList.add("statut-message-line", "green");
          const pages_length = result_json.pages.length;
          statut_message.appendChild(progress_page_line);
          generatePages(journal.journal_key, journal.material, (page) => {
            progress_page_line.textContent = `pages en cours de génération (${page}/${pages_length})`;
            if (page === pages_length) {
              normalComportement();
            }
          });
          generate2cancelButton();
        });
      } else {
        addTextToMessageDiv("clé de journal pas trouvée...", "red");
      }
    });
  };
}

function getTabHtml(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || !tabs[0]) {
      callback(undefined);
      return;
    }
    chrome.scripting.executeScript({
      target: { tabId: tabs[0].id, allFrames: true },
      func: () => {
        const resources = performance.getEntriesByType("resource")
          .map(r => r.name)
          .join("\n");
        return document.body.innerHTML + "\n" + resources;
      }
    }, (results) => {
      if (chrome.runtime.lastError || !results || results.length === 0) {
        callback(undefined);
        return;
      }
      const combined = results.map(r => r.result || "").join("\n");
      callback(combined);
    });
  });
}
function addTextToMessageDiv(text, color) {
  const line = document.createElement("p");
  line.classList.add("statut-message-line");
  if (color) {
    line.classList.add(color);
  }
  line.textContent = text;
  statut_message.appendChild(line);
}
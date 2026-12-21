var generationInProgressing = false;
var currentPage = 0;
var maxPage = 0;
var cancelled = false;

function cancel() {
  generationInProgressing = false;
  currentPage = 0;
  maxPage = 0;
  cancelled = false;
}

function getDataUri(url, transform) {
  return new Promise((resolve, reject) => {
    var image = new Image();
    image.setAttribute('crossOrigin', 'anonymous');

    image.onload = function () {
      var rot = transform ? transform[0] : 0;
      var flip = transform ? transform[1] : 0;

      var srcW = this.naturalWidth;
      var srcH = this.naturalHeight;

      // Swap destination dimensions when rotating by 90 or 270 degrees
      var dstW = (rot === 1 || rot === 3) ? srcH : srcW;
      var dstH = (rot === 1 || rot === 3) ? srcW : srcH;

      var canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;

      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, dstW, dstH);

      // Apply inverse transformation around the center of the tile
      ctx.translate(dstW / 2, dstH / 2);
      ctx.rotate((rot * Math.PI) / 2);
      if (flip === 1) {
        ctx.scale(1, -1);
      }
      ctx.drawImage(this, -srcW / 2, -srcH / 2);

      resolve({
        dataUri: canvas.toDataURL('image/jpeg', 0.92),
        width: dstW,
        height: dstH
      });
    };

    image.onerror = reject;
    image.src = url;
  });
}

async function generatePages(journal_key, material, callback_update) {
  generationInProgressing = true;
  var first_hd = material.pages[0].hd;
  var doc = new jsPDF('p', 'px', [first_hd.width, first_hd.height]);

  var page_compteur = 1;
  maxPage = material.pages.length;

  for (let page of material.pages) {
    var hd = page.hd;
    currentPage = page_compteur;
    callback_update(page_compteur);

    var transformations = hd.transformations || {};

    for (let col = 0; col < hd.tile_col_count; col++) {
      for (let row = 0; row < hd.tile_row_count; row++) {
        if (cancelled) {
          cancel();
          return;
        }

        let tile_name = `tile${(col + "").padStart(2, '0')}x${(row + "").padStart(2, '0')}.jpeg`;
        let img_url = `${journal_key}/${hd.path}/${tile_name}`;
        let transform = transformations[tile_name] || [0, 0];

        let tile = await getDataUri(img_url, transform);

        // Place each tile using its actual unscrambled dimensions
        doc.addImage(
          tile.dataUri,
          "JPEG",
          hd.tile_width * col,
          hd.tile_height * row,
          tile.width,
          tile.height
        );
      }
    }

    page_compteur++;
    if (page_compteur <= material.pages.length) {
      let next_hd = material.pages[page_compteur - 1].hd;
      doc.addPage([next_hd.width, next_hd.height]);
    }
  }

  generationInProgressing = false;
  doc.save(`${material.metadata.provider}_${material.metadata.publication_date}`);
}
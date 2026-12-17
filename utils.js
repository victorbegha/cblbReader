const fs = require('fs');

function titleCase(str) {
    var splitStr = str.toLowerCase().split(' ');
    for (var i = 0; i < splitStr.length; i++) {
      if (splitStr[i] == 'de' || splitStr[i] == 'da' || splitStr[i] == 'do' || splitStr[i] == 'dos' || splitStr[i] == 'das') {
        continue;
      }
      splitStr[i] = splitStr[i].charAt(0).toUpperCase() + splitStr[i].substring(1);
    }
    return splitStr.join(' ');
  }

function clearAndRecreateFolder(path) {
  fs.rmSync(path, { recursive: true, force: true });
  fs.mkdirSync(path);
}

function writeStringToFile(htmlContent, path) {
  fs.writeFileSync(path, htmlContent, function (err) {
    if (err) {
      return console.log(err);
    }
    console.log('Saved ' + path);
  });
}

function defineEventFromHtml(htmlContent) {
  if (htmlContent.includes('>Agachamento')) {
    return 'SBD';
  } else if (htmlContent.includes('>Supino')) {
    return 'B';
  } else if (htmlContent.includes('>Levantamento Terra')) {
    return 'D';
  }
}

function normalizeBrazilianState(state) {
  const map = new Map([
    ['AC', 'Acre'],
    ['AL', 'Alagoas'],
    ['AP', 'Amapá'],
    ['AM', 'Amazonas'],
    ['BA', 'Bahia'],
    ['CE', 'Ceará'],
    ['DF', 'Distrito Federal'],
    ['ES', 'Espírito Santo'],
    ['GO', 'Goiás'],
    ['MA', 'Maranhão'],
    ['MT', 'Mato Grosso'],
    ['MS', 'Mato Grosso do Sul'],
    ['MG', 'Minas Gerais'],
    ['PA', 'Pará'],
    ['PB', 'Paraíba'],
    ['PR', 'Paraná'],
    ['PE', 'Pernambuco'],
    ['PI', 'Piauí'],
    ['RJ', 'Rio de Janeiro'],
    ['RN', 'Rio Grande do Norte'],
    ['RS', 'Rio Grande do Sul'],
    ['RO', 'Rondônia'],
    ['RR', 'Roraima'],
    ['SC', 'Santa Catarina'],
    ['SP', 'São Paulo'],
    ['SE', 'Sergipe'],
    ['TO', 'Tocantins'],
  ]);

  let mapped = map.get(state);
  if (mapped) {
    state = mapped;
  }

  return state;
}

module.exports = { titleCase, clearAndRecreateFolder, writeStringToFile, defineEventFromHtml, normalizeBrazilianState };

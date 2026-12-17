const utils = require('./utils.js');

function fixName(name) {
  name = utils.titleCase(name);

  let namesToReplace = [
    ['Morgana Oliveira', 'Morgana Corrêa de Oliveira'],
    ['Anais Sawczuk', 'Anaís Sawczuk'],
    ['Larissa Regina Inocencio Eugenio', 'Larissa Regina Inocêncio Eugênio'],
    ['Jose Correa', 'José Corrêa'],
    ['Jose ', 'José '],
    ['Eudson José Leite de Lima', 'Eudson Lima'],
    ['Joao ', 'João '],
    ['Andre ', 'André '],
    ['Conceicao', 'Conceição'],
    ['Conceiçao', 'Conceição'],
    ['Erica', 'Érica'],
    ['Irani Barbosa', 'Irani Rodrigues Barbosa'],
    ['Cicera Batista Tavares', 'Cícera Tavares'],
    ['Zenie Kauane', 'Kauane Zenie'],
    // sketchy ones:
    ['Luisa Simei Bergholz', 'Luisa Simei Dos Santos'],
    ['Monica', 'Mônica'],
    ['Sergio', 'Sérgio'],
    ['Andre de Souza Garcia', 'André Garcia'],
    ['Eduardo Alves Saramago', 'Eduardo Saramago'],
    ['D?antonio', 'D\'Antonio'],
    ['Turnambey Claudio', 'Turnambey Cláudio'],
    ['Gusmao', 'Gusmão'],
    ['Cleverson Luis', 'Cléverson Luís'],
    ['Walter Luis', 'Walter Luís'],
    ['Flavio Araujo', 'Flávio Araújo'],
    ['Otavio', 'Otávio'],
    ['Marcos Gandra', 'Marcos Vinicius Gandra de Souza'],
    ['Renan Ribeiro', 'Renan Vitor de Andrade Ribeiro'],
    ['Carita Andrea', 'Cárita Andréa'],
    ['Goncalves', 'Gonçalves'],
    ['Maria Vitoria Gauterio Bernadote', 'Maria Vitória Gauterio Bernadote'],
    ['Maria Vitoria Bernadotte', 'Maria Vitória Bernadotte'],
    ['Vitoria', 'Vitória'],
    ['Olicio', 'Olício'],
    ['Simoes', 'Simões'],
    ['Julio Maciel', 'Júlio Maciel'],
    ['Julio Cesar Conrado', 'Júlio César Conrado'],
    ['Patricio', 'Patrício'],
    ['Borges de Araujo', 'Borges de Araújo'],
    ['Debora Cristiane', 'Débora Cristiane'],
    ['Assuncao', 'Assunção'],
    ['Magalhaes', 'Magalhães'],
    ['Fatima', 'Fátima'],
    ['Clotario', 'Clotário'],
    ['Antonio', 'Antônio'],
    ['Antonia', 'Antônia'],
    ['Romulo', 'Rômulo'],
    ['Bernabe', 'Bernabé'],
    ['Mauricio', 'Maurício'],
    ['Mendonca', 'Mendonça'],
    ['Guimaraes', 'Guimarães'],
    ['Mercia', 'Mércia'],
    ['Galvao', 'Galvão'],
    ['Lourenco', 'Lourenço'],
    ['Brandao', 'Brandão']
  ];

  namesToReplace.forEach(function (pair) {
    name = name.replace(pair[0], pair[1]);
  });

  return name.trim();
}


function fppsXlsSpecifics(name) {
  name = utils.titleCase(name);

  let namesToReplace = [
    ['Rafaela Silva', 'Rafaela Mendizabal'],
    ['Matheus Santos', 'Matheus dos Santos'],
    ['Marcos Souza', 'Marcos Vinicius Gandra de Souza'],
  ];

  namesToReplace.forEach(function (pair) {
    name = name.replace(pair[0], pair[1]);
  });

  return name.trim();
}

module.exports = { fixName, fppsXlsSpecifics };

const fs = require('fs');
var minify = require('html-minifier').minify;

const utils = require('./utils.js');
const names = require('./names.js');
const cblbSite = require('./cblbSite.js');
const xlsReader = require('./xlsReader.js');

const htmlFolder = './temp';
const outputFolder = './output';

function getBestLift(first, second, third) {
  if (!first) {
    first = '';
  }
  if (!second) {
    second = '';
  }
  if (!third) {
    third = '';
  }

  // Bomb-out
  if (first.includes('-') && second.includes('-') && third.includes('-')) {
    return '';
  }
  // Otherwise get the best valid lift
  let best = '';
  if (first && !first.includes('-')) {
    best = first;
  }
  if (second && !second.includes('-')) {
    best = second;
  }
  if (third && !third.includes('-')) {
    best = third;
  }
  return best;
}

function normalizeColumnNames(columns) {
  const map = new Map([
    ['Atleta', 'Name'],
    ['País', 'Country'],
    ['UF', 'State'],
    ['Equipe', 'Team'],
    ['Nascimento', 'BirthYear'],
    ['Peso', 'BodyweightKg'],
    ['Agachamento_1ª', 'Squat1Kg'],
    ['Agachamento_2ª', 'Squat2Kg'],
    ['Agachamento_3ª', 'Squat3Kg'],
    ['Agachamento_Melhor', 'Best3SquatKg'],
    ['Supino_1ª', 'Bench1Kg'],
    ['Supino_2ª', 'Bench2Kg'],
    ['Supino_3ª', 'Bench3Kg'],
    ['Supino_Melhor', 'Best3BenchKg'],
    ['Levantamento Terra_1ª', 'Deadlift1Kg'],
    ['Levantamento Terra_2ª', 'Deadlift2Kg'],
    ['Levantamento Terra_3ª', 'Deadlift3Kg'],
    ['Levantamento Terra_Melhor', 'Best3DeadliftKg'],
    ['Total_Geral', 'TotalKg'],
  ]);
  const divisionMap = new Map([
    ['Teen', 'Teen'],
    ['SJ', 'Sub-Juniors'],
    ['JR', 'Juniors'],
    ['OP', 'Open'],
    ['M1', 'Masters 1'],
    ['M2', 'Masters 2'],
    ['M3', 'Masters 3'],
    ['M4', 'Masters 4'],
    ['Novos', 'Novice'],
    ['Aspirantes', 'Novice'],
    ['Estreantes', 'Novice'],
  ]);

  for (let i = 0; i < columns.length; i++) {
    if (columns[i].main.includes('Colocação')) {
      let placement = '';
      if (columns[i].sub.includes('Indice')) {
        continue;
      } else if (columns[i].main.includes('CLÁSSICO')) {
        placement += 'Raw_';
      } else {
        placement += 'Single-ply_';
      }
      let division = divisionMap.get(columns[i].sub);
      if (!division) {
        // big error
      }
      placement += division;
      columns[i].placementDivision = placement;
    } else {
      let fullName = columns[i].main + '_' + columns[i].sub;
      if (fullName.includes('Categoria ')) {
        fullName = columns[i].sub;
      }

      let mapped = map.get(fullName);
      if (mapped) {
        columns[i].oplName = mapped;
      }

      // In the website, special division stands in its own column outside the Raw and Equipped sections
      if (columns[i].sub == 'Especial') {
        columns[i].main = 'Colocação CLÁSSICO'; // We'll consider it as Raw
        columns[i].placementDivision = 'Raw_Especial'; // currently in OPL it's configured as 'Especial', not the translated 'Special'
      }
    }
  }

  return columns;
}

function convertResultsHtmlToJson(meetEventInfo) {
  // meetEventInfo = general data for this particular competition, within one larger meet.
  // A meet is the event as a whole. It could have four meetEventsInfo:
  // - SBD (male), SBD (female), B (male) and B (female).
  // Sex and Event must already be filled previously in the meetEventInfo object.

  let athletes = [];

  // HTML
  let htmlPath = './' + htmlFolder + '/' + meetEventInfo.filename;
  let htmlContent = fs.readFileSync(htmlPath).toString();

  // invalid code that causes parsing errors before minification
  htmlContent = htmlContent.replaceAll(';=""', '');
  htmlContent = htmlContent.replaceAll('<th colspan="01" <="" th="">', '<th colspan="01"></th><th>');
  htmlContent = htmlContent.replaceAll('<th colspan="01"</th>', '<th colspan="01"></th><th>'); // ver copa SC 10 torn 1 f
  htmlContent = htmlContent.replaceAll(/(<th\b[^<>]*)<\/th>/g, '$1></th>');

  htmlContent = minify(htmlContent, {
    collapseWhitespace: true,
    minifyCSS: true,
    minifyJS: true,
  });

  let meetData = htmlContent.match(/titcamp">(?<meetTitle>.+?)<br>(?<meetDates>(?<meetDay>\d{2})\/(?<meetMonth>\d{2})\/(?<meetYear>\d{4}) a (?<meetEndDay>\d{2})\/(?<meetEndMonth>\d{2})\/(?<meetEndYear>\d{4})).*(titfem|titmas)">(?<meetSex>[A-Z]+)/);
  meetEventInfo.title = utils.titleCase(meetData.groups['meetTitle']);
  meetEventInfo.date = meetData.groups['meetYear'] + '-' + meetData.groups['meetMonth'] + '-' + meetData.groups['meetDay'];

  htmlContent = htmlContent.match(/<!-- TABELA COM RESULTADOS -->.+?<\/table>/)[0];

  meetEventInfo.originalTitle = meetData.groups['meetTitle'] + ' ' + meetData.groups['meetDates'] + ' - ' +  meetData.groups['meetSex']
  meetEventInfo.originalHtml = htmlContent;

  htmlContent = htmlContent.replaceAll(/&nbsp;/g, '');
  htmlContent = htmlContent.replaceAll(/&nbsp/g, '');
  htmlContent = htmlContent.replaceAll(/&times;/g, '');
  htmlContent = htmlContent.replaceAll(/&times/g, '');
  htmlContent = htmlContent.replace(/<font.+?>/g, '');
  htmlContent = htmlContent.replace(/<\/font>/g, '');
  htmlContent = htmlContent.replace(/<a.+?>/g, '');
  htmlContent = htmlContent.replace(/<\/a>/g, '');
  htmlContent = htmlContent.replace(/<b.*?>/g, '');
  htmlContent = htmlContent.replace(/<\/b>/g, '');
  htmlContent = htmlContent.replace(/align="[a-z]+"/g, '');
  htmlContent = htmlContent.replace(/style=".+?"/g, '');
  htmlContent = htmlContent.replace(/bgcolor=".+?"/g, '');

  let wasPost = true;
  if (wasPost) {
    htmlContent = htmlContent.replace(/\\"/g, '"');
  }

  // end of each category
  htmlContent = htmlContent.replaceAll('<tr><th colspan="47">', '<!--CATEND--><tr><th colspan="47">');
  htmlContent = htmlContent.replaceAll('<tr><th colspan="23">', '<!--CATEND--><tr><th colspan="23">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="24">', '<!--CATEND--><tr><th colspan="24">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="25">', '<!--CATEND--><tr><th colspan="25">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="26">', '<!--CATEND--><tr><th colspan="26">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="27">', '<!--CATEND--><tr><th colspan="27">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="28">', '<!--CATEND--><tr><th colspan="28">'); // wasPost
  htmlContent = htmlContent.replaceAll('<tr><th colspan="29">', '<!--CATEND--><tr><th colspan="29">'); // wasPost
  htmlContent = htmlContent.replaceAll(/<tr><th colspan="\d{2}"/g, '<!--CATEND--><tr><th colspan="29">'); // wasPost
  if (htmlContent.includes('/tbody')) {
    htmlContent = htmlContent.replaceAll('</tbody>', '<!--CATEND--></tbody>'); // final one
  } else {
    htmlContent = htmlContent.replaceAll('</table>', '<!--CATEND--></table>'); // final one
  }

  // failed lifts
  htmlContent = htmlContent.replaceAll('<strike>', '-');
  htmlContent = htmlContent.replaceAll('</strike>', '');
  htmlContent = htmlContent.replaceAll('<td class="nolift">', '<td>-');

  //remove hidden columns
  htmlContent = htmlContent.replaceAll(/<td class="hidden-td">[A-Z\d]+<\/td>/g, '');

  // cleanup
  htmlContent = htmlContent.replaceAll('&nbsp;', '');
  htmlContent = htmlContent.replaceAll('&nbsp;', '');
  htmlContent = htmlContent.replaceAll('&nbsp;', '');

  utils.writeStringToFile(htmlContent, './tester.html');

  // Begin
  let categoryRegex = /<tr class="titcoluna"><td class="titcategoria" colspan="\d">Categoria (?<weightCat>\+?\d+).+?<\/tr>.+?CATEND/g;
  let matches = htmlContent.matchAll(categoryRegex);
  let asArray = Array.from(matches);
  for (let matchIndex = 0; matchIndex < asArray.length; matchIndex++) {
    let match = asArray[matchIndex];

    let categoryText = match[0];
    let weightCat = match.groups['weightCat'];
    if (weightCat.includes('+')) {
      weightCat = weightCat.replace('+', '') + '+';
    }
    console.log('Reading category: ' + weightCat);

    let columns = [];

    // Processes first header line
    let mainHeaderRegex = /<tr class="titcoluna"><td class="titcategoria" colspan="\d">Categoria .+?<\/tr>/; // not global
    let mainHeader = categoryText.match(mainHeaderRegex);
    if (!mainHeader) {
      // big error
    }
    categoryText = categoryText.replace(mainHeader[0], ''); // removes the first header line from the overall text
    let mainHeaderText = mainHeader[0].replaceAll('<th', '<td').replaceAll('</th', '</td'); // some come as td, some as th, so normalize it all
    let mainHeaderColumnRegex = /<td.+?colspan="(?<colspan>\d+)">(?<columnContent>.+?)<\/td>/g;
    let headerMatches = mainHeaderText.matchAll(mainHeaderColumnRegex);

    for (let mainHeaderColumn of headerMatches) {
      let colspan = parseInt(mainHeaderColumn.groups['colspan'] ?? '1');
      let content = mainHeaderColumn.groups['columnContent'];

      for (let i = 0; i < colspan; i++) {
        columns.push({
          main: content,
          sub: '',
        });
      }
    }

    // Processes second header line
    let subHeader = categoryText.match(/<tr.+?<\/tr>/);
    if (!subHeader) {
      // big error
    }
    categoryText = categoryText.replace(subHeader[0], ''); // removes the sub header line from the overall text
    let columnIndex = 0;
    for (let subHeaderColumn of subHeader[0].matchAll(/<td.*?>(?<columnContent>.+?)<\/td>/g)) {
      if (!columns[columnIndex]) {
        break;
      }
      columns[columnIndex].sub = subHeaderColumn.groups['columnContent'];
      columnIndex++;
    }

    columns = normalizeColumnNames(columns);
    //console.log(columns);

    // NOW WE READ EACH ATHLETE LINE
    let athleteLines = categoryText.matchAll(/<tr.+?<\/tr>/g);
    for (let athleteLine of athleteLines) {
      let athlete = {};
      athlete.Sex = meetEventInfo.sex;
      athlete.Event = meetEventInfo.event;
      athlete.WeightClassKg = weightCat;
      athlete.placements = [];

      let columnIndex = 0;
      for (let athleteColumn of athleteLine[0].matchAll(/<td.*?>(?<columnContent>.*?)<\/td>/g)) {
        if (!columns[columnIndex]) {
          break;
        }

        let columnContent = athleteColumn.groups['columnContent'];
        let columnName = columns[columnIndex].main + '_' + columns[columnIndex].sub;
        if (columns[columnIndex].oplName) {
          columnName = columns[columnIndex].oplName;
        }

        // Special: defining the weight class
        /*if (true) {
        }
        // Special: defining the equipment and division
        else */
        if (columns[columnIndex].placementDivision && columnContent) {
          let equipment = columns[columnIndex].placementDivision.substring(0, columns[columnIndex].placementDivision.indexOf('_'));
          let division = columns[columnIndex].placementDivision.substring(columns[columnIndex].placementDivision.indexOf('_') + 1);
          athlete.placements.push({
            equipment: equipment,
            division: division,
            place: columnContent.replace('º', '').replace('DESCLASSIFICADO', 'DQ'),
          });
        }
        // Other columns
        else if (columns[columnIndex].oplName) {
          athlete[columnName] = columnContent;
        }
        // columns that lack both placement data, and an oplName, are ignored

        columnIndex++;
      }

      if (athlete.Name && athlete.Name != 'Atleta') {
        athletes.push(athlete);
      }
    }
  }

  meetEventInfo.athletes = athletes;
  return meetEventInfo;
}

function determineDivisionByAge(birthYear, meetDate) {
  birthYear = parseInt(birthYear);
  let meetYear = parseInt(meetDate.substring(0, 4));
  let age = meetYear - birthYear;

  if (age < 14) {
    return 'Teen';
  }
  if (age < 18) {
    return 'Sub-Juniors';
  }
  if (age < 24) {
    return 'Juniors';
  }
  if (age < 40) {
    return 'Open';
  }
  if (age < 50) {
    return 'Masters 1';
  }
  if (age < 60) {
    return 'Masters 2';
  }
  if (age < 70) {
    return 'Masters 3';
  }
  if (age >= 70) {
    return 'Masters 4';
  }
  return 'Open';
}

function fixBomboutsAndDqs(meetEventInfo) {
  for (let i = 0; i < meetEventInfo.athletes.length; i++) {
    let athlete = meetEventInfo.athletes[i];
    if (athlete.placements.length == 0 || (athlete.placements.length == 1 && athlete.placements[0].place == 'DQ')) {
      // If there are no results on any lift, the athlete did not compete at all. So we skip them.
      if (!athlete.Squat1Kg && !athlete.Squat2Kg && !athlete.Squat3Kg && !athlete.Bench1Kg && !athlete.Bench2Kg && !athlete.Bench3Kg && !athlete.Deadlift1Kg && !athlete.Deadlift2Kg && !athlete.Deadlift3Kg) {
        continue;
      }

      // Bombouts will have nothing in the 'Placement' array at all. DQs which are written as a DQ on the site will
      // incorrectly have the first division column as its division (usually Teen). So in both cases we need
      // an heuristic to determine which division the lifter actually belongs to
      let division = determineDivisionByAge(athlete.BirthYear, meetEventInfo.date);
      console.log(athlete.Name + ' division set as ' + division);

      // Often in DQs the best of each lift is empty on the website. OPL requires it to match the actual best attempt
      athlete.Best3SquatKg = getBestLift(athlete.Squat1Kg, athlete.Squat2Kg, athlete.Squat3Kg);
      athlete.Best3BenchKg = getBestLift(athlete.Bench1Kg, athlete.Bench2Kg, athlete.Bench3Kg);
      athlete.Best3DeadliftKg = getBestLift(athlete.Deadlift1Kg, athlete.Deadlift2Kg, athlete.Deadlift3Kg);

      // DQ on site
      if (athlete.placements.length == 1) {
        athlete.placements[0].division = division;
      }
      // Bombout or guest
      if (athlete.placements.length == 0) {
        let place = 'DQ';
        if (athlete.Team?.toLowerCase().includes('convidado')) {
          place = 'G';
        }
        athlete.placements.push({
          equipment: 'Raw', // TODO VICTOR we'll need to deal with this
          division: division,
          place: place,
        });
      }
      // OPL requires DQs to have no total
      if (athlete.placements[0].place == 'DQ') {
        athlete.TotalKg = '';
      }
    }
  }

  return meetEventInfo;
}

function fixUndefinedAndZero(meetEventInfo) {
  for (let i = 0; i < meetEventInfo.athletes.length; i++) {
    let athlete = meetEventInfo.athletes[i];
    athlete.Squat1Kg = athlete.Squat1Kg == undefined ? '' : athlete.Squat1Kg;
    athlete.Squat2Kg = athlete.Squat2Kg == undefined ? '' : athlete.Squat2Kg;
    athlete.Squat3Kg = athlete.Squat3Kg == undefined ? '' : athlete.Squat3Kg;
    athlete.Best3SquatKg = athlete.Best3SquatKg == undefined ? '' : athlete.Best3SquatKg;
    athlete.Bench1Kg = athlete.Bench1Kg == undefined ? '' : athlete.Bench1Kg;
    athlete.Bench2Kg = athlete.Bench2Kg == undefined ? '' : athlete.Bench2Kg;
    athlete.Bench3Kg = athlete.Bench3Kg == undefined ? '' : athlete.Bench3Kg;
    athlete.Best3BenchKg = athlete.Best3BenchKg == undefined ? '' : athlete.Best3BenchKg;
    athlete.Deadlift1Kg = athlete.Deadlift1Kg == undefined ? '' : athlete.Deadlift1Kg;
    athlete.Deadlift2Kg = athlete.Deadlift2Kg == undefined ? '' : athlete.Deadlift2Kg;
    athlete.Deadlift3Kg = athlete.Deadlift3Kg == undefined ? '' : athlete.Deadlift3Kg;
    athlete.Best3DeadliftKg = athlete.Best3DeadliftKg == undefined ? '' : athlete.Best3DeadliftKg;
    athlete.TotalKg = athlete.TotalKg == undefined ? '' : athlete.TotalKg;

    athlete.Squat1Kg = athlete.Squat1Kg == '0' ? '' : athlete.Squat1Kg;
    athlete.Squat2Kg = athlete.Squat2Kg == '0' ? '' : athlete.Squat2Kg;
    athlete.Squat3Kg = athlete.Squat3Kg == '0' ? '' : athlete.Squat3Kg;
    athlete.Best3SquatKg = athlete.Best3SquatKg == '0' ? '' : athlete.Best3SquatKg;
    athlete.Bench1Kg = athlete.Bench1Kg == '0' ? '' : athlete.Bench1Kg;
    athlete.Bench2Kg = athlete.Bench2Kg == '0' ? '' : athlete.Bench2Kg;
    athlete.Bench3Kg = athlete.Bench3Kg == '0' ? '' : athlete.Bench3Kg;
    athlete.Best3BenchKg = athlete.Best3BenchKg == '0' ? '' : athlete.Best3BenchKg;
    athlete.Deadlift1Kg = athlete.Deadlift1Kg == '0' ? '' : athlete.Deadlift1Kg;
    athlete.Deadlift2Kg = athlete.Deadlift2Kg == '0' ? '' : athlete.Deadlift2Kg;
    athlete.Deadlift3Kg = athlete.Deadlift3Kg == '0' ? '' : athlete.Deadlift3Kg;
    athlete.Best3DeadliftKg = athlete.Best3DeadliftKg == '0' ? '' : athlete.Best3DeadliftKg;
    athlete.TotalKg = athlete.TotalKg == '0' ? '' : athlete.TotalKg;

    athlete.Team = athlete.Team == undefined ? '' : athlete.Team;
  }

  return meetEventInfo;
}

function convertAthletesJsonToOplFormat(meetEventInfo) {
  let oplFormatAthletes = [];

  let athletes = meetEventInfo.athletes;

  for (let i = 0; i < athletes.length; i++) {
    let athlete = athletes[i];
    for (let j = 0; j < athlete.placements.length; j++) {
      let oplAthlete = {};
      let placement = athlete.placements[j];
      oplAthlete.Place = placement.place;
      oplAthlete.Name = names.fixName(athlete.Name);
      oplAthlete.Sex = athlete.Sex;
      oplAthlete.Event = athlete.Event;
      oplAthlete.Division = placement.division;
      oplAthlete.WeightClassKg = athlete.WeightClassKg;
      oplAthlete.Equipment = placement.equipment;
      oplAthlete.BirthYear = athlete.BirthYear ? athlete.BirthYear : '';
      oplAthlete.Team = athlete.Team ? utils.titleCase(athlete.Team) : '';
      oplAthlete.State = athlete.State ? athlete.State : '';
      oplAthlete.BodyweightKg = athlete.BodyweightKg.replace(',', '.');
      oplAthlete.Squat1Kg = athlete.Squat1Kg?.replace(',', '.');
      oplAthlete.Squat2Kg = athlete.Squat2Kg?.replace(',', '.');
      oplAthlete.Squat3Kg = athlete.Squat3Kg?.replace(',', '.');
      oplAthlete.Best3SquatKg = athlete.Best3SquatKg?.replace(',', '.');
      oplAthlete.Bench1Kg = athlete.Bench1Kg?.replace(',', '.');
      oplAthlete.Bench2Kg = athlete.Bench2Kg?.replace(',', '.');
      oplAthlete.Bench3Kg = athlete.Bench3Kg?.replace(',', '.');
      oplAthlete.Best3BenchKg = athlete.Best3BenchKg?.replace(',', '.');
      oplAthlete.Deadlift1Kg = athlete.Deadlift1Kg?.replace(',', '.');
      oplAthlete.Deadlift2Kg = athlete.Deadlift2Kg?.replace(',', '.');
      oplAthlete.Deadlift3Kg = athlete.Deadlift3Kg?.replace(',', '.');
      oplAthlete.Best3DeadliftKg = athlete.Best3DeadliftKg?.replace(',', '.');
      oplAthlete.TotalKg = athlete.TotalKg.replace(',', '.');
      oplFormatAthletes.push(oplAthlete);
    }
  }

  return oplFormatAthletes;
}

function getOplCsvHeader() {
  let csvHeader = 'Place' + ',' + 'Name' + ',' + 'Sex' + ',' + 'Division' + ',' + 'WeightClassKg' + ',' + 'Equipment' + ',' + 'BirthYear' + ',' + 'Team' + ',' + 'State' + ',' + 'BodyweightKg' + ',';
  csvHeader += 'Event' + ',';
  // We'll always set columns for all three lifts even if the event does not contain one of them. We'll leave them empty later
  csvHeader += 'Squat1Kg' + ',' + 'Squat2Kg' + ',' + 'Squat3Kg' + ',' + 'Best3SquatKg' + ',';
  csvHeader += 'Bench1Kg' + ',' + 'Bench2Kg' + ',' + 'Bench3Kg' + ',' + 'Best3BenchKg' + ',';
  csvHeader += 'Deadlift1Kg' + ',' + 'Deadlift2Kg' + ',' + 'Deadlift3Kg' + ',' + 'Best3DeadliftKg' + ',';
  csvHeader += 'TotalKg' + ',';
  csvHeader += 'BirthDate' + '\n'; // BirthDate is obligatory even if empty
  return csvHeader;
}

function formatAsOplCsv(meetEventInfo) {
  let csvContent = '';
  let oplFormatAthletes = meetEventInfo.oplFormatAthletes;

  // Lines
  for (let i = 0; i < oplFormatAthletes.length; i++) {
    let oplAthlete = oplFormatAthletes[i];

    csvContent += oplAthlete.Place + ',' + oplAthlete.Name + ',' + oplAthlete.Sex + ',' + oplAthlete.Division + ',' + oplAthlete.WeightClassKg + ',' + oplAthlete.Equipment + ',' + oplAthlete.BirthYear + ',' + oplAthlete.Team + ',' + oplAthlete.State + ',' + oplAthlete.BodyweightKg + ',';
    csvContent += oplAthlete.Event + ',';

    if (meetEventInfo.event.includes('S')) {
      csvContent += oplAthlete.Squat1Kg + ',' + oplAthlete.Squat2Kg + ',' + oplAthlete.Squat3Kg + ',' + oplAthlete.Best3SquatKg + ',';
    } else {
      csvContent += ',,,,';
    }

    if (meetEventInfo.event.includes('B')) {
      csvContent += oplAthlete.Bench1Kg + ',' + oplAthlete.Bench2Kg + ',' + oplAthlete.Bench3Kg + ',' + oplAthlete.Best3BenchKg + ',';
    } else {
      csvContent += ',,,,';
    }

    if (meetEventInfo.event.includes('D')) {
      csvContent += oplAthlete.Deadlift1Kg + ',' + oplAthlete.Deadlift2Kg + ',' + oplAthlete.Deadlift3Kg + ',' + oplAthlete.Best3DeadliftKg + ',';
    } else {
      csvContent += ',,,,';
    }

    csvContent += oplAthlete.TotalKg + ',' /* empty birthdate */ + '\n';
  }
  return csvContent;
}

function generateEntriesCsv(meet) {
  let csvContent = getOplCsvHeader();

  meet.meetEventsInfo.forEach(function (meetEventInfo) {
    csvContent += formatAsOplCsv(meetEventInfo);
  });

  utils.writeStringToFile(csvContent, outputFolder + '/entries.csv');
}

function generateMeetFiles(meet) {
  let meetCsvContent = 'Federation,Date,MeetCountry,MeetState,MeetTown,MeetName\n';
  meetCsvContent += meet.federation + ',' + meet.date + ',' + meet.country + ',' + meet.state + ',' + meet.town + ',' + meet.name.replace(/,/g, '');
  utils.writeStringToFile(meetCsvContent, outputFolder + '/meet.csv');

  let urlsContent = '// After changes in the federation\'s website, URLs are no longer accessible through GET or direct linking; the URLs will still be preserved\n'
  urlsContent += '// here as these exact parameters may still currently be used to build a POST request or to manually search the meet on the website.\n\n';
  meet.meetEventsInfo.forEach(function (meetEventInfo) {
    urlsContent += meetEventInfo.url + '\n';
  });
  utils.writeStringToFile(urlsContent, outputFolder + '/URL');

  let originalsContent = '<!-- Meet result tables are preserved exactly as in the original website; extraneous HTML, CSS and Javascript are removed. -->\n';
  originalsContent += '<!-- As a single meet may have results in multiple pages (ex. one for female powerlifting, male powerlifting, female bench press, etc), originals are also joined into a single HTML file for brevity. -->\n';
  meet.meetEventsInfo.forEach(function (meetEventInfo) {
    originalsContent += '\n' + meetEventInfo.originalTitle +'<br>\n'
    originalsContent += meetEventInfo.originalHtml + '<br><br>\n';
  });
  utils.writeStringToFile(originalsContent, outputFolder + '/original.html');
}

async function processCblbMeet(meetDate, meetCountry, meetState, meetTown, meetName, cblbFederation, championshipId) {
  let meet = {
    federation: 'CBLB',
    date: meetDate,
    country: meetCountry,
    state: meetState,
    town: meetTown,
    name: meetName,
    meetEventsInfo: [],
  };

  meet.meetEventsInfo = await cblbSite.requestMeetHtml(cblbFederation, championshipId);

  meet.meetEventsInfo.forEach(function (meetEventInfo) {
    meetEventInfo = convertResultsHtmlToJson(meetEventInfo);
    meetEventInfo = fixBomboutsAndDqs(meetEventInfo);
    //meetEventInfo = fixUndefinedAndZero(meetEventInfo);
  });

  utils.writeStringToFile(JSON.stringify(meet), './meet.json');

  // Now we go to OPL
  meet.meetEventsInfo.forEach(function (meetEventInfo) {
    meetEventInfo.oplFormatAthletes = convertAthletesJsonToOplFormat(meetEventInfo);
  });
  generateMeetFiles(meet);
  generateEntriesCsv(meet);
}

async function processXlsMeet(xlsEventData) {
  let meet = {
    federation: 'CBLB',
    date: xlsEventData.meetDate,
    country: xlsEventData.meetCountry,
    state: xlsEventData.meetState,
    town: xlsEventData.meetTown,
    name: xlsEventData.meetName,
    meetEventsInfo: [],
  };

  for (let i = 0; i < xlsEventData.tables.length; i++) {
    let table = xlsEventData.tables[i];
    let meetEventInfo = {
      event: table.event,
      sex: table.sex,
      date: xlsEventData.meetDate,
    };
    meetEventInfo.athletes = await xlsReader.processXlsFile(table);
    meetEventInfo = fixBomboutsAndDqs(meetEventInfo);
    meetEventInfo = fixUndefinedAndZero(meetEventInfo);
    meetEventInfo.oplFormatAthletes = convertAthletesJsonToOplFormat(meetEventInfo);
    meet.meetEventsInfo.push(meetEventInfo);
  }

  utils.writeStringToFile(JSON.stringify(meet), './meet.json');

  generateMeetFiles(meet);
  generateEntriesCsv(meet);
}

async function main() {
  //await processCblbMeet('2023-10-12', 'Brazil', 'PR', 'Curitiba', 'Campeonato Paranaense de Powerlifting 2023', 'PR', 1);
  //await processCblbMeet('2023-12-02', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Estadual de Terra Paraná', 'PR', 2);
  //await processCblbMeet('2024-04-05', 'Brazil', 'PR', 'Curitiba', 'Campeonato Paranaense de Powerlifting\, Supino e Terra', 'PR', 3);
  //await processCblbMeet('2024-07-20', 'Brazil', 'PR', 'Pontal do Paraná', 'Campeonato Paranaense de Supino', 'PR', 4);
  //await processCblbMeet('2024-07-20', 'Brazil', 'PR', 'Pontal do Paraná', 'Campeonato Paranaense de Supino e Terra', 'PR', 5);
  //await processCblbMeet('2024-11-13', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense de Powerlifting', 'PR', 6);
  //await processCblbMeet('2024-11-30', 'Brazil', 'SC', 'Ilhota', 'Copa Santa Catarina de Powerlifting 2024', 'SC', 10);
  //await processCblbMeet('2023-03-01', 'Brazil', 'SP', 'Ribeirão Preto', 'Campeonato Brasileiro de Powerlifting 2023', 'BR', 49); // ver atleta Reges
  //await processCblbMeet('2023-10-20', 'Brazil', 'MG', 'Pouso Alegre', 'Desafio MG de Powerlifting', 'MG', 1);
  //await processCblbMeet('2023-10-21', 'Brazil', 'MG', 'Pouso Alegre', 'Copa MG de Levantamento Terra', 'MG', 3);
  //await processCblbMeet('2024-07-12', 'Brazil', 'MG', 'Belo Horizonte', 'Campeonato Mineiro de Powerlifting', 'MG', 4);
  //await processCblbMeet('2024-11-23', 'Brazil', 'MG', 'Uberlândia', 'Copa MG de Powerlifting', 'MG', 5);
  //await processCblbMeet('2024-11-23', 'Brazil', 'MG', 'Uberlândia', 'Copa MG de Supino', 'MG', 6);
  //await processCblbMeet('2025-02-19', 'Brazil', 'SC', 'Navegantes', 'Campeonato Brasileiro de Powerlifting Clássico e Supino', 'BR', 73);
  //await processCblbMeet('2025-04-11', 'Brazil', 'PR', 'Curitiba', 'Campeonato Paranaense de Powerlifting\, Supino e Terra Expofit', 'PR', 7);

  //cblbSite.requestNewMeetHtml('PR', 7)

  //await processCblbMeet('2025-04-28', 'Brazil', 'SP', 'São Paulo', 'Campeonato Brasileiro de Powerlifting Sub-Júnior/Júnior e Universitário', 'BR', 75);
  //await processCblbMeet('2025-04-28', 'Brazil', 'SP', 'São Paulo', 'Campeonato Brasileiro de Powerlifting Equipado', 'BR', 74);

  //await processCblbMeet('2025-05-17', 'Brazil', 'SC', 'Blumenau', 'Copa SC de Powerlifting Supino e Terra', 'SC', 11);
  //await processCblbMeet('2025-05-24', 'Brazil', 'MG', 'Belo Horizonte', 'Copa MG de Supino e Terra', 'MG', 8);
  //await processCblbMeet('2025-05-24', 'Brazil', 'MG', 'Belo Horizonte', 'Copa MG de Supino e Terra', 'MG', 9);
  //await processCblbMeet('2025-07-08', 'Brazil', 'SP', 'Ribeirão Preto', 'Copa MG de Supino e Terra', 'BR', 76);
  //await processCblbMeet('2025-07-08', 'Brazil', 'SP', 'Ribeirão Preto', 'Campeonato Paulista de Powerlifting e Supino', 'BR', 77);
  //await processCblbMeet('2025-07-19', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense Powerlifting SubJr Jr Universitário e Equipado', 'PR', 8);
  //await processCblbMeet('2025-08-07', 'Brazil', 'MG', 'Uberlândia', 'Campeonato Mineiro de Powerlifting e Supino', 'MG', 10);
  //await processCblbMeet('2025-08-07', 'Brazil', 'MG', 'Uberlândia', 'Campeonato Mineiro de Powerlifting e Supino', 'MG', 12);
  //await processCblbMeet('2025-08-16', 'Brazil', 'SC', 'Joinville', 'Campeonato Catarinense de Supino e Terra', 'SC', 12);
  //await processCblbMeet('2025-08-16', 'Brazil', 'SC', 'Joinville', 'Campeonato Catarinense de Supino e Terra', 'SC', 13);
  //await processCblbMeet('2025-09-27', 'Brazil', 'BA', 'Vitória da Conquista', 'Campeonato Universitário Baiano Clássico', 'BA', 1);
  //await processCblbMeet('2025-10-18', 'Brazil', 'RS', 'Porto Alegre', 'Campeonato Gaúcho de Powerlifting e Supino', 'RS', 1);
  //await processCblbMeet('2025-10-18', 'Brazil', 'SC', 'Campos Novos', 'Campeonato Catarinense de Powerlifting', 'SC', 14);
  //await processCblbMeet('2025-11-18', 'Brazil', 'SP', 'Ribeirão Preto', 'Campeonato Paulista de Powerlifting', 'BR', 78);
  //await processCblbMeet('2025-11-20', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense de Powerlifting Open Master Estreantes', 'PR', 9);
  //await processCblbMeet('2025-11-20', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense de Powerlifting Equipado', 'PR', 10);
  //await processCblbMeet('2025-11-20', 'Brazil', 'MG', 'Monte Sião', 'Copa Mineira de Powerlifting e Supino', 'MG', 13);
  
  //await processCblbMeet('2026-02-22', 'Brazil', 'MG', 'Lagoa Santa', 'Campeonato Brasileiro de Powerlifting Clássico', 'BR', 80);
  //await processCblbMeet('2026-02-28', 'Brazil', 'MG', 'Lagoa Santa', 'Campeonato Brasileiro de Supino Clássico', 'BR', 81);
  //await processCblbMeet('2026-03-01', 'Brazil', 'MG', 'Lagoa Santa', 'Campeonato Brasileiro de Supino Equipado', 'BR', 82);

  //await processCblbMeet('2026-03-21', 'Brazil', 'PR', 'Curitiba', 'Campeonato Paranaense de Powerlifting Supino e Terra Expofit', 'PR', 11);
  //await processCblbMeet('2026-04-08', 'Brazil', 'SC', 'Blumenau', 'Campeonato Brasileiro de Powerlifting Sub-Junior, Junior e Universitário', 'BR', 83);
  //await processCblbMeet('2026-04-25', 'Brazil', 'SP', 'Campinas', 'Campeonato Brasileiro de Powerlifting Equipado', 'BR', 84);
  //await processCblbMeet('2026-05-09', 'Brazil', 'MG', 'Belo Horizonte', 'Copa Belo Horizonte de Levantamento Terra', 'MG', 14);
  //await processCblbMeet('2026-06-06', 'Brazil', 'RS', 'Porto Alegre', 'Campeonato Gaúcho de Powerlifting e Supino', 'RS', 2);
  //await processCblbMeet('2026-06-25', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense de Powerlifting Sub-Junior, Junior, Universitário e Equipado', 'PR', 12);
  //await processCblbMeet('2026-07-09', 'Brazil', 'SP', 'Campinas', 'Campeonato Paulista de Powerlifting e Supino Clássico', 'BR', 85);
  //await processCblbMeet('2026-07-24', 'Brazil', 'MG', 'Monte Sião', 'Campeonato Mineiro de Powerlifting e Supino', 'MG', 15);
  await processCblbMeet('2026-07-25', 'Brazil', 'SC', 'São Bento do Sul', 'Copa SC Troféu Maurício Laurindo', 'SC', 15);
  //await processCblbMeet('2026-09-05', 'Brazil', 'SP', 'Campinas', 'Campeonato Paulista de Powerlifting Equipado', 'BR', 86);
  //await processCblbMeet('2026-09-25', 'Brazil', 'BA', 'Vitória da Conquista', 'V Campeonato Baiano de Powerlifting', 'BA', 3);
  //await processCblbMeet('2026-11-19', 'Brazil', 'PR', 'Campina Grande do Sul', 'Campeonato Paranaense de Powerlifting Open e Masters', 'PR', 13);

  return;

  
  let xlsEventData = {
    meetDate: '2022-06-18',
    meetCountry: 'Brazil',
    meetState: 'PR',
    meetTown: 'Campina Grande do Sul',
    meetName: 'Campeonato Paranaense de Powerlifting',
    tables: [
      {
        filePath: 'C:\\Users\\victo\\Downloads\\pr2022.xlsx',
        tableName: 'Table 1',
        sex: 'F',
        equipment: 'Raw',
        event: 'SBD',
      },
      {
        filePath: 'C:\\Users\\victo\\Downloads\\pr2022.xlsx',
        tableName: 'Table 2',
        sex: 'M',
        equipment: 'Raw',
        event: 'SBD',
      },
      {
        filePath: 'C:\\Users\\victo\\Downloads\\pr2022.xlsx',
        tableName: 'Table 3',
        sex: 'M',
        equipment: 'Single-ply',
        event: 'SBD',
      },
    ],
  };
  /*
  xlsEventData = {
    meetDate: '2022-06-18',
    meetCountry: 'Brazil',
    meetState: 'PR',
    meetTown: 'Campina Grande do Sul',
    meetName: 'Campeonato Paranaense de Powerlifting',
    tables: [
      {
        filePath: 'C:\\Users\\victo\\Downloads\\pr2022.xlsx',
        tableName: 'tester',
        sex: 'M',
        equipment: 'Raw',
        event: 'SBD',
      }
    ],
  };
  
  xlsEventData = {
    meetDate: '2023-03-10',
    meetCountry: 'Brazil',
    meetState: 'PR',
    meetTown: 'Curitiba',
    meetName: 'Copa Sul de Powerlifting, Supino e Terra',
    tables: [
      {
        filePath: 'C:\\Users\\victo\\Downloads\\COPA SUL M CL PL 23.xlsx',
        tableName: 'Table 3',
        sex: 'M',
        equipment: 'Raw',
        event: 'SBD',
      },
      {
        filePath: 'C:\\Users\\victo\\Downloads\\F CL DL.xlsx',
        tableName: 'Table 3',
        sex: 'F',
        equipment: 'Raw',
        event: 'D',
      },
    ],
  };
  */
  
  xlsEventData = {
    meetDate: '2025-01-01',
    meetCountry: 'Brazil',
    meetState: 'CE',
    meetTown: 'Curitiba',
    meetName: 'Cearense',
    tables: [
      {
        filePath: 'C:\\Users\\victo\\Downloads\\ceara2025fem.xlsm',
        tableName: 'ATE 52KG',
        sex: 'F',
        equipment: 'Raw',
        event: 'SBDceara',
      }
    ],
  };

  await processXlsMeet(xlsEventData);
}

main();

/*

*/

const fs = require('fs');

const names = require('./names.js');

/*require('core-js/modules/es.promise');
require('core-js/modules/es.string.includes');
require('core-js/modules/es.object.assign');
require('core-js/modules/es.object.keys');
require('core-js/modules/es.symbol');
require('core-js/modules/es.symbol.async-iterator');
require('regenerator-runtime/runtime');
*/
const Stream = require('node:stream');
const Excel = require('exceljs/dist/es5');

const utils = require('./utils.js');

function powerliftingColumnPositions() {
  const map = new Map([
    [1, 'LastName'],
    [3, 'FirstName'],
    [4, 'BodyweightKg'],
    [5, 'WeightClassKg'],
    [7, 'Squat1Kg'],
    [9, 'Squat2Kg'],
    [11, 'Squat3Kg'],
    [12, 'Best3SquatKg'],
    [14, 'Bench1Kg'],
    [16, 'Bench2Kg'],
    [18, 'Bench3Kg'],
    [19, 'Best3BenchKg'],
    [21, 'Deadlift1Kg'],
    [23, 'Deadlift2Kg'],
    [25, 'Deadlift3Kg'],
    [26, 'Best3DeadliftKg'],
    [27, 'TotalKg'],
  ]);
  return map;
}

function powerliftingCearaColumnPositions() {
  const map = new Map([
    [1, 'LastName'],
    [2, 'FirstName'],
    [3, 'BodyweightKg'],
    [4, 'WeightClassKg'],
    [6, 'Squat1Kg'],
    [8, 'Squat2Kg'],
    [10, 'Squat3Kg'],
    [11, 'Best3SquatKg'],
    [13, 'Bench1Kg'],
    [15, 'Bench2Kg'],
    [17, 'Bench3Kg'],
    [18, 'Best3BenchKg'],
    [20, 'Deadlift1Kg'],
    [22, 'Deadlift2Kg'],
    [24, 'Deadlift3Kg'],
    [25, 'Best3DeadliftKg'],
    [26, 'TotalKg'],
  ]);
  return map;
}

function powerliftingDivisionMap() {
  const divisionMap = new Map([
    [29, 'Novice'],
    [30, 'Open'],
    [31, 'Sub-Juniors'],
    [32, 'Juniors'],
    [33, 'Masters 1'],
    [34, 'Masters 2'],
    [35, 'Masters 3'],
    [36, 'Masters 4'],
  ]);
  return divisionMap;
}

function benchColumnPositions() {
  const map = new Map([
    [1, 'LastName'],
    [2, 'FirstName'],
    [3, 'Team'],
    [4, 'BirthYear'],
    [6, 'BodyweightKg'],
    [7, 'WeightClassKg'],
    [9, 'Bench1Kg'],
    [11, 'Bench2Kg'],
    [13, 'Bench3Kg'],
    [14, 'Best3BenchKg'],
    [15, 'TotalKg'],
  ]);
  return map;
}

function benchDivisionMap() {
  const divisionMap = new Map([
    [18, 'Novice'],
    [19, 'Open'],
    [20, 'Sub-Juniors'],
    [21, 'Juniors'],
    [22, 'Masters 1'],
    [23, 'Masters 2'],
    [24, 'Masters 3'],
    [25, 'Masters 4'],
  ]);
  return divisionMap;
}

function deadliftColumnPositions() {
  const map = new Map([
    [1, 'LastName'],
    [2, 'FirstName'],
    [3, 'Team'],
    [4, 'BirthYear'],
    [6, 'BodyweightKg'],
    [7, 'WeightClassKg'],
    [9, 'Deadlift1Kg'],
    [11, 'Deadlift2Kg'],
    [13, 'Deadlift3Kg'],
    [14, 'Best3DeadliftKg'],
    [15, 'TotalKg'],
  ]);
  return map;
}

function deadliftDivisionMap() {
  const divisionMap = new Map([
    [18, 'Novice'],
    [19, 'Open'],
    [20, 'Sub-Juniors'],
    [21, 'Juniors'],
    [22, 'Masters 1'],
    [23, 'Masters 2'],
    [24, 'Masters 3'],
    [25, 'Masters 4'],
  ]);
  return divisionMap;
}

function deadliftColumnPositions2() {
  const map = new Map([
    [1, 'LastName'],
    [2, 'FirstName'],
    [3, 'Team'],
    [4, 'BodyweightKg'],
    [5, 'WeightClassKg'],
    [7, 'Deadlift1Kg'],
    [9, 'Deadlift2Kg'],
    [11, 'Deadlift3Kg'],
    [12, 'Best3DeadliftKg'],
    [13, 'TotalKg'],
  ]);
  return map;
}

function deadliftDivisionMap2() {
  const divisionMap = new Map([
    [16, 'Novice'],
    [17, 'Open'],
    [18, 'Sub-Juniors'],
    [19, 'Juniors'],
    [20, 'Masters 1'],
    [21, 'Masters 2'],
    [22, 'Masters 3'],
    [23, 'Masters 4'],
  ]);
  return divisionMap;
}

function normalizeXlsName(firstName, lastName) {
  let name = firstName.replace(/\d/g, '') + ' ' + lastName;
  return names.fppsXlsSpecifics(name);
}

async function processXlsFile(tableInfo) {
  return new Promise(async function (resolve, reject) {
    let athletesXls = [];
    let columnMap;
    let divisionColumnMap;
    switch (tableInfo.event) {
      case 'SBD':
        columnMap = powerliftingColumnPositions();
        divisionColumnMap = powerliftingDivisionMap();
        break;
      case 'B':
        columnMap = benchColumnPositions();
        divisionColumnMap = benchDivisionMap();
        break;
      case 'D':
        columnMap = deadliftColumnPositions2();
        divisionColumnMap = deadliftDivisionMap2();
        break;
      case 'SBDceara':
        columnMap = powerliftingCearaColumnPositions();
        divisionColumnMap = powerliftingDivisionMap();
    }

    let workbook = new Excel.Workbook();
    workbook.xlsx.readFile(tableInfo.filePath).then(function () {
      //Get sheet by Name
      let worksheet = workbook.getWorksheet(tableInfo.tableName);
      worksheet.eachRow(function (row, rowNumber) {
        let currentAthlete = {};
        currentAthlete.placements = [];
        //console.log('Row ' + rowNumber + ' = ' + JSON.stringify(row.values));
        //Do whatever you want to do with this row like inserting in db, etc
        row.eachCell(function (cell, colNumber) {
          let cellValue = '';
          if (cell.value.richText && cell.value.richText[0] && cell.value.richText[0].text) {
            cellValue = cell.value.richText[0].text.toString();
          } else {
            cellValue = cell.value.toString();
          }

          // check if failed lift
          if (cell.fill && cell.fill.fgColor && cell.fill.fgColor.argb == 'FFFF9999') {
            cellValue = '-' + cellValue;
          }

          // remove special characters
          cellValue = cellValue.replace('\r', '').replace('\n', '').replace('\\r', '').replace('\\n', '');

          //console.log(cellValue);

          let divisionMapped = divisionColumnMap.get(colNumber);
          if (divisionMapped) {
            currentAthlete.placements.push({
              equipment: tableInfo.equipment,
              division: divisionMapped,
              place: cellValue,
            });
          } else {
            let mapped = columnMap.get(colNumber);
            if (mapped) {
              currentAthlete[mapped] = cellValue;
            }
          }
        });

        currentAthlete.Name = normalizeXlsName(currentAthlete.FirstName, currentAthlete.LastName);
        delete currentAthlete.FirstName;
        delete currentAthlete.LastName;
        // Ignore the table header
        if (currentAthlete.Name === 'First Name Last') {
          return;
        }

        currentAthlete.Sex = tableInfo.sex;
        currentAthlete.Event = tableInfo.event;
        console.log(currentAthlete);
        athletesXls.push(currentAthlete);
        resolve(athletesXls);
      });
    });
  });
}

module.exports = { processXlsFile };
